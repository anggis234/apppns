package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/datatypes"
)

const (
	RoleAdmin       = "admin"
	RoleParticipant = "participant"

	AnnouncementDraft     = "draft"
	AnnouncementPublished = "published"

	MaterialDraft     = "draft"
	MaterialPublished = "published"

	PackageDraft     = "draft"
	PackagePublished = "published"
	PackageArchived  = "archived"

	PackageTypeSingle   = "single"
	PackageTypeBundling = "bundling"

	ScoringStandard = "standard"
	ScoringSKDCPNS  = "skd_cpns"
	ScoringIRTSNBT  = "irt_snbt"

	DiscountPercentage = "percentage"
	DiscountFixed      = "fixed"

	TransactionPending = "pending"
	TransactionPaid    = "paid"
	TransactionFailed  = "failed"
	TransactionExpired = "expired"

	EnrollmentActive  = "active"
	EnrollmentExpired = "expired"
	EnrollmentRevoked = "revoked"

	AttemptInProgress = "in_progress"
	AttemptPaused     = "paused"
	AttemptCompleted  = "completed"
)

// User represents a participant or admin account.
type User struct {
	ID            uint           `gorm:"primaryKey" json:"id"`
	FullName      string         `gorm:"type:varchar(150);not null" json:"full_name"`
	Email         string         `gorm:"type:varchar(150);uniqueIndex;not null" json:"email"`
	PasswordHash  string         `gorm:"type:varchar(255);not null" json:"-"`
	PhoneNumber   string         `gorm:"type:varchar(20);index" json:"phone_number"`
	TargetExam    string         `gorm:"type:varchar(50);index" json:"target_exam"`
	Role                  string         `gorm:"type:varchar(20);default:'participant'" json:"role"`
	IsActive              bool           `gorm:"default:true" json:"is_active"`
	EmailVerified         bool           `gorm:"default:false" json:"email_verified"`
	VerificationToken     string         `gorm:"type:varchar(128);index" json:"-"`
	VerificationExpiresAt *time.Time     `json:"-"`
	CreatedAt             time.Time      `json:"created_at"`
	UpdatedAt     time.Time      `json:"updated_at"`
	Announcements []Announcement `gorm:"foreignKey:CreatedBy" json:"-"`
	Transactions  []Transaction  `gorm:"foreignKey:UserID" json:"-"`
	Enrollments   []Enrollment   `gorm:"foreignKey:UserID" json:"-"`
}

// ExamCategory groups tryout programs (SNBT, Ujian Mandiri, SKD, PPPK, BUMN).
type ExamCategory struct {
	ID             uint            `gorm:"primaryKey" json:"id"`
	Name           string          `gorm:"type:varchar(100);uniqueIndex;not null" json:"name"`
	Slug           string          `gorm:"type:varchar(120);uniqueIndex;not null" json:"slug"`
	Tagline        string          `gorm:"type:varchar(255)" json:"tagline"`
	Description    string          `gorm:"type:text" json:"description"`
	IconURL        string          `gorm:"type:varchar(255)" json:"icon_url"`
	SortOrder      int             `gorm:"default:0" json:"sort_order"`
	TryoutPackages []TryoutPackage `gorm:"foreignKey:CategoryID" json:"tryout_packages,omitempty"`
}

