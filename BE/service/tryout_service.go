package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strconv"
	"strings"
	"time"

	"apppns-be/models"
	"apppns-be/utils"
	"github.com/redis/go-redis/v9"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

const (
	publicCategoriesDataKey = "public_categories:data"
	publicCategoriesHashKey = "public_categories:hash"
	publicTryoutsDataKey    = "public_tryouts:data"
	publicTryoutsHashKey    = "public_tryouts:hash"
)

func publicTryoutByIDKey(id uint) string {
	return fmt.Sprintf("public_tryout:id:%d", id)
}

func publicTryoutBySlugKey(slug string) string {
	return fmt.Sprintf("public_tryout:slug:%s", slug)
}

// TryoutService manages exam categories, tryout packages, bundling, questions, promo codes, and leaderboards.
type TryoutService struct {
	db                  *gorm.DB
	rdb                 *redis.Client
	onPublicDataChanged func(context.Context)
}

// NewTryoutService creates a new TryoutService.
func NewTryoutService(db *gorm.DB, rdb *redis.Client) *TryoutService {
	return &TryoutService{db: db, rdb: rdb}
}

// SetOnPublicDataChanged registers a callback invoked when categories or packages change in Redis.
func (s *TryoutService) SetOnPublicDataChanged(fn func(context.Context)) {
	s.onPublicDataChanged = fn
}

