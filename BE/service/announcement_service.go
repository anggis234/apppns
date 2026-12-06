package service

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"apppns-be/models"
	"apppns-be/utils"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
)

const (
	publicHomeDataKey         = "public_home:data"
	publicHomeHashKey         = "public_home:hash"
	publicTestimonialsDataKey = "public_testimonials:data"
	publicTestimonialsHashKey = "public_testimonials:hash"
	publicCacheTTL            = 2 * time.Hour
)

// AnnouncementService manages articles, announcements, and landing page summary.
type AnnouncementService struct {
	db  *gorm.DB
	rdb *redis.Client
}

// NewAnnouncementService creates a new AnnouncementService.
func NewAnnouncementService(db *gorm.DB, rdb *redis.Client) *AnnouncementService {
	return &AnnouncementService{db: db, rdb: rdb}
}

// GetPublicHome returns aggregated landing page data from Redis, falling back to PostgreSQL on cache miss.
func (s *AnnouncementService) GetPublicHome(ctx context.Context) (*models.PublicHomeResponse, error) {
	return utils.GetOrRefreshJSONCache(ctx, s.rdb, publicHomeDataKey, publicHomeHashKey, publicCacheTTL, s.queryPublicHomeFromDB)
}

// RefreshPublicHomeCache fetches landing page data from PostgreSQL and updates Redis only if data changed.
func (s *AnnouncementService) RefreshPublicHomeCache(ctx context.Context) (*models.PublicHomeResponse, bool, error) {
	return utils.RefreshJSONCache(ctx, s.rdb, publicHomeDataKey, publicHomeHashKey, publicCacheTTL, s.queryPublicHomeFromDB)
}

// RefreshTestimonialsCache fetches testimonials from PostgreSQL and updates Redis only if data changed.
func (s *AnnouncementService) RefreshTestimonialsCache(ctx context.Context) ([]models.Testimonial, bool, error) {
	return utils.RefreshJSONCache(ctx, s.rdb, publicTestimonialsDataKey, publicTestimonialsHashKey, publicCacheTTL, s.queryTestimonialsFromDB)
}

// StartPublicHomeSyncWorker warms public_home and testimonials caches on startup and syncs every hour if new data is detected.
func (s *AnnouncementService) StartPublicHomeSyncWorker(ctx context.Context) {
	syncAll := func(initial bool) {
		if _, updated, err := s.RefreshPublicHomeCache(ctx); err != nil {
			log.Printf("public home cache sync error: %v", err)
		} else if updated {
			if initial {
				log.Println("public home cache warmed in Redis")
			} else {
				log.Println("public home cache updated in Redis (new data detected)")
			}
		}

		if _, updated, err := s.RefreshTestimonialsCache(ctx); err != nil {
			log.Printf("testimonials cache sync error: %v", err)
		} else if updated {
			if initial {
				log.Println("testimonials cache warmed in Redis")
			} else {
				log.Println("testimonials cache updated in Redis (new data detected)")
			}
		}
	}

	syncAll(true)

	ticker := time.NewTicker(1 * time.Hour)
	go func() {
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				syncAll(false)
			}
		}
	}()
}

func (s *AnnouncementService) queryPublicHomeFromDB() (*models.PublicHomeResponse, error) {
	var categories []models.ExamCategory
	if err := s.db.Order("sort_order ASC, id ASC").Find(&categories).Error; err != nil {
		return nil, err
	}

	var packages []models.TryoutPackage
	if err := s.db.Preload("Category").
		Where("status = ?", models.PackagePublished).
		Order("created_at DESC").
		Limit(6).
		Find(&packages).Error; err != nil {
		return nil, err
	}

	var testimonials []models.Testimonial
	if err := s.db.Where("is_featured = ?", true).
		Order("created_at DESC").
		Limit(6).
		Find(&testimonials).Error; err != nil {
		return nil, err
	}

	var faqs []models.FAQ
	if err := s.db.Order("sort_order ASC, id ASC").Find(&faqs).Error; err != nil {
		return nil, err
	}

	var articles []models.Announcement
	if err := s.db.Where("status = ?", models.AnnouncementPublished).
		Order("created_at DESC").
		Limit(6).
		Find(&articles).Error; err != nil {
		return nil, err
	}

	return &models.PublicHomeResponse{
		Categories:       categories,
		FeaturedPackages: packages,
		Testimonials:     testimonials,
		FAQs:             faqs,
		LatestArticles:   articles,
	}, nil
}