// TryoutPackage defines a single or bundling tryout package.
type TryoutPackage struct {
	ID                 uint            `gorm:"primaryKey" json:"id"`
	CategoryID         uint            `gorm:"not null;index" json:"category_id"`
	Category           *ExamCategory   `gorm:"foreignKey:CategoryID" json:"category,omitempty"`
	Title              string          `gorm:"type:varchar(255);not null" json:"title"`
	Slug               string          `gorm:"type:varchar(255);uniqueIndex;not null" json:"slug"`
	Description        string          `gorm:"type:text" json:"description"`
	PackageType        string          `gorm:"type:varchar(20);default:'single'" json:"package_type"`
	ScoringType        string          `gorm:"type:varchar(30);default:'standard'" json:"scoring_type"`
	TotalQuestions     int             `gorm:"default:100" json:"total_questions"`
	DurationMinutes    int             `gorm:"default:100" json:"duration_minutes"`
	IsRetakeAllowed    bool            `gorm:"default:true" json:"is_retake_allowed"`
	ActiveDurationDays int             `gorm:"default:0" json:"active_duration_days"`
	StartsAt           *time.Time      `json:"starts_at,omitempty"`
	EndsAt             *time.Time      `json:"ends_at,omitempty"`
	IsFree             bool            `gorm:"default:true" json:"is_free"`
	OriginalPrice      float64         `gorm:"type:decimal(12,2);default:0.00" json:"original_price"`
	DiscountPrice      *float64        `gorm:"type:decimal(12,2)" json:"discount_price,omitempty"`
	Status             string          `gorm:"type:varchar(20);default:'draft'" json:"status"`
	CreatedAt          time.Time       `json:"created_at"`
	Questions          []Question      `gorm:"foreignKey:PackageID" json:"questions,omitempty"`
	BundleItems        []PackageBundle `gorm:"foreignKey:BundlePackageID" json:"bundle_items,omitempty"`
	Transactions       []Transaction   `gorm:"foreignKey:PackageID" json:"-"`
	Enrollments        []Enrollment    `gorm:"foreignKey:PackageID" json:"-"`
}

// PackageBundle links a bundling TryoutPackage to its child TryoutPackages.
type PackageBundle struct {
	ID              uint           `gorm:"primaryKey" json:"id"`
	BundlePackageID uint           `gorm:"not null;index" json:"bundle_package_id"`
	ChildPackageID  uint           `gorm:"not null;index" json:"child_package_id"`
	ChildPackage    *TryoutPackage `gorm:"foreignKey:ChildPackageID" json:"child_package,omitempty"`
}

// Question represents a multiple-choice question in a tryout package.
type Question struct {
	ID                  uint             `gorm:"primaryKey" json:"id"`
	PackageID           uint             `gorm:"not null;index" json:"package_id"`
	Package             *TryoutPackage   `gorm:"foreignKey:PackageID" json:"-"`
	SubCategory         string           `gorm:"type:varchar(50);index" json:"sub_category"`
	QuestionText        string           `gorm:"type:text;not null" json:"question_text"`
	ImageURL            string           `gorm:"type:varchar(255)" json:"image_url"`
	ImageCaption        string           `gorm:"type:text" json:"image_caption"`
	ExplanationText     string           `gorm:"type:text" json:"explanation_text"`
	ExplanationVideoURL string           `gorm:"type:varchar(255)" json:"explanation_video_url"`
	OrderNumber         int              `gorm:"not null;index" json:"order_number"`
	Options             []QuestionOption `gorm:"constraint:OnDelete:CASCADE;foreignKey:QuestionID" json:"options,omitempty"`
}

// QuestionOption represents an answer choice (A-E) with optional TKP score weight.
type QuestionOption struct {
	ID          uint   `gorm:"primaryKey" json:"id"`
	QuestionID  uint   `gorm:"not null;index" json:"question_id"`
	OptionLabel string `gorm:"type:varchar(5);not null" json:"option_label"`
	OptionText  string `gorm:"type:text;not null" json:"option_text"`
	ImageURL    string `gorm:"type:varchar(255)" json:"image_url"`
	IsCorrect   bool   `gorm:"default:false" json:"is_correct"`
	ScoreWeight int    `gorm:"default:0" json:"score_weight"`
}

// PromoCode stores discount coupons for monetization readiness.
type PromoCode struct {
	ID            uint       `gorm:"primaryKey" json:"id"`
	Code          string     `gorm:"type:varchar(50);uniqueIndex;not null" json:"code"`
	DiscountType  string     `gorm:"type:varchar(20);default:'percentage'" json:"discount_type"`
	DiscountValue float64    `gorm:"type:decimal(12,2);default:0.00" json:"discount_value"`
	MaxUsage      int        `gorm:"default:0" json:"max_usage"`
	UsedCount     int        `gorm:"default:0" json:"used_count"`
	ValidUntil    *time.Time `json:"valid_until,omitempty"`
	IsActive      bool       `gorm:"default:true" json:"is_active"`
}