// StartPublicTryoutSyncWorker warms categories and published tryout packages in Redis and syncs every hour if changed.
func (s *TryoutService) StartPublicTryoutSyncWorker(ctx context.Context) {
	syncAll := func(initial bool) {
		if _, updated, err := s.RefreshCategoriesCache(ctx); err != nil {
			log.Printf("categories cache sync error: %v", err)
		} else if updated {
			if initial {
				log.Println("categories cache warmed in Redis")
			} else {
				log.Println("categories cache updated in Redis (new data detected)")
			}
		}

		if _, updated, err := s.RefreshPublishedPackagesCache(ctx); err != nil {
			log.Printf("tryout packages cache sync error: %v", err)
		} else if updated {
			if initial {
				log.Println("tryout packages cache warmed in Redis")
			} else {
				log.Println("tryout packages cache updated in Redis (new data detected)")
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

// RefreshCategoriesCache fetches categories from PostgreSQL and updates Redis if changed.
func (s *TryoutService) RefreshCategoriesCache(ctx context.Context) ([]models.ExamCategory, bool, error) {
	items, updated, err := utils.RefreshJSONCache(ctx, s.rdb, publicCategoriesDataKey, publicCategoriesHashKey, publicCacheTTL, s.queryCategoriesFromDB)
	if err == nil && updated && s.onPublicDataChanged != nil {
		s.onPublicDataChanged(ctx)
	}
	return items, updated, err
}

// RefreshPublishedPackagesCache fetches published tryout packages from PostgreSQL and updates Redis if changed.
func (s *TryoutService) RefreshPublishedPackagesCache(ctx context.Context) ([]models.TryoutPackage, bool, error) {
	items, updated, err := utils.RefreshJSONCache(ctx, s.rdb, publicTryoutsDataKey, publicTryoutsHashKey, publicCacheTTL, s.queryPublishedPackagesFromDB)
	if err != nil {
		return nil, false, err
	}
	if s.rdb != nil {
		s.syncPublishedPackageDetailKeys(ctx, items)
	}
	if updated && s.onPublicDataChanged != nil {
		s.onPublicDataChanged(ctx)
	}
	return items, updated, nil
}

func (s *TryoutService) syncPublishedPackageDetailKeys(ctx context.Context, items []models.TryoutPackage) {
	pipe := s.rdb.Pipeline()
	for _, pkg := range items {
		if pkg.Status != models.PackagePublished {
			continue
		}
		if payload, err := json.Marshal(pkg); err == nil {
			pipe.Set(ctx, publicTryoutByIDKey(pkg.ID), payload, publicCacheTTL)
			if pkg.Slug != "" {
				pipe.Set(ctx, publicTryoutBySlugKey(pkg.Slug), payload, publicCacheTTL)
			}
		}
	}
	if _, err := pipe.Exec(ctx); err != nil {
		log.Printf("warning: failed to sync tryout detail keys in redis: %v", err)
	}
}

func (s *TryoutService) evictPublishedPackageDetailKeys(ctx context.Context, id uint, slugs ...string) {
	if s.rdb == nil {
		return
	}
	keys := []string{publicTryoutByIDKey(id)}
	for _, slug := range slugs {
		if slug != "" {
			keys = append(keys, publicTryoutBySlugKey(slug))
		}
	}
	if err := s.rdb.Del(ctx, keys...).Err(); err != nil {
		log.Printf("warning: failed to delete tryout detail keys from redis: %v", err)
	}
}

// --- Exam Categories ---

// ListCategories returns all exam categories from Redis, falling back to PostgreSQL on cache miss.
func (s *TryoutService) ListCategories(ctx context.Context) ([]models.ExamCategory, error) {
	return utils.GetOrRefreshJSONCache(ctx, s.rdb, publicCategoriesDataKey, publicCategoriesHashKey, publicCacheTTL, s.queryCategoriesFromDB)
}

func (s *TryoutService) queryCategoriesFromDB() ([]models.ExamCategory, error) {
	var items []models.ExamCategory
	err := s.db.Order("sort_order ASC, id ASC").Find(&items).Error
	return items, err
}

// CreateCategory creates a new exam category.
func (s *TryoutService) CreateCategory(req models.CategoryRequest) (*models.ExamCategory, error) {
	name := strings.TrimSpace(req.Name)
	slug := strings.TrimSpace(req.Slug)
	if slug == "" {
		slug = utils.Slugify(name)
	} else {
		slug = utils.Slugify(slug)
	}

	var count int64
	if err := s.db.Model(&models.ExamCategory{}).
		Where("LOWER(name) = LOWER(?) OR slug = ?", name, slug).
		Count(&count).Error; err != nil {
		return nil, err
	}
	if count > 0 {
		return nil, fmt.Errorf("%w: category or slug already exists", ErrConflict)
	}

	cat := models.ExamCategory{
		Name:        name,
		Slug:        slug,
		Tagline:     strings.TrimSpace(req.Tagline),
		Description: strings.TrimSpace(req.Description),
		IconURL:     strings.TrimSpace(req.IconURL),
		SortOrder:   req.SortOrder,
	}
	if err := s.db.Create(&cat).Error; err != nil {
		return nil, err
	}
	if _, _, cacheErr := s.RefreshCategoriesCache(context.Background()); cacheErr != nil {
		log.Printf("warning: failed to refresh categories cache after create: %v", cacheErr)
	}
	return &cat, nil
}

// UpdateCategory updates an exam category by ID.
func (s *TryoutService) UpdateCategory(id uint, req models.CategoryRequest) (*models.ExamCategory, error) {
	var cat models.ExamCategory
	if err := s.db.First(&cat, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	cat.Name = strings.TrimSpace(req.Name)
	if req.Slug != "" {
		cat.Slug = utils.Slugify(req.Slug)
	}
	cat.Tagline = strings.TrimSpace(req.Tagline)
	cat.Description = strings.TrimSpace(req.Description)
	cat.IconURL = strings.TrimSpace(req.IconURL)
	cat.SortOrder = req.SortOrder
	if err := s.db.Save(&cat).Error; err != nil {
		return nil, err
	}
	bgCtx := context.Background()
	if _, _, cacheErr := s.RefreshCategoriesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh categories cache after update: %v", cacheErr)
	}
	if _, _, cacheErr := s.RefreshPublishedPackagesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh tryout packages cache after category update: %v", cacheErr)
	}
	return &cat, nil
}

// DeleteCategory deletes an exam category by ID.
func (s *TryoutService) DeleteCategory(id uint) error {
	res := s.db.Delete(&models.ExamCategory{}, id)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	bgCtx := context.Background()
	if _, _, cacheErr := s.RefreshCategoriesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh categories cache after delete: %v", cacheErr)
	}
	if _, _, cacheErr := s.RefreshPublishedPackagesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh tryout packages cache after category delete: %v", cacheErr)
	}
	return nil
}

// --- Tryout Packages & Bundling ---

// ListPublishedPackages returns paginated published tryout packages from Redis, filtered in-memory by category slug/id and search query.
func (s *TryoutService) ListPublishedPackages(ctx context.Context, categoryFilter, search string, page, limit int) (*models.PaginatedResponse, error) {
	all, err := utils.GetOrRefreshJSONCache(ctx, s.rdb, publicTryoutsDataKey, publicTryoutsHashKey, publicCacheTTL, s.queryPublishedPackagesFromDB)
	if err != nil {
		return nil, err
	}

	catFilter := strings.ToLower(strings.TrimSpace(categoryFilter))
	catIDFilter, isNumericCat := uint64(0), false
	if catFilter != "" {
		if parsed, parseErr := strconv.ParseUint(catFilter, 10, 64); parseErr == nil {
			catIDFilter = parsed
			isNumericCat = true
		}
	}
	searchLower := strings.ToLower(strings.TrimSpace(search))

	if catFilter == "" && searchLower == "" {
		res := utils.PaginateSlice(all, page, limit)
		return &res, nil
	}

	filtered := make([]models.TryoutPackage, 0, len(all))
	for _, pkg := range all {
		if catFilter != "" {
			if isNumericCat {
				if uint64(pkg.CategoryID) != catIDFilter {
					continue
				}
			} else if pkg.Category == nil || strings.ToLower(pkg.Category.Slug) != catFilter {
				continue
			}
		}

		if searchLower != "" {
			titleMatch := strings.Contains(strings.ToLower(pkg.Title), searchLower)
			descMatch := strings.Contains(strings.ToLower(pkg.Description), searchLower)
			if !titleMatch && !descMatch {
				continue
			}
		}

		filtered = append(filtered, pkg)
	}
	res := utils.PaginateSlice(filtered, page, limit)
	return &res, nil
}

// GetPublishedPackageBySlugOrID returns details of a published tryout package from Redis by slug or numeric ID.
func (s *TryoutService) GetPublishedPackageBySlugOrID(ctx context.Context, slugOrID string) (*models.TryoutPackage, error) {
	id, isNumeric := uint64(0), false
	if parsed, parseErr := strconv.ParseUint(slugOrID, 10, 64); parseErr == nil {
		id = parsed
		isNumeric = true
	}

	if s.rdb != nil {
		detailKey := publicTryoutBySlugKey(slugOrID)
		if isNumeric {
			detailKey = publicTryoutByIDKey(uint(id))
		}
		if cached, err := s.rdb.Get(ctx, detailKey).Bytes(); err == nil {
			var pkg models.TryoutPackage
			if jsonErr := json.Unmarshal(cached, &pkg); jsonErr == nil && pkg.Status == models.PackagePublished {
				return &pkg, nil
			}
		}
	}

	all, err := utils.GetOrRefreshJSONCache(ctx, s.rdb, publicTryoutsDataKey, publicTryoutsHashKey, publicCacheTTL, s.queryPublishedPackagesFromDB)
	if err != nil {
		return nil, err
	}

	for i := range all {
		if (isNumeric && uint64(all[i].ID) == id) || (!isNumeric && all[i].Slug == slugOrID) {
			pkg := all[i]
			if s.rdb != nil {
				s.syncPublishedPackageDetailKeys(ctx, []models.TryoutPackage{pkg})
			}
			return &pkg, nil
		}
	}
	return nil, ErrNotFound
}

func (s *TryoutService) queryPublishedPackagesFromDB() ([]models.TryoutPackage, error) {
	var items []models.TryoutPackage
	err := s.db.Preload("Category").
		Preload("BundleItems.ChildPackage").
		Where("status = ?", models.PackagePublished).
		Order("created_at DESC").
		Find(&items).Error
	return items, err
}

// ListAllPackages returns paginated tryout packages for admin management.
func (s *TryoutService) ListAllPackages(page, limit int) (*models.PaginatedResponse, error) {
	page, limit = utils.NormalizePagination(page, limit, 20)
	var total int64
	if err := s.db.Model(&models.TryoutPackage{}).Count(&total).Error; err != nil {
		return nil, err
	}

	var items []models.TryoutPackage
	offset := (page - 1) * limit
	if err := s.db.Preload("Category").
		Preload("BundleItems.ChildPackage").
		Order("created_at DESC, id DESC").
		Limit(limit).Offset(offset).
		Find(&items).Error; err != nil {
		return nil, err
	}
	res := utils.BuildPaginatedResponse(items, page, limit, total)
	return &res, nil
}

// CreatePackage creates a new single or bundling tryout package.
func (s *TryoutService) CreatePackage(req models.TryoutPackageRequest) (*models.TryoutPackage, error) {
	var cat models.ExamCategory
	if err := s.db.First(&cat, req.CategoryID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("%w: category not found", ErrBadRequest)
		}
		return nil, err
	}

	slug := strings.TrimSpace(req.Slug)
	if slug == "" {
		slug = utils.Slugify(req.Title)
	} else {
		slug = utils.Slugify(slug)
	}
	var slugCount int64
	if err := s.db.Model(&models.TryoutPackage{}).Where("slug = ?", slug).Count(&slugCount).Error; err != nil {
		return nil, err
	}
	if slugCount > 0 {
		slug = fmt.Sprintf("%s-%d", slug, time.Now().Unix())
	}

	pkgType := req.PackageType
	if pkgType == "" {
		pkgType = models.PackageTypeSingle
	}
	scoringType := req.ScoringType
	if scoringType == "" {
		scoringType = models.ScoringStandard
	}
	totalQ := req.TotalQuestions
	if totalQ <= 0 {
		totalQ = 100
	}
	duration := req.DurationMinutes
	if duration <= 0 {
		duration = 100
	}
	isRetake := true
	if req.IsRetakeAllowed != nil {
		isRetake = *req.IsRetakeAllowed
	}
	isFree := true
	if req.IsFree != nil {
		isFree = *req.IsFree
	}
	status := req.Status
	if status == "" {
		status = models.PackageDraft
	}

	pkg := models.TryoutPackage{
		CategoryID:         req.CategoryID,
		Title:              strings.TrimSpace(req.Title),
		Slug:               slug,
		Description:        req.Description,
		PackageType:        pkgType,
		ScoringType:        scoringType,
		TotalQuestions:     totalQ,
		DurationMinutes:    duration,
		IsRetakeAllowed:    isRetake,
		ActiveDurationDays: req.ActiveDurationDays,
		StartsAt:           req.StartsAt,
		EndsAt:             req.EndsAt,
		IsFree:             isFree,
		OriginalPrice:      req.OriginalPrice,
		DiscountPrice:      req.DiscountPrice,
		Status:             status,
	}

	err := s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&pkg).Error; err != nil {
			return err
		}
		if pkgType == models.PackageTypeBundling && len(req.BundlePackageIDs) > 0 {
			bundles := make([]models.PackageBundle, 0, len(req.BundlePackageIDs))
			for _, childID := range req.BundlePackageIDs {
				bundles = append(bundles, models.PackageBundle{
					BundlePackageID: pkg.ID,
					ChildPackageID:  childID,
				})
			}
			if err := tx.Create(&bundles).Error; err != nil {
				return err
			}
			pkg.BundleItems = bundles
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	pkg.Category = &cat
	if _, _, cacheErr := s.RefreshPublishedPackagesCache(context.Background()); cacheErr != nil {
		log.Printf("warning: failed to refresh tryout packages cache after create: %v", cacheErr)
	}
	return &pkg, nil
}

