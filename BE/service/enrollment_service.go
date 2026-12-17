package service

import (
	"errors"
	"fmt"
	"math"
	"strings"
	"time"

	"apppns-be/models"
	"gorm.io/gorm"
)

// EnrollmentService manages package registrations, free-claim transactions, promo readiness, and webhooks.
type EnrollmentService struct {
	db *gorm.DB
}

// NewEnrollmentService creates a new EnrollmentService.
func NewEnrollmentService(db *gorm.DB) *EnrollmentService {
	return &EnrollmentService{db: db}
}

// EnrollFreePackage registers a participant for a published free tryout package using a GORM transaction.
func (s *EnrollmentService) EnrollFreePackage(userID, packageID uint, promoCode string) (*models.Enrollment, error) {
	var pkg models.TryoutPackage
	if err := s.db.Where("id = ? AND status = ?", packageID, models.PackagePublished).First(&pkg).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	if !pkg.IsFree {
		return nil, fmt.Errorf("%w: paid packages require payment gateway checkout in phase 2", ErrBadRequest)
	}

	var existing int64
	if err := s.db.Model(&models.Enrollment{}).
		Where("user_id = ? AND package_id = ?", userID, packageID).
		Count(&existing).Error; err != nil {
		return nil, err
	}
	if existing > 0 {
		return nil, fmt.Errorf("%w: already enrolled in this tryout package", ErrConflict)
	}

	now := time.Now().UTC()
	var promoID *uint
	if code := strings.ToUpper(strings.TrimSpace(promoCode)); code != "" {
		var promo models.PromoCode
		if err := s.db.Where("code = ? AND is_active = ?", code, true).First(&promo).Error; err == nil {
			promoID = &promo.ID
		}
	}

	var expiredAt *time.Time
	if pkg.ActiveDurationDays > 0 {
		exp := now.Add(time.Duration(pkg.ActiveDurationDays) * 24 * time.Hour)
		expiredAt = &exp
	}

	var enrollment models.Enrollment
	err := s.db.Transaction(func(tx *gorm.DB) error {
		txn := models.Transaction{
			UserID:        userID,
			PackageID:     packageID,
			PromoCodeID:   promoID,
			Amount:        0,
			Status:        models.TransactionPaid,
			PaymentMethod: "free_claim",
			PaidAt:        &now,
		}
		if err := tx.Create(&txn).Error; err != nil {
			return err
		}

		enrollment = models.Enrollment{
			UserID:        userID,
			PackageID:     packageID,
			TransactionID: txn.ID,
			Status:        models.EnrollmentActive,
			EnrolledAt:    now,
			ExpiredAt:     expiredAt,
		}
		if err := tx.Create(&enrollment).Error; err != nil {
			return err
		}
		enrollment.Transaction = &txn
		enrollment.Package = &pkg
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &enrollment, nil
}

// HandlePaymentWebhook processes Phase 2 payment gateway callbacks and activates enrollments upon payment.
func (s *EnrollmentService) HandlePaymentWebhook(req models.PaymentWebhookRequest) (*models.Transaction, error) {
	var txn models.Transaction
	if err := s.db.Where("id = ?", req.TransactionID).First(&txn).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	now := time.Now().UTC()
	err := s.db.Transaction(func(tx *gorm.DB) error {
		txn.Status = req.Status
		txn.PaymentGatewayRef = &req.PaymentGatewayRef
		if req.Status == models.TransactionPaid {
			txn.PaidAt = &now
		}
		if err := tx.Save(&txn).Error; err != nil {
			return err
		}

		if req.Status == models.TransactionPaid {
			var count int64
			if err := tx.Model(&models.Enrollment{}).Where("transaction_id = ?", txn.ID).Count(&count).Error; err != nil {
				return err
			}
			if count == 0 {
				enrollment := models.Enrollment{
					UserID:        txn.UserID,
					PackageID:     txn.PackageID,
					TransactionID: txn.ID,
					Status:        models.EnrollmentActive,
					EnrolledAt:    now,
				}
				if err := tx.Create(&enrollment).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &txn, nil
}

// ListMyTryouts returns all enrollments belonging to a participant.
func (s *EnrollmentService) ListMyTryouts(userID uint) ([]models.Enrollment, error) {
	var items []models.Enrollment
	err := s.db.Preload("Package.Category").
		Preload("ExamAttempts", func(db *gorm.DB) *gorm.DB {
			return db.Order("id DESC")
		}).
		Where("user_id = ?", userID).
		Order("enrolled_at DESC").
		Find(&items).Error
	return items, err
}

// ListAllEnrollments returns paginated enrollments with User and TryoutPackage preloaded for Admin.
func (s *EnrollmentService) ListAllEnrollments(page, limit int, packageID uint, status string) (*models.PaginatedResponse, error) {
	if page <= 0 {
		page = 1
	}
	if limit <= 0 || limit > 100 {
		limit = 20
	}

	q := s.db.Model(&models.Enrollment{})
	if packageID > 0 {
		q = q.Where("package_id = ?", packageID)
	}
	if status != "" {
		q = q.Where("status = ?", status)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, err
	}

	var items []models.Enrollment
	offset := (page - 1) * limit
	if err := q.Preload("User").
		Preload("Package.Category").
		Preload("Transaction").
		Preload("ExamAttempts", func(db *gorm.DB) *gorm.DB {
			return db.Order("id DESC")
		}).
		Order("enrolled_at DESC").
		Limit(limit).Offset(offset).
		Find(&items).Error; err != nil {
		return nil, err
	}

	totalPages := int(math.Ceil(float64(total) / float64(limit)))
	return &models.PaginatedResponse{
		Items:      items,
		Page:       page,
		Limit:      limit,
		TotalItems: total,
		TotalPages: totalPages,
	}, nil
}

// UpdateEnrollmentStatus allows an Admin to activate, expire, or revoke a participant's enrollment.
func (s *EnrollmentService) UpdateEnrollmentStatus(enrollmentID uint, status string) (*models.Enrollment, error) {
	var enrollment models.Enrollment
	if err := s.db.First(&enrollment, enrollmentID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	enrollment.Status = status
	if err := s.db.Save(&enrollment).Error; err != nil {
		return nil, err
	}
	return &enrollment, nil
}