// Transaction stores payment or free-claim records.
type Transaction struct {
	ID                uuid.UUID      `gorm:"type:uuid;default:gen_random_uuid();primaryKey" json:"id"`
	UserID            uint           `gorm:"not null;index" json:"user_id"`
	User              *User          `gorm:"foreignKey:UserID" json:"user,omitempty"`
	PackageID         uint           `gorm:"not null;index" json:"package_id"`
	Package           *TryoutPackage `gorm:"foreignKey:PackageID" json:"package,omitempty"`
	PromoCodeID       *uint          `gorm:"index" json:"promo_code_id,omitempty"`
	PromoCode         *PromoCode     `gorm:"foreignKey:PromoCodeID" json:"promo_code,omitempty"`
	Amount            float64        `gorm:"type:decimal(12,2);default:0.00" json:"amount"`
	Status            string         `gorm:"type:varchar(20);default:'paid'" json:"status"`
	PaymentMethod     string         `gorm:"type:varchar(50)" json:"payment_method"`
	PaymentGatewayRef *string        `gorm:"type:varchar(150)" json:"payment_gateway_ref,omitempty"`
	PaidAt            *time.Time     `json:"paid_at,omitempty"`
	Enrollment        *Enrollment    `gorm:"foreignKey:TransactionID" json:"-"`
}

// Enrollment links a user to a tryout package they have registered for.
type Enrollment struct {
	ID            uint           `gorm:"primaryKey" json:"id"`
	UserID        uint           `gorm:"not null;uniqueIndex:idx_user_pkg" json:"user_id"`
	User          *User          `gorm:"foreignKey:UserID" json:"user,omitempty"`
	PackageID     uint           `gorm:"not null;uniqueIndex:idx_user_pkg" json:"package_id"`
	Package       *TryoutPackage `gorm:"foreignKey:PackageID" json:"package,omitempty"`
	TransactionID uuid.UUID      `gorm:"type:uuid;not null" json:"transaction_id"`
	Transaction   *Transaction   `gorm:"foreignKey:TransactionID" json:"transaction,omitempty"`
	Status        string         `gorm:"type:varchar(20);default:'active'" json:"status"`
	EnrolledAt    time.Time      `json:"enrolled_at"`
	ExpiredAt     *time.Time     `json:"expired_at,omitempty"`
	ExamAttempts  []ExamAttempt  `gorm:"foreignKey:EnrollmentID" json:"exam_attempts,omitempty"`
}

// ExamAttempt tracks a participant's timed attempt at a tryout package.
type ExamAttempt struct {
	ID            uint           `gorm:"primaryKey" json:"id"`
	EnrollmentID  uint           `gorm:"not null;index" json:"enrollment_id"`
	Enrollment    *Enrollment    `gorm:"foreignKey:EnrollmentID" json:"enrollment,omitempty"`
	StartedAt        time.Time      `gorm:"not null" json:"started_at"`
	ExpiresAt        time.Time      `gorm:"not null;index" json:"expires_at"`
	PausedAt         *time.Time     `json:"paused_at,omitempty"`
	RemainingSeconds int64          `gorm:"default:0" json:"remaining_seconds"`
	FinishedAt       *time.Time     `json:"finished_at,omitempty"`
	TotalScore    float64        `gorm:"type:decimal(10,2);default:0" json:"total_score"`
	SubtestScores datatypes.JSON `gorm:"type:jsonb" json:"subtest_scores" swaggertype:"object"`
	Status        string         `gorm:"type:varchar(20);default:'in_progress';index" json:"status"`
	UserAnswers   []UserAnswer   `gorm:"constraint:OnDelete:CASCADE;foreignKey:AttemptID" json:"user_answers,omitempty"`
}

// UserAnswer persists final answers migrated from Redis after exam submission.
type UserAnswer struct {
	ID               uint            `gorm:"primaryKey" json:"id"`
	AttemptID        uint            `gorm:"not null;index" json:"attempt_id"`
	QuestionID       uint            `gorm:"not null;index" json:"question_id"`
	Question         *Question       `gorm:"foreignKey:QuestionID" json:"question,omitempty"`
	SelectedOptionID *uint           `gorm:"index" json:"selected_option_id"`
	SelectedOption   *QuestionOption `gorm:"foreignKey:SelectedOptionID" json:"selected_option,omitempty"`
	IsFlagged        bool            `gorm:"default:false" json:"is_flagged"`
}

