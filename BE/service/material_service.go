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
	publicMaterialsDataKey = "public_materials:data"
	publicMaterialsHashKey = "public_materials:hash"
)

// MaterialService manages exam study materials for public reading and admin authoring.
type MaterialService struct {
	db  *gorm.DB
	rdb *redis.Client
}

// NewMaterialService creates a new MaterialService.
func NewMaterialService(db *gorm.DB, rdb *redis.Client) *MaterialService {
	return &MaterialService{db: db, rdb: rdb}
}

func (s *MaterialService) queryPublishedMaterialsFromDB() ([]models.StudyMaterial, error) {
	var items []models.StudyMaterial
	err := s.db.Preload("Category").
		Where("status = ?", models.MaterialPublished).
		Order("sort_order ASC, created_at DESC").
		Find(&items).Error
	return items, err
}

func (s *MaterialService) syncPublishedMaterialsCache(ctx context.Context) {
	if s.rdb == nil {
		return
	}
	if _, _, err := utils.RefreshJSONCache(
		ctx,
		s.rdb,
		publicMaterialsDataKey,
		publicMaterialsHashKey,
		publicCacheTTL,
		s.queryPublishedMaterialsFromDB,
	); err != nil {
		log.Printf("public materials cache refresh error: %v", err)
	}
}

// ListPublished returns published study materials filtered optionally by category_id, sub_category, or search keyword.
func (s *MaterialService) ListPublished(ctx context.Context, categoryID *uint, subCategory, search string) ([]models.StudyMaterial, error) {
	all, err := utils.GetOrRefreshJSONCache(
		ctx,
		s.rdb,
		publicMaterialsDataKey,
		publicMaterialsHashKey,
		publicCacheTTL,
		s.queryPublishedMaterialsFromDB,
	)
	if err != nil {
		return nil, err
	}

	subFilter := strings.ToLower(strings.TrimSpace(subCategory))
	searchFilter := strings.ToLower(strings.TrimSpace(search))

	filtered := make([]models.StudyMaterial, 0, len(all))
	for _, item := range all {
		if categoryID != nil && (item.CategoryID == nil || *item.CategoryID != *categoryID) {
			continue
		}
		if subFilter != "" && strings.ToLower(strings.TrimSpace(item.SubCategory)) != subFilter {
			continue
		}
		if searchFilter != "" {
			haystack := strings.ToLower(item.Title + " " + item.Summary + " " + item.SubCategory)
			if !strings.Contains(haystack, searchFilter) {
				continue
			}
		}
		filtered = append(filtered, item)
	}
	return filtered, nil
}

// GetPublishedBySlug returns a single published study material by slug.
func (s *MaterialService) GetPublishedBySlug(slug string) (*models.StudyMaterial, error) {
	var item models.StudyMaterial
	err := s.db.Preload("Category").
		Where("slug = ? AND status = ?", slug, models.MaterialPublished).
		First(&item).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &item, nil
}

// ListAll returns all study materials (draft and published) for admin management.
func (s *MaterialService) ListAll() ([]models.StudyMaterial, error) {
	var items []models.StudyMaterial
	err := s.db.Preload("Category").
		Order("sort_order ASC, created_at DESC").
		Find(&items).Error
	return items, err
}

// GetByID returns a single study material by ID for admin management.
func (s *MaterialService) GetByID(id uint) (*models.StudyMaterial, error) {
	var item models.StudyMaterial
	if err := s.db.Preload("Category").First(&item, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &item, nil
}

// Create creates a new study material authored by an admin.
func (s *MaterialService) Create(adminID uint, req models.StudyMaterialRequest) (*models.StudyMaterial, error) {
	if req.CategoryID != nil {
		var catCount int64
		if err := s.db.Model(&models.ExamCategory{}).Where("id = ?", *req.CategoryID).Count(&catCount).Error; err != nil {
			return nil, err
		}
		if catCount == 0 {
			return nil, fmt.Errorf("%w: exam category not found", ErrBadRequest)
		}
	}

	slug := strings.TrimSpace(req.Slug)
	if slug == "" {
		slug = utils.Slugify(req.Title)
	} else {
		slug = utils.Slugify(slug)
	}

	var count int64
	if err := s.db.Model(&models.StudyMaterial{}).Where("slug = ?", slug).Count(&count).Error; err != nil {
		return nil, err
	}
	if count > 0 {
		slug = fmt.Sprintf("%s-%d", slug, time.Now().Unix())
	}

	status := req.Status
	if status == "" {
		status = models.MaterialDraft
	}

	item := models.StudyMaterial{
		CategoryID:   req.CategoryID,
		SubCategory:  strings.TrimSpace(req.SubCategory),
		Title:        strings.TrimSpace(req.Title),
		Slug:         slug,
		Summary:      strings.TrimSpace(req.Summary),
		Content:      req.Content,
		ThumbnailURL: strings.TrimSpace(req.ThumbnailURL),
		Status:       status,
		SortOrder:    req.SortOrder,
		CreatedBy:    adminID,
	}
	if err := s.db.Create(&item).Error; err != nil {
		return nil, err
	}
	s.syncPublishedMaterialsCache(context.Background())
	return s.GetByID(item.ID)
}

// Update updates an existing study material.
func (s *MaterialService) Update(id uint, req models.StudyMaterialRequest) (*models.StudyMaterial, error) {
	var item models.StudyMaterial
	if err := s.db.First(&item, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	if req.CategoryID != nil {
		var catCount int64
		if err := s.db.Model(&models.ExamCategory{}).Where("id = ?", *req.CategoryID).Count(&catCount).Error; err != nil {
			return nil, err
		}
		if catCount == 0 {
			return nil, fmt.Errorf("%w: exam category not found", ErrBadRequest)
		}
	}

	item.CategoryID = req.CategoryID
	item.SubCategory = strings.TrimSpace(req.SubCategory)
	item.Title = strings.TrimSpace(req.Title)
	item.Summary = strings.TrimSpace(req.Summary)
	item.Content = req.Content
	item.ThumbnailURL = strings.TrimSpace(req.ThumbnailURL)
	item.SortOrder = req.SortOrder
	if req.Slug != "" {
		item.Slug = utils.Slugify(req.Slug)
	}
	if req.Status != "" {
		item.Status = req.Status
	}

	if err := s.db.Save(&item).Error; err != nil {
		return nil, err
	}
	s.syncPublishedMaterialsCache(context.Background())
	return s.GetByID(item.ID)
}

// Delete removes a study material by ID.
func (s *MaterialService) Delete(id uint) error {
	res := s.db.Delete(&models.StudyMaterial{}, id)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	s.syncPublishedMaterialsCache(context.Background())
	return nil
}