// UpdatePackage updates an existing tryout package and its bundle items if applicable.
func (s *TryoutService) UpdatePackage(id uint, req models.TryoutPackageRequest) (*models.TryoutPackage, error) {
	var pkg models.TryoutPackage
	if err := s.db.First(&pkg, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	oldSlug := pkg.Slug

	err := s.db.Transaction(func(tx *gorm.DB) error {
		pkg.CategoryID = req.CategoryID
		pkg.Title = strings.TrimSpace(req.Title)
		if req.Slug != "" {
			pkg.Slug = utils.Slugify(req.Slug)
		}
		pkg.Description = req.Description
		if req.PackageType != "" {
			pkg.PackageType = req.PackageType
		}
		if req.ScoringType != "" {
			pkg.ScoringType = req.ScoringType
		}
		if req.TotalQuestions > 0 {
			pkg.TotalQuestions = req.TotalQuestions
		}
		if req.DurationMinutes > 0 {
			pkg.DurationMinutes = req.DurationMinutes
		}
		if req.IsRetakeAllowed != nil {
			pkg.IsRetakeAllowed = *req.IsRetakeAllowed
		}
		pkg.ActiveDurationDays = req.ActiveDurationDays
		pkg.StartsAt = req.StartsAt
		pkg.EndsAt = req.EndsAt
		if req.IsFree != nil {
			pkg.IsFree = *req.IsFree
		}
		pkg.OriginalPrice = req.OriginalPrice
		pkg.DiscountPrice = req.DiscountPrice
		if req.Status != "" {
			pkg.Status = req.Status
		}

		if err := tx.Save(&pkg).Error; err != nil {
			return err
		}

		if req.BundlePackageIDs != nil {
			if err := tx.Where("bundle_package_id = ?", pkg.ID).Delete(&models.PackageBundle{}).Error; err != nil {
				return err
			}
			if len(req.BundlePackageIDs) > 0 {
				bundles := make([]models.PackageBundle, 0, len(req.BundlePackageIDs))
				for _, childID := range req.BundlePackageIDs {
					bundles = append(bundles, models.PackageBundle{
						BundlePackageID: pkg.ID,
						ChildPackageID:  childID,
					})
				}
				if err := tx.Create(&bundles).Error; err != nil {
					return err
				}
				pkg.BundleItems = bundles
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	bgCtx := context.Background()
	if pkg.Status != models.PackagePublished || oldSlug != pkg.Slug {
		s.evictPublishedPackageDetailKeys(bgCtx, pkg.ID, oldSlug, pkg.Slug)
	}
	if _, _, cacheErr := s.RefreshPublishedPackagesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh tryout packages cache after update: %v", cacheErr)
	}
	return &pkg, nil
}

// DeletePackage deletes a tryout package by ID.
func (s *TryoutService) DeletePackage(id uint) error {
	var pkg models.TryoutPackage
	_ = s.db.Select("id", "slug").First(&pkg, id).Error

	res := s.db.Delete(&models.TryoutPackage{}, id)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	bgCtx := context.Background()
	s.evictPublishedPackageDetailKeys(bgCtx, id, pkg.Slug)
	if _, _, cacheErr := s.RefreshPublishedPackagesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh tryout packages cache after delete: %v", cacheErr)
	}
	return nil
}

// GetLeaderboard returns the top completed attempts for a tryout package.
func (s *TryoutService) GetLeaderboard(packageID uint, limit int) ([]models.LeaderboardEntryDTO, error) {
	if limit <= 0 || limit > 100 {
		limit = 50
	}

	var attempts []models.ExamAttempt
	err := s.db.Joins("JOIN enrollments ON enrollments.id = exam_attempts.enrollment_id").
		Preload("Enrollment.User").
		Where("enrollments.package_id = ? AND exam_attempts.status = ?", packageID, models.AttemptCompleted).
		Order("exam_attempts.total_score DESC, exam_attempts.finished_at ASC").
		Limit(limit).
		Find(&attempts).Error
	if err != nil {
		return nil, err
	}

	entries := make([]models.LeaderboardEntryDTO, 0, len(attempts))
	seenUsers := make(map[uint]bool)
	rank := 1
	for _, att := range attempts {
		if att.Enrollment == nil || att.Enrollment.User == nil {
			continue
		}
		u := att.Enrollment.User
		if seenUsers[u.ID] {
			continue
		}
		seenUsers[u.ID] = true

		subtests := make(map[string]interface{})
		if len(att.SubtestScores) > 0 {
			_ = json.Unmarshal(att.SubtestScores, &subtests)
		}

		entries = append(entries, models.LeaderboardEntryDTO{
			Rank:          rank,
			UserID:        u.ID,
			FullName:      u.FullName,
			TargetExam:    u.TargetExam,
			TotalScore:    att.TotalScore,
			SubtestScores: subtests,
			FinishedAt:    att.FinishedAt,
		})
		rank++
	}
	return entries, nil
}

// --- Questions & Options ---

// ListQuestionsByPackage returns all questions and options in a package for admin review.
func (s *TryoutService) ListQuestionsByPackage(packageID uint) ([]models.Question, error) {
	var questions []models.Question
	err := s.db.Preload("Options", func(db *gorm.DB) *gorm.DB {
		return db.Order("option_label ASC")
	}).Where("package_id = ?", packageID).
		Order("order_number ASC").
		Find(&questions).Error
	return questions, err
}

func validateQuestionRequest(req models.QuestionRequest) error {
	if strings.TrimSpace(req.QuestionText) == "" && strings.TrimSpace(req.ImageURL) == "" {
		return fmt.Errorf("%w: pertanyaan teks atau gambar wajib diisi", ErrBadRequest)
	}
	for _, opt := range req.Options {
		if strings.TrimSpace(opt.OptionText) == "" && strings.TrimSpace(opt.ImageURL) == "" {
			return fmt.Errorf("%w: pilihan jawaban %s wajib memiliki teks atau gambar", ErrBadRequest, opt.OptionLabel)
		}
	}
	return nil
}

// CreateQuestion adds a question and its options to a tryout package.
func (s *TryoutService) CreateQuestion(packageID uint, req models.QuestionRequest) (*models.Question, error) {
	if err := validateQuestionRequest(req); err != nil {
		return nil, err
	}
	var pkg models.TryoutPackage
	if err := s.db.First(&pkg, packageID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	options := make([]models.QuestionOption, 0, len(req.Options))
	for _, opt := range req.Options {
		options = append(options, models.QuestionOption{
			OptionLabel: opt.OptionLabel,
			OptionText:  opt.OptionText,
			ImageURL:    opt.ImageURL,
			IsCorrect:   opt.IsCorrect,
			ScoreWeight: opt.ScoreWeight,
		})
	}

	question := models.Question{
		PackageID:           packageID,
		SubCategory:         strings.TrimSpace(req.SubCategory),
		QuestionText:        req.QuestionText,
		ImageURL:            req.ImageURL,
		ImageCaption:        req.ImageCaption,
		ExplanationText:     req.ExplanationText,
		ExplanationVideoURL: strings.TrimSpace(req.ExplanationVideoURL),
		OrderNumber:         req.OrderNumber,
		Options:             options,
	}

	if err := s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.Question{}).
			Where("package_id = ? AND order_number >= ?", packageID, req.OrderNumber).
			Update("order_number", gorm.Expr("order_number + 1")).Error; err != nil {
			return err
		}
		return tx.Create(&question).Error
	}); err != nil {
		return nil, err
	}
	return &question, nil
}

// UpdateQuestion updates a question and reconciles its options in place so existing
// participant answers referencing option IDs are preserved.
func (s *TryoutService) UpdateQuestion(packageID, questionID uint, req models.QuestionRequest) (*models.Question, error) {
	if err := validateQuestionRequest(req); err != nil {
		return nil, err
	}
	var question models.Question
	if err := s.db.Where("id = ? AND package_id = ?", questionID, packageID).First(&question).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	err := s.db.Transaction(func(tx *gorm.DB) error {
		oldOrder := question.OrderNumber
		newOrder := req.OrderNumber
		if newOrder < oldOrder {
			if err := tx.Model(&models.Question{}).
				Where("package_id = ? AND id <> ? AND order_number >= ? AND order_number < ?", packageID, question.ID, newOrder, oldOrder).
				Update("order_number", gorm.Expr("order_number + 1")).Error; err != nil {
				return err
			}
		} else if newOrder > oldOrder {
			if err := tx.Model(&models.Question{}).
				Where("package_id = ? AND id <> ? AND order_number > ? AND order_number <= ?", packageID, question.ID, oldOrder, newOrder).
				Update("order_number", gorm.Expr("order_number - 1")).Error; err != nil {
				return err
			}
		}

		question.SubCategory = strings.TrimSpace(req.SubCategory)
		question.QuestionText = req.QuestionText
		question.ImageURL = req.ImageURL
		question.ImageCaption = req.ImageCaption
		question.ExplanationText = req.ExplanationText
		question.ExplanationVideoURL = strings.TrimSpace(req.ExplanationVideoURL)
		question.OrderNumber = req.OrderNumber

		if err := tx.Save(&question).Error; err != nil {
			return err
		}

		var existingOpts []models.QuestionOption
		if err := tx.Where("question_id = ?", question.ID).Find(&existingOpts).Error; err != nil {
			return err
		}

		existingByLabel := make(map[string]models.QuestionOption, len(existingOpts))
		for _, opt := range existingOpts {
			existingByLabel[opt.OptionLabel] = opt
		}

		seenLabels := make(map[string]bool, len(req.Options))
		for _, optReq := range req.Options {
			seenLabels[optReq.OptionLabel] = true
			if existing, ok := existingByLabel[optReq.OptionLabel]; ok {
				existing.OptionText = optReq.OptionText
				existing.ImageURL = optReq.ImageURL
				existing.IsCorrect = optReq.IsCorrect
				existing.ScoreWeight = optReq.ScoreWeight
				if err := tx.Save(&existing).Error; err != nil {
					return err
				}
			} else {
				newOpt := models.QuestionOption{
					QuestionID:  question.ID,
					OptionLabel: optReq.OptionLabel,
					OptionText:  optReq.OptionText,
					ImageURL:    optReq.ImageURL,
					IsCorrect:   optReq.IsCorrect,
					ScoreWeight: optReq.ScoreWeight,
				}
				if err := tx.Create(&newOpt).Error; err != nil {
					return err
				}
			}
		}

		for _, existing := range existingOpts {
			if seenLabels[existing.OptionLabel] {
				continue
			}
			if err := tx.Model(&models.UserAnswer{}).
				Where("selected_option_id = ?", existing.ID).
				Update("selected_option_id", nil).Error; err != nil {
				return err
			}
			if err := tx.Delete(&existing).Error; err != nil {
				return err
			}
		}

		var options []models.QuestionOption
		if err := tx.Where("question_id = ?", question.ID).Order("option_label ASC").Find(&options).Error; err != nil {
			return err
		}
		question.Options = options
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &question, nil
}

// DeleteQuestion deletes a question from a package and shifts subsequent order numbers down.
func (s *TryoutService) DeleteQuestion(packageID, questionID uint) error {
	err := s.db.Transaction(func(tx *gorm.DB) error {
		var question models.Question
		if err := tx.Where("id = ? AND package_id = ?", questionID, packageID).First(&question).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if err := tx.Delete(&question).Error; err != nil {
			return err
		}
		return tx.Model(&models.Question{}).
			Where("package_id = ? AND order_number > ?", packageID, question.OrderNumber).
			Update("order_number", gorm.Expr("order_number - 1")).Error
	})
	if err != nil {
		return err
	}
	bgCtx := context.Background()
	if _, _, cacheErr := s.RefreshCategoriesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh categories cache after delete: %v", cacheErr)
	}
	if _, _, cacheErr := s.RefreshPublishedPackagesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh tryout packages cache after category delete: %v", cacheErr)
	}
	return nil
}

// --- Promo Codes (Admin Phase 2) ---

// ListPromoCodes returns all promo codes.
func (s *TryoutService) ListPromoCodes() ([]models.PromoCode, error) {
	var items []models.PromoCode
	err := s.db.Order("id DESC").Find(&items).Error
	return items, err
}

// CreatePromoCode creates a new discount promo code.
func (s *TryoutService) CreatePromoCode(req models.PromoCodeRequest) (*models.PromoCode, error) {
	code := strings.ToUpper(strings.TrimSpace(req.Code))
	var count int64
	if err := s.db.Model(&models.PromoCode{}).Where("code = ?", code).Count(&count).Error; err != nil {
		return nil, err
	}
	if count > 0 {
		return nil, fmt.Errorf("%w: promo code already exists", ErrConflict)
	}

	dType := req.DiscountType
	if dType == "" {
		dType = models.DiscountPercentage
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	promo := models.PromoCode{
		Code:          code,
		DiscountType:  dType,
		DiscountValue: req.DiscountValue,
		MaxUsage:      req.MaxUsage,
		ValidUntil:    req.ValidUntil,
		IsActive:      isActive,
	}
	if err := s.db.Create(&promo).Error; err != nil {
		return nil, err
	}
	return &promo, nil
}

// UpdatePromoCode updates an existing promo code.
func (s *TryoutService) UpdatePromoCode(id uint, req models.PromoCodeRequest) (*models.PromoCode, error) {
	var promo models.PromoCode
	if err := s.db.First(&promo, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	promo.Code = strings.ToUpper(strings.TrimSpace(req.Code))
	if req.DiscountType != "" {
		promo.DiscountType = req.DiscountType
	}
	promo.DiscountValue = req.DiscountValue
	promo.MaxUsage = req.MaxUsage
	promo.ValidUntil = req.ValidUntil
	if req.IsActive != nil {
		promo.IsActive = *req.IsActive
	}
	if err := s.db.Save(&promo).Error; err != nil {
		return nil, err
	}
	return &promo, nil
}

// DeletePromoCode removes a promo code by ID.
func (s *TryoutService) DeletePromoCode(id uint) error {
	res := s.db.Delete(&models.PromoCode{}, id)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	bgCtx := context.Background()
	if _, _, cacheErr := s.RefreshCategoriesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh categories cache after delete: %v", cacheErr)
	}
	if _, _, cacheErr := s.RefreshPublishedPackagesCache(bgCtx); cacheErr != nil {
		log.Printf("warning: failed to refresh tryout packages cache after category delete: %v", cacheErr)
	}
	return nil
}

// --- Excel Question Import (Staging -> Confirmation -> Permanent + Cleanup) ---

func safeCell(row []string, idx int) string {
	if idx < 0 || idx >= len(row) {
		return ""
	}
	return strings.TrimSpace(row[idx])
}

// StageImportQuestionsFromXLSX parses an uploaded .xlsx file matching templateImportSoal.xlsx
// and stores the parsed questions in staging tables awaiting admin confirmation.
func (s *TryoutService) StageImportQuestionsFromXLSX(packageID uint, fileName string, fileBytes []byte) (*models.QuestionImportBatchDTO, error) {
	var pkg models.TryoutPackage
	if err := s.db.First(&pkg, packageID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	rows, err := utils.ParseXLSXRows(fileBytes)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrBadRequest, err)
	}
	if len(rows) < 2 {
		return nil, fmt.Errorf("%w: file excel kosong atau tidak memiliki baris soal", ErrBadRequest)
	}

	labels := []string{"A", "B", "C", "D", "E"}
	previewItems := make([]models.QuestionImportPreviewItemDTO, 0, len(rows)-1)
	dbItems := make([]models.QuestionImportItem, 0, len(rows)-1)

	for rIdx := 1; rIdx < len(rows); rIdx++ {
		row := rows[rIdx]
		questionImage := safeCell(row, 2)
		questionText := safeCell(row, 3)
		if questionText == "" && questionImage == "" {
			continue
		}

		orderNum, convErr := strconv.Atoi(safeCell(row, 0))
		if convErr != nil || orderNum <= 0 {
			orderNum = len(dbItems) + 1
		}
		subCat := safeCell(row, 1)
		if subCat == "" {
			subCat = "Umum"
		}
		explanation := safeCell(row, 19)

		opts := make([]models.QuestionOptionRequest, 0, 5)
		maxWeight := 0
		for i := 0; i < 5; i++ {
			optText := safeCell(row, 4+i*3)
			optImage := safeCell(row, 5+i*3)
			if optText == "" && optImage == "" {
				continue
			}
			weight, _ := strconv.Atoi(safeCell(row, 6+i*3))
			if weight > maxWeight {
				maxWeight = weight
			}
			opts = append(opts, models.QuestionOptionRequest{
				OptionLabel: labels[i],
				OptionText:  optText,
				ImageURL:    optImage,
				ScoreWeight: weight,
			})
		}

		if len(opts) < 2 {
			return nil, fmt.Errorf("%w: baris %d memiliki kurang dari 2 pilihan jawaban", ErrBadRequest, rIdx+1)
		}

		if maxWeight > 0 {
			markedCorrect := false
			for i := range opts {
				if opts[i].ScoreWeight == maxWeight && !markedCorrect {
					opts[i].IsCorrect = true
					markedCorrect = true
				}
			}
		} else {
			opts[0].IsCorrect = true
		}

		optsBytes, err := json.Marshal(opts)
		if err != nil {
			return nil, err
		}

		dbItems = append(dbItems, models.QuestionImportItem{
			OrderNumber:     orderNum,
			SubCategory:     subCat,
			QuestionText:    questionText,
			ImageURL:        questionImage,
			ExplanationText: explanation,
			OptionsJSON:     datatypes.JSON(optsBytes),
		})
		previewItems = append(previewItems, models.QuestionImportPreviewItemDTO{
			OrderNumber:     orderNum,
			SubCategory:     subCat,
			QuestionText:    questionText,
			ImageURL:        questionImage,
			ExplanationText: explanation,
			Options:         opts,
		})
	}

	if len(dbItems) == 0 {
		return nil, fmt.Errorf("%w: tidak ada soal valid yang ditemukan pada file excel", ErrBadRequest)
	}

	batch := models.QuestionImportBatch{
		PackageID:      packageID,
		FileName:       fileName,
		TotalQuestions: len(dbItems),
		Items:          dbItems,
	}

	if err := s.db.Create(&batch).Error; err != nil {
		return nil, err
	}

	for i := range batch.Items {
		previewItems[i].ID = batch.Items[i].ID
	}

	return &models.QuestionImportBatchDTO{
		BatchID:        batch.ID,
		PackageID:      batch.PackageID,
		FileName:       batch.FileName,
		TotalQuestions: batch.TotalQuestions,
		CreatedAt:      batch.CreatedAt,
		Questions:      previewItems,
	}, nil
}

// ConfirmImportQuestions moves staged questions into permanent questions & options tables
// connected to the tryout package, then deletes the staged import batch from the database.
func (s *TryoutService) ConfirmImportQuestions(packageID, batchID uint) (int, error) {
	var batch models.QuestionImportBatch
	if err := s.db.Preload("Items", func(db *gorm.DB) *gorm.DB {
		return db.Order("order_number ASC")
	}).Where("id = ? AND package_id = ?", batchID, packageID).First(&batch).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return 0, ErrNotFound
		}
		return 0, err
	}

	importedCount := 0
	err := s.db.Transaction(func(tx *gorm.DB) error {
		for _, item := range batch.Items {
			var optReqs []models.QuestionOptionRequest
			if err := json.Unmarshal(item.OptionsJSON, &optReqs); err != nil {
				return err
			}

			opts := make([]models.QuestionOption, 0, len(optReqs))
			for _, o := range optReqs {
				opts = append(opts, models.QuestionOption{
					OptionLabel: o.OptionLabel,
					OptionText:  o.OptionText,
					ImageURL:    o.ImageURL,
					IsCorrect:   o.IsCorrect,
					ScoreWeight: o.ScoreWeight,
				})
			}

			q := models.Question{
				PackageID:       packageID,
				SubCategory:     item.SubCategory,
				QuestionText:    item.QuestionText,
				ImageURL:        item.ImageURL,
				ExplanationText: item.ExplanationText,
				OrderNumber:     item.OrderNumber,
				Options:         opts,
			}
			if err := tx.Create(&q).Error; err != nil {
				return err
			}
			importedCount++
		}

		// Delete staged import items & batch from database after confirmation
		if err := tx.Where("batch_id = ?", batch.ID).Delete(&models.QuestionImportItem{}).Error; err != nil {
			return err
		}
		if err := tx.Delete(&models.QuestionImportBatch{}, batch.ID).Error; err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	return importedCount, nil
}

// CancelImportQuestions deletes a staged import batch from the database without saving to the package.
func (s *TryoutService) CancelImportQuestions(packageID, batchID uint) error {
	return s.db.Transaction(func(tx *gorm.DB) error {
		var batch models.QuestionImportBatch
		if err := tx.Where("id = ? AND package_id = ?", batchID, packageID).First(&batch).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if err := tx.Where("batch_id = ?", batch.ID).Delete(&models.QuestionImportItem{}).Error; err != nil {
			return err
		}
		return tx.Delete(&models.QuestionImportBatch{}, batch.ID).Error
	})
}