// Announcement represents articles or official government exam announcements.
type Announcement struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	Title        string    `gorm:"type:varchar(255);not null" json:"title"`
	Slug         string    `gorm:"type:varchar(255);uniqueIndex;not null" json:"slug"`
	Content      string    `gorm:"type:text;not null" json:"content"`
	ThumbnailURL string    `gorm:"type:varchar(500)" json:"thumbnail_url"`
	Tag          string    `gorm:"type:varchar(50)" json:"tag"`
	Status       string    `gorm:"type:varchar(20);default:'draft'" json:"status"`
	CreatedBy    uint      `gorm:"not null" json:"created_by"`
	Author       *User     `gorm:"foreignKey:CreatedBy" json:"author,omitempty"`
	CreatedAt    time.Time `json:"created_at"`
}

// StudyMaterial represents learning material prepared by admin for exam preparation.
type StudyMaterial struct {
	ID           uint          `gorm:"primaryKey" json:"id"`
	CategoryID   *uint         `gorm:"index" json:"category_id,omitempty"`
	Category     *ExamCategory `gorm:"foreignKey:CategoryID" json:"category,omitempty"`
	SubCategory  string        `gorm:"type:varchar(50);index" json:"sub_category"`
	Title        string        `gorm:"type:varchar(255);not null" json:"title"`
	Slug         string        `gorm:"type:varchar(255);uniqueIndex;not null" json:"slug"`
	Summary      string        `gorm:"type:text" json:"summary"`
	Content      string        `gorm:"type:text;not null" json:"content"`
	ThumbnailURL string        `gorm:"type:varchar(500)" json:"thumbnail_url"`
	Status       string        `gorm:"type:varchar(20);default:'draft';index" json:"status"`
	SortOrder    int           `gorm:"default:0" json:"sort_order"`
	CreatedBy    uint          `gorm:"not null" json:"created_by"`
	Author       *User         `gorm:"foreignKey:CreatedBy" json:"author,omitempty"`
	CreatedAt    time.Time     `json:"created_at"`
	UpdatedAt    time.Time     `json:"updated_at"`
}

// Testimonial stores alumni/student success stories displayed on the landing page.
type Testimonial struct {
	ID               uint      `gorm:"primaryKey" json:"id"`
	StudentName      string    `gorm:"type:varchar(150);not null" json:"student_name"`
	AchievementBadge string    `gorm:"type:varchar(150);not null" json:"achievement_badge"`
	Content          string    `gorm:"type:text;not null" json:"content"`
	AvatarURL        string    `gorm:"type:varchar(255)" json:"avatar_url"`
	IsFeatured       bool      `gorm:"default:true" json:"is_featured"`
	CreatedAt        time.Time `json:"created_at"`
}

// FAQ stores frequently asked questions grouped by category.
type FAQ struct {
	ID        uint   `gorm:"primaryKey" json:"id"`
	Category  string `gorm:"type:varchar(100);not null" json:"category"`
	Question  string `gorm:"type:text;not null" json:"question"`
	Answer    string `gorm:"type:text;not null" json:"answer"`
	SortOrder int    `gorm:"default:0" json:"sort_order"`
}

// QuestionImportBatch stores a temporary staged Excel import batch awaiting admin confirmation.
type QuestionImportBatch struct {
	ID             uint                 `gorm:"primaryKey" json:"id"`
	PackageID      uint                 `gorm:"not null;index" json:"package_id"`
	FileName       string               `gorm:"type:varchar(255);not null" json:"file_name"`
	TotalQuestions int                  `gorm:"default:0" json:"total_questions"`
	CreatedAt      time.Time            `json:"created_at"`
	Items          []QuestionImportItem `gorm:"constraint:OnDelete:CASCADE;foreignKey:BatchID" json:"items,omitempty"`
}

// QuestionImportItem stores a single staged question parsed from an Excel template before confirmation.
type QuestionImportItem struct {
	ID              uint           `gorm:"primaryKey" json:"id"`
	BatchID         uint           `gorm:"not null;index" json:"batch_id"`
	OrderNumber     int            `gorm:"not null" json:"order_number"`
	SubCategory     string         `gorm:"type:varchar(50);not null" json:"sub_category"`
	QuestionText    string         `gorm:"type:text;not null" json:"question_text"`
	ImageURL        string         `gorm:"type:varchar(255)" json:"image_url"`
	ExplanationText string         `gorm:"type:text" json:"explanation_text"`
	OptionsJSON     datatypes.JSON `gorm:"type:jsonb" json:"options_json"`
}
