package main

import (
	"context"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"apppns-be/config"
	"apppns-be/db"
	"apppns-be/docs"
	"apppns-be/models"
	"apppns-be/routes"
)

// @title           Platform Tryout Ujian Pemerintah API
// @version         1.0
// @description     Backend API untuk Platform Tryout Ujian Nasional & Pemerintah (CPNS, SNBT/SBMPTN, PPPK, Kedinasan).
// @BasePath        /
// @securityDefinitions.apikey BearerAuth
// @in header
// @name Authorization
// @description Type "Bearer" followed by a space and JWT token.

func main() {
	runSeed := flag.Bool("seed", false, "seed sample data into PostgreSQL and exit")
	flag.Parse()

	cfg := config.Load()

	docs.SwaggerInfo.Title = "Platform Tryout Ujian Pemerintah API"
	docs.SwaggerInfo.Description = "Backend API untuk Platform Tryout Ujian Nasional & Pemerintah (CPNS, SNBT/SBMPTN, PPPK, Kedinasan)."
	docs.SwaggerInfo.Version = "1.0"
	docs.SwaggerInfo.BasePath = "/"

	gormDB, err := config.ConnectToDatabase(cfg)
	if err != nil {
		log.Fatalf("database connection failed: %v", err)
	}
	sqlDB, err := gormDB.DB()
	if err != nil {
		log.Fatalf("failed to get sql.DB: %v", err)
	}
	defer sqlDB.Close()

	if *runSeed {
		if err := db.Seed(gormDB); err != nil {
			log.Fatalf("database seeding failed: %v", err)
		}
		log.Println("Database seeded successfully.")
		return
	}

	if os.Getenv("AUTO_SEED") == "true" {
		var userCount int64
		if err := gormDB.Model(&models.User{}).Count(&userCount).Error; err == nil && userCount == 0 {
			if err := db.Seed(gormDB); err != nil {
				log.Fatalf("auto database seeding failed: %v", err)
			}
			log.Println("Auto-seeded empty database successfully.")
		}
	}

	rdb, err := config.ConnectRedis(cfg)
	if err != nil {
		log.Fatalf("redis connection failed: %v", err)
	}
	defer rdb.Close()

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	router, examSvc, announcementSvc, tryoutSvc := routes.SetUpRouter(cfg, gormDB, rdb)
	examSvc.StartAutoSubmitWorker(ctx)
	announcementSvc.StartPublicHomeSyncWorker(ctx)
	tryoutSvc.StartPublicTryoutSyncWorker(ctx)

	srv := &http.Server{
		Addr:    ":" + cfg.Port,
		Handler: router,
	}

	go func() {
		log.Printf("Server (%s) listening on http://localhost:%s", cfg.AppEnv, cfg.Port)
		log.Printf("Swagger UI available at http://localhost:%s/swagger/index.html", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("server error: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("Shutting down server...")
	cancel()

	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer shutdownCancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Fatalf("server forced to shutdown: %v", err)
	}
}
