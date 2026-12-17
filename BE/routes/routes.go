package routes

import (
	"context"
	"time"

	"apppns-be/config"
	"apppns-be/controller"
	"apppns-be/middleware"
	"apppns-be/service"
	"apppns-be/utils"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"
	"gorm.io/gorm"
)

// SetUpRouter initializes services, controllers, middlewares, and all API + Swagger routes.
func SetUpRouter(cfg config.Config, db *gorm.DB, rdb *redis.Client) (*gin.Engine, *service.ExamService, *service.AnnouncementService, *service.TryoutService) {
	if cfg.AppEnv == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.Default()
	r.Use(middleware.CORS(cfg.CORSAllowedOrigins))

	// Services
	authSvc := service.NewAuthService(db, cfg.JWTSecret, cfg.JWTExpiryHours, cfg.GoogleClientID, utils.MailerConfig{
		AppURL:   cfg.AppURL,
		Host:     cfg.SMTPHost,
		Port:     cfg.SMTPPort,
		User:     cfg.SMTPUser,
		Password: cfg.SMTPPassword,
		From:     cfg.SMTPFrom,
	})
	announcementSvc := service.NewAnnouncementService(db, rdb)
	materialSvc := service.NewMaterialService(db, rdb)
	tryoutSvc := service.NewTryoutService(db, rdb)
	refreshPublicHome := func(ctx context.Context) {
		_, _, _ = announcementSvc.RefreshPublicHomeCache(ctx)
	}
	materialSvc.SetOnPublicDataChanged(refreshPublicHome)
	tryoutSvc.SetOnPublicDataChanged(refreshPublicHome)
	enrollmentSvc := service.NewEnrollmentService(db)
	examSvc := service.NewExamService(db, rdb)

	// Controllers
	authCtrl := controller.NewAuthController(authSvc)
	announcementCtrl := controller.NewAnnouncementController(announcementSvc)
	materialCtrl := controller.NewMaterialController(materialSvc)
	tryoutCtrl := controller.NewTryoutController(tryoutSvc, utils.CloudinaryConfig{
		CloudName: cfg.CloudinaryCloudName,
		APIKey:    cfg.CloudinaryAPIKey,
		APISecret: cfg.CloudinaryAPISecret,
		Folder:    cfg.CloudinaryFolder,
	})
	enrollmentCtrl := controller.NewEnrollmentController(enrollmentSvc, cfg.WebhookSecret, cfg.AppEnv)
	examCtrl := controller.NewExamController(examSvc)
	sitemapCtrl := controller.NewSitemapController(db, cfg.AppURL)

	// System, SEO & Swagger
	r.GET("/health", controller.HealthCheck)
	r.GET("/sitemap.xml", sitemapCtrl.SitemapXML)
	r.GET("/swagger/*any", ginSwagger.WrapHandler(swaggerFiles.Handler))

	v1 := r.Group("/api/v1")

	// Public / Landing Page & Informational routes (no auth required)
	public := v1.Group("/public")
	{
		public.GET("/home", announcementCtrl.PublicHome)
		public.GET("/articles", announcementCtrl.ListPublished)
		public.GET("/articles/:slug", announcementCtrl.GetPublishedBySlug)
		public.GET("/materials", materialCtrl.ListPublished)
		public.GET("/materials/:slug", materialCtrl.GetPublishedBySlug)
	}
	v1.GET("/categories", tryoutCtrl.ListPublicCategories)
	v1.GET("/tryouts", tryoutCtrl.ListPublishedPackages)
	v1.GET("/tryouts/:id", tryoutCtrl.GetPublishedPackageDetail)

	// Webhooks (Phase 2)
	v1.POST("/webhooks/payment", enrollmentCtrl.PaymentWebhook)

	// Auth routes (protected by IP rate limiter against brute-force & spam)
	authLimiter := middleware.RateLimitByIP(5, time.Minute)
	auth := v1.Group("/auth")
	{
		auth.POST("/register", authLimiter, authCtrl.Register)
		auth.POST("/login", authLimiter, authCtrl.Login)
		auth.POST("/google", authLimiter, authCtrl.GoogleLogin)
		auth.GET("/verify-email", authCtrl.VerifyEmail)
		auth.POST("/resend-verification", authLimiter, authCtrl.ResendVerification)
		auth.GET("/me", middleware.AuthRequired(cfg.JWTSecret), authCtrl.Me)
	}

	// Participant routes
	participant := v1.Group("")
	participant.Use(middleware.AuthRequired(cfg.JWTSecret), middleware.RoleParticipant())
	{
		participant.POST("/tryouts/:id/enroll", enrollmentCtrl.Enroll)
		participant.GET("/tryouts/:id/leaderboard", tryoutCtrl.Leaderboard)
		participant.GET("/my-tryouts", enrollmentCtrl.MyTryouts)

		exams := participant.Group("/exams")
		{
			exams.POST("/:id/start", examCtrl.Start)
			exams.GET("/:id/sync", examCtrl.Sync)
			exams.POST("/:id/answer", examCtrl.SaveAnswer)
			exams.POST("/:id/pause", examCtrl.Pause)
			exams.POST("/:id/resume", examCtrl.Resume)
			exams.POST("/:id/submit", examCtrl.Submit)
			exams.GET("/:id/result", examCtrl.Result)
		}
	}

	// Admin routes
	admin := v1.Group("/admin")
	admin.Use(middleware.AuthRequired(cfg.JWTSecret), middleware.RoleAdmin())
	{
		admin.GET("/categories", tryoutCtrl.ListCategories)
		admin.POST("/categories", tryoutCtrl.CreateCategory)
		admin.PUT("/categories/:id", tryoutCtrl.UpdateCategory)
		admin.DELETE("/categories/:id", tryoutCtrl.DeleteCategory)

		admin.GET("/tryouts", tryoutCtrl.ListAllPackages)
		admin.POST("/tryouts", tryoutCtrl.CreatePackage)
		admin.PUT("/tryouts/:id", tryoutCtrl.UpdatePackage)
		admin.DELETE("/tryouts/:id", tryoutCtrl.DeletePackage)

		admin.GET("/tryouts/:id/questions", tryoutCtrl.ListQuestions)
		admin.POST("/upload", tryoutCtrl.UploadImage)
		admin.POST("/tryouts/:id/questions", tryoutCtrl.CreateQuestion)
		admin.POST("/tryouts/:id/questions/import", tryoutCtrl.ImportQuestions)
		admin.POST("/tryouts/:id/questions/import/:batch_id/confirm", tryoutCtrl.ConfirmImportQuestions)
		admin.DELETE("/tryouts/:id/questions/import/:batch_id", tryoutCtrl.CancelImportQuestions)
		admin.PUT("/tryouts/:id/questions/:question_id", tryoutCtrl.UpdateQuestion)
		admin.DELETE("/tryouts/:id/questions/:question_id", tryoutCtrl.DeleteQuestion)

		admin.GET("/articles", announcementCtrl.ListAll)
		admin.GET("/articles/:id", announcementCtrl.GetByID)
		admin.POST("/articles", announcementCtrl.Create)
		admin.PUT("/articles/:id", announcementCtrl.Update)
		admin.DELETE("/articles/:id", announcementCtrl.Delete)

		admin.GET("/materials", materialCtrl.ListAll)
		admin.GET("/materials/:id", materialCtrl.GetByID)
		admin.POST("/materials", materialCtrl.Create)
		admin.PUT("/materials/:id", materialCtrl.Update)
		admin.DELETE("/materials/:id", materialCtrl.Delete)

		admin.GET("/testimonials", announcementCtrl.ListTestimonials)
		admin.POST("/testimonials", announcementCtrl.CreateTestimonial)
		admin.PUT("/testimonials/:id", announcementCtrl.UpdateTestimonial)
		admin.DELETE("/testimonials/:id", announcementCtrl.DeleteTestimonial)

		admin.GET("/faqs", announcementCtrl.ListFAQs)
		admin.POST("/faqs", announcementCtrl.CreateFAQ)
		admin.PUT("/faqs/:id", announcementCtrl.UpdateFAQ)
		admin.DELETE("/faqs/:id", announcementCtrl.DeleteFAQ)

		admin.GET("/promo-codes", tryoutCtrl.ListPromoCodes)
		admin.POST("/promo-codes", tryoutCtrl.CreatePromoCode)
		admin.PUT("/promo-codes/:id", tryoutCtrl.UpdatePromoCode)
		admin.DELETE("/promo-codes/:id", tryoutCtrl.DeletePromoCode)

		admin.GET("/enrollments", enrollmentCtrl.ListAll)
		admin.PATCH("/enrollments/:id/status", enrollmentCtrl.UpdateStatus)
		admin.GET("/exams/:id/result", examCtrl.AdminResult)

		admin.GET("/users", authCtrl.ListUsers)
		admin.PATCH("/users/:id/status", authCtrl.UpdateUserStatus)
	}

	return r, examSvc, announcementSvc, tryoutSvc
}