// ListPublished returns all published articles/announcements ordered from newest to oldest.
func (s *AnnouncementService) ListPublished() ([]models.Announcement, error) {
	var items []models.Announcement
	err := s.db.Where("status = ?", models.AnnouncementPublished).
		Order("created_at DESC").
		Find(&items).Error
	return items, err
}

// GetPublishedBySlug returns a single published article/announcement by slug.
func (s *AnnouncementService) GetPublishedBySlug(slug string) (*models.Announcement, error) {
	var item models.Announcement
	err := s.db.Where("slug = ? AND status = ?", slug, models.AnnouncementPublished).
		First(&item).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &item, nil
}

// ListAll returns all announcements (draft and published) for admin management.
func (s *AnnouncementService) ListAll() ([]models.Announcement, error) {
	var items []models.Announcement
	err := s.db.Preload("Author").Order("created_at DESC").Find(&items).Error
	return items, err
}

// GetByID returns a single announcement by ID.
func (s *AnnouncementService) GetByID(id uint) (*models.Announcement, error) {
	var item models.Announcement
	if err := s.db.Preload("Author").First(&item, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &item, nil
}

// Create creates a new article/announcement authored by an admin.
func (s *AnnouncementService) Create(adminID uint, req models.AnnouncementRequest) (*models.Announcement, error) {
	slug := strings.TrimSpace(req.Slug)
	if slug == "" {
		slug = utils.Slugify(req.Title)
	} else {
		slug = utils.Slugify(slug)
	}

	var count int64
	if err := s.db.Model(&models.Announcement{}).Where("slug = ?", slug).Count(&count).Error; err != nil {
		return nil, err
	}
	if count > 0 {
		slug = fmt.Sprintf("%s-%d", slug, time.Now().Unix())
	}

	status := req.Status
	if status == "" {
		status = models.AnnouncementDraft
	}

	item := models.Announcement{
		Title:        strings.TrimSpace(req.Title),
		Slug:         slug,
		Content:      req.Content,
		ThumbnailURL: strings.TrimSpace(req.ThumbnailURL),
		Tag:          strings.TrimSpace(req.Tag),
		Status:       status,
		CreatedBy:    adminID,
	}
	if err := s.db.Create(&item).Error; err != nil {
		return nil, err
	}
	if _, _, err := s.RefreshPublicHomeCache(context.Background()); err != nil {
		log.Printf("public home cache refresh after article create error: %v", err)
	}
	return &item, nil
}

// Update updates an existing article/announcement.
func (s *AnnouncementService) Update(id uint, req models.AnnouncementRequest) (*models.Announcement, error) {
	var item models.Announcement
	if err := s.db.First(&item, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	item.Title = strings.TrimSpace(req.Title)
	item.Content = req.Content
	item.ThumbnailURL = strings.TrimSpace(req.ThumbnailURL)
	item.Tag = strings.TrimSpace(req.Tag)
	if req.Slug != "" {
		item.Slug = utils.Slugify(req.Slug)
	}
	if req.Status != "" {
		item.Status = req.Status
	}

	if err := s.db.Save(&item).Error; err != nil {
		return nil, err
	}
	if _, _, err := s.RefreshPublicHomeCache(context.Background()); err != nil {
		log.Printf("public home cache refresh after article update error: %v", err)
	}
	return &item, nil
}

// Delete removes an announcement by ID.
func (s *AnnouncementService) Delete(id uint) error {
	res := s.db.Delete(&models.Announcement{}, id)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	if _, _, err := s.RefreshPublicHomeCache(context.Background()); err != nil {
		log.Printf("public home cache refresh after article delete error: %v", err)
	}
	return nil
}

// --- Testimonials ---

// ListTestimonials returns all testimonials from Redis, falling back to PostgreSQL on cache miss.
func (s *AnnouncementService) ListTestimonials(ctx context.Context) ([]models.Testimonial, error) {
	return utils.GetOrRefreshJSONCache(ctx, s.rdb, publicTestimonialsDataKey, publicTestimonialsHashKey, publicCacheTTL, s.queryTestimonialsFromDB)
}

func (s *AnnouncementService) queryTestimonialsFromDB() ([]models.Testimonial, error) {
	var items []models.Testimonial
	err := s.db.Order("created_at DESC").Find(&items).Error
	return items, err
}

// CreateTestimonial creates a new participant testimonial.
func (s *AnnouncementService) CreateTestimonial(req models.TestimonialRequest) (*models.Testimonial, error) {
	isFeatured := true
	if req.IsFeatured != nil {
		isFeatured = *req.IsFeatured
	}
	item := models.Testimonial{
		StudentName:      strings.TrimSpace(req.StudentName),
		AchievementBadge: strings.TrimSpace(req.AchievementBadge),
		Content:          req.Content,
		AvatarURL:        strings.TrimSpace(req.AvatarURL),
		IsFeatured:       isFeatured,
	}
	if err := s.db.Create(&item).Error; err != nil {
		return nil, err
	}
	if _, _, err := s.RefreshPublicHomeCache(context.Background()); err != nil {
		log.Printf("public home cache refresh after article create error: %v", err)
	}
	return &item, nil
}

// UpdateTestimonial updates a testimonial by ID.
func (s *AnnouncementService) UpdateTestimonial(id uint, req models.TestimonialRequest) (*models.Testimonial, error) {
	var item models.Testimonial
	if err := s.db.First(&item, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	item.StudentName = strings.TrimSpace(req.StudentName)
	item.AchievementBadge = strings.TrimSpace(req.AchievementBadge)
	item.Content = req.Content
	item.AvatarURL = strings.TrimSpace(req.AvatarURL)
	if req.IsFeatured != nil {
		item.IsFeatured = *req.IsFeatured
	}
	if err := s.db.Save(&item).Error; err != nil {
		return nil, err
	}
	return &item, nil
}

// DeleteTestimonial removes a testimonial by ID.
func (s *AnnouncementService) DeleteTestimonial(id uint) error {
	res := s.db.Delete(&models.Testimonial{}, id)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	return nil
}

// --- FAQs ---

// ListFAQs returns all FAQs ordered by sort_order.
func (s *AnnouncementService) ListFAQs() ([]models.FAQ, error) {
	var items []models.FAQ
	err := s.db.Order("sort_order ASC, id ASC").Find(&items).Error
	return items, err
}

// CreateFAQ creates a new FAQ item.
func (s *AnnouncementService) CreateFAQ(req models.FAQRequest) (*models.FAQ, error) {
	item := models.FAQ{
		Category:  strings.TrimSpace(req.Category),
		Question:  req.Question,
		Answer:    req.Answer,
		SortOrder: req.SortOrder,
	}
	if err := s.db.Create(&item).Error; err != nil {
		return nil, err
	}
	if _, _, err := s.RefreshPublicHomeCache(context.Background()); err != nil {
		log.Printf("public home cache refresh after article create error: %v", err)
	}
	return &item, nil
}

// UpdateFAQ updates an FAQ item by ID.
func (s *AnnouncementService) UpdateFAQ(id uint, req models.FAQRequest) (*models.FAQ, error) {
	var item models.FAQ
	if err := s.db.First(&item, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	item.Category = strings.TrimSpace(req.Category)
	item.Question = req.Question
	item.Answer = req.Answer
	item.SortOrder = req.SortOrder
	if err := s.db.Save(&item).Error; err != nil {
		return nil, err
	}
	return &item, nil
}

// DeleteFAQ removes an FAQ item by ID.
func (s *AnnouncementService) DeleteFAQ(id uint) error {
	res := s.db.Delete(&models.FAQ{}, id)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	return nil
}
