package config

import (
	"context"
	"fmt"
	"log"
	"time"

	"apppns-be/models"
	"apppns-be/utils"
	"github.com/joho/godotenv"
	"github.com/redis/go-redis/v9"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

// Config holds application, database, Redis, and JWT configuration.
type Config struct {
	AppEnv         string
	Port           string
	DBHost         string
	DBPort         string
	DBUser         string
	DBPassword     string
	DBName         string
	DBSSLMode      string
	RedisAddr      string
	RedisPassword  string
	RedisDB        int
	JWTSecret           string
	JWTExpiryHours      int
	CloudinaryCloudName string
	CloudinaryAPIKey    string
	CloudinaryAPISecret string
	CloudinaryFolder    string
	CORSAllowedOrigins  string
	WebhookSecret       string
	GoogleClientID      string
	AppURL              string
	SMTPHost            string
	SMTPPort            string
	SMTPUser            string
	SMTPPassword        string
	SMTPFrom            string
}

// Load loads .env in development and populates Config from environment variables.
func Load() Config {
	env := utils.GetEnv("APP_ENV", "development")
	if env == "development" {
		if err := godotenv.Load(); err != nil {
			log.Println("No .env file loaded, using system environment variables")
		}
	}

	masterKey := utils.LoadMasterKey()

	return Config{
		AppEnv:              env,
		Port:                utils.GetEnv("PORT", "8080"),
		DBHost:              utils.GetEnv("DB_HOST", "localhost"),
		DBPort:              utils.GetEnv("DB_PORT", "5432"),
		DBUser:              utils.GetEnv("DB_USER", "postgres"),
		DBPassword:          utils.ResolveSecret("DB_PASSWORD", utils.GetEnv("DB_PASSWORD", "postgres"), masterKey),
		DBName:              utils.GetEnv("DB_NAME", "apppns_tryout"),
		DBSSLMode:           utils.GetEnv("DB_SSLMODE", "disable"),
		RedisAddr:           utils.GetEnv("REDIS_ADDR", "localhost:6379"),
		RedisPassword:       utils.ResolveSecret("REDIS_PASSWORD", utils.GetEnv("REDIS_PASSWORD", ""), masterKey),
		RedisDB:             utils.GetEnvInt("REDIS_DB", 0),
		JWTSecret:           utils.ResolveSecret("JWT_SECRET", utils.GetEnv("JWT_SECRET", "change-me-in-production"), masterKey),
		JWTExpiryHours:      utils.GetEnvInt("JWT_EXPIRY_HOURS", 24),
		CloudinaryCloudName: utils.GetEnv("CLOUDINARY_CLOUD_NAME", ""),
		CloudinaryAPIKey:    utils.GetEnv("CLOUDINARY_API_KEY", ""),
		CloudinaryAPISecret: utils.ResolveSecret("CLOUDINARY_API_SECRET", utils.GetEnv("CLOUDINARY_API_SECRET", ""), masterKey),
		CloudinaryFolder:    utils.GetEnv("CLOUDINARY_FOLDER", "jadinegri/questions"),
		CORSAllowedOrigins:  utils.GetEnv("CORS_ALLOWED_ORIGINS", "*"),
		WebhookSecret:       utils.ResolveSecret("WEBHOOK_SECRET", utils.GetEnv("WEBHOOK_SECRET", ""), masterKey),
		GoogleClientID:      utils.GetEnv("GOOGLE_CLIENT_ID", ""),
		AppURL:              utils.GetEnv("APP_URL", "http://localhost:5173"),
		SMTPHost:            utils.GetEnv("SMTP_HOST", ""),
		SMTPPort:            utils.GetEnv("SMTP_PORT", "587"),
		SMTPUser:            utils.GetEnv("SMTP_USER", ""),
		SMTPPassword:        utils.ResolveSecret("SMTP_PASSWORD", utils.GetEnv("SMTP_PASSWORD", ""), masterKey),
		SMTPFrom:            utils.GetEnv("SMTP_FROM", ""),
	}
}

// ConnectToDatabase connects to PostgreSQL via GORM and runs schema AutoMigrate.
func ConnectToDatabase(cfg Config) (*gorm.DB, error) {
	dsn := fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=UTC",
		cfg.DBHost, cfg.DBUser, cfg.DBPassword, cfg.DBName, cfg.DBPort, cfg.DBSSLMode,
	)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("connect postgres: %w", err)
	}

	if err := db.AutoMigrate(
		&models.User{},
		&models.ExamCategory{},
		&models.TryoutPackage{},
		&models.PackageBundle{},
		&models.Question{},
		&models.QuestionOption{},
		&models.PromoCode{},
		&models.Transaction{},
		&models.Enrollment{},
		&models.ExamAttempt{},
		&models.UserAnswer{},
		&models.Announcement{},
		&models.StudyMaterial{},
		&models.Testimonial{},
		&models.FAQ{},
		&models.QuestionImportBatch{},
		&models.QuestionImportItem{},
	); err != nil {
		return nil, fmt.Errorf("auto migrate: %w", err)
	}

	return db, nil
}

// ConnectRedis initializes a go-redis client and verifies connectivity.
func ConnectRedis(cfg Config) (*redis.Client, error) {
	rdb := redis.NewClient(&redis.Options{
		Addr:     cfg.RedisAddr,
		Password: cfg.RedisPassword,
		DB:       cfg.RedisDB,
	})

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := rdb.Ping(ctx).Err(); err != nil {
		return nil, fmt.Errorf("ping redis: %w", err)
	}
	return rdb, nil
}
