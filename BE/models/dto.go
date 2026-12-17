package models

import "time"

// APIResponse is the standard JSON envelope for API responses.
type APIResponse struct {
	Success bool        `json:"success" example:"true"`
	Message string      `json:"message" example:"ok"`
	Data    interface{} `json:"data,omitempty"`
}

// PaginatedResponse wraps paginated list data.
type PaginatedResponse struct {
	Items      interface{} `json:"items"`
	Page       int         `json:"page" example:"1"`
	Limit      int         `json:"limit" example:"20"`
	TotalItems int64       `json:"total_items" example:"100"`
	TotalPages int         `json:"total_pages" example:"5"`
}

// RegisterRequest is the payload for participant registration.
type RegisterRequest struct {
	FullName    string `json:"full_name" binding:"required,min=2,max=150" example:"Budi Santoso"`
	Email       string `json:"email" binding:"required,email,max=150" example:"budi@example.com"`
	PhoneNumber string `json:"phone_number" binding:"required,min=8,max=20" example:"081234567890"`
	TargetExam  string `json:"target_exam" binding:"omitempty,max=50" example:"CPNS"`
	Password    string `json:"password" binding:"required,min=12,max=100" example:"SecretPass123!"`
}

// LoginRequest is the payload for multi-role login.
type LoginRequest struct {
	Email    string `json:"email" binding:"required,email" example:"budi@example.com"`
	Password string `json:"password" binding:"required" example:"secret123"`
}

// GoogleLoginRequest is the payload for participant Google Sign-In.
type GoogleLoginRequest struct {
	IDToken string `json:"id_token" binding:"required"`
}

// ResendVerificationRequest is used to resend an email verification link.
type ResendVerificationRequest struct {
	Email string `json:"email" binding:"required,email"`
}

// RegisterPendingResponse is returned when manual registration requires email confirmation.
type RegisterPendingResponse struct {
	Email                string `json:"email"`
	RequiresVerification bool   `json:"requires_verification"`
}

// AuthResponse returns the JWT token and authenticated user info.
type AuthResponse struct {
	AccessToken string `json:"access_token" example:"eyJhbGciOiJIUzI1NiIs..."`
	TokenType   string `json:"token_type" example:"Bearer"`
	User        User   `json:"user"`
}

// PublicHomeResponse aggregates landing page data (Privat Al Faiz style).
type PublicHomeResponse struct {
	Categories       []ExamCategory  `json:"categories"`
	FeaturedPackages []TryoutPackage `json:"featured_packages"`
	Testimonials     []Testimonial   `json:"testimonials"`
	FAQs             []FAQ           `json:"faqs"`
	LatestArticles   []Announcement  `json:"latest_articles"`
	LatestMaterials  []StudyMaterial `json:"latest_materials"`
}

// AnnouncementRequest is used by Admin to create/update articles or announcements.
type AnnouncementRequest struct {
	Title        string `json:"title" binding:"required,max=255" example:"Jadwal Pendaftaran CPNS 2026"`
	Slug         string `json:"slug" example:"jadwal-pendaftaran-cpns-2026"`
	Content      string `json:"content" binding:"required" example:"Pendaftaran resmi dibuka..."`
	ThumbnailURL string `json:"thumbnail_url" example:"https://cdn.example.com/cpns.png"`
	Tag          string `json:"tag" example:"CPNS"`
	Status       string `json:"status" binding:"omitempty,oneof=draft published" example:"published"`
}

// StudyMaterialRequest is used by Admin to create/update exam study materials.
type StudyMaterialRequest struct {
	CategoryID   *uint  `json:"category_id"`
	SubCategory  string `json:"sub_category" example:"TWK"`
	Title        string `json:"title" binding:"required,max=255" example:"Materi Pancasila & UUD 1945"`
	Slug         string `json:"slug" example:"materi-pancasila-uud-1945"`
	Summary      string `json:"summary" example:"Ringkasan materi pilar negara untuk persiapan SKD TWK."`
	Content      string `json:"content" binding:"required" example:"Paragraf pembuka...\n![bagan](https://...)\nParagraf lanjutan..."`
	ThumbnailURL string `json:"thumbnail_url"`
	Status       string `json:"status" binding:"omitempty,oneof=draft published" example:"published"`
	SortOrder    int    `json:"sort_order" example:"1"`
}

// TestimonialRequest is used by Admin to create/update testimonials.
type TestimonialRequest struct {
	StudentName      string `json:"student_name" binding:"required,max=150" example:"Andi Pratama"`
	AchievementBadge string `json:"achievement_badge" binding:"required,max=150" example:"SKOR SKD 441"`
	Content          string `json:"content" binding:"required" example:"Pembahasan soalnya sangat mudah dipahami!"`
	AvatarURL        string `json:"avatar_url" example:"https://placehold.co/120x120"`
	IsFeatured       *bool  `json:"is_featured" example:"true"`
}

// FAQRequest is used by Admin to create/update FAQs.
type FAQRequest struct {
	Category  string `json:"category" binding:"required,max=100" example:"Tryout"`
	Question  string `json:"question" binding:"required" example:"Berapa kali tryout dapat dikerjakan?"`
	Answer    string `json:"answer" binding:"required" example:"Tergantung tipe paket, paket reguler dapat dikerjakan berulang kali."`
	SortOrder int    `json:"sort_order" example:"1"`
}

// CategoryRequest is used by Admin to create/update exam categories.
type CategoryRequest struct {
	Name        string `json:"name" binding:"required,max=100" example:"SKD"`
	Slug        string `json:"slug" example:"skd"`
	Tagline     string `json:"tagline" example:"Ayo taklukkan Ujian SKD"`
	Description string `json:"description" example:"Seleksi Kompetensi Dasar CPNS & Kedinasan"`
	IconURL     string `json:"icon_url" example:""`
	SortOrder   int    `json:"sort_order" example:"1"`
}

// TryoutPackageRequest is used by Admin to create/update single or bundling tryout packages.
type TryoutPackageRequest struct {
	CategoryID         uint       `json:"category_id" binding:"required" example:"1"`
	Title              string     `json:"title" binding:"required,max=255" example:"TO SKD CPNS 2026 - Part 1"`
	Slug               string     `json:"slug" example:"to-skd-cpns-2026-part-1"`
	Description        string     `json:"description" example:"Simulasi 100 soal TWK, TIU, dan TKP"`
	PackageType        string     `json:"package_type" binding:"omitempty,oneof=single bundling" example:"single"`
	ScoringType        string     `json:"scoring_type" binding:"omitempty,oneof=standard skd_cpns irt_snbt" example:"skd_cpns"`
	TotalQuestions     int        `json:"total_questions" binding:"omitempty,min=1" example:"100"`
	DurationMinutes    int        `json:"duration_minutes" binding:"omitempty,min=1" example:"100"`
	IsRetakeAllowed    *bool      `json:"is_retake_allowed" example:"true"`
	ActiveDurationDays int        `json:"active_duration_days" example:"30"`
	StartsAt           *time.Time `json:"starts_at,omitempty"`
	EndsAt             *time.Time `json:"ends_at,omitempty"`
	IsFree             *bool      `json:"is_free" example:"true"`
	OriginalPrice      float64    `json:"original_price" example:"0"`
	DiscountPrice      *float64   `json:"discount_price,omitempty"`
	Status             string     `json:"status" binding:"omitempty,oneof=draft published archived" example:"published"`
	BundlePackageIDs   []uint     `json:"bundle_package_ids,omitempty"`
}

// QuestionOptionRequest represents an option input when creating/updating a question.
type QuestionOptionRequest struct {
	OptionLabel string `json:"option_label" binding:"required,oneof=A B C D E" example:"A"`
	OptionText  string `json:"option_text" example:"Pancasila sebagai dasar negara"`
	ImageURL    string `json:"image_url" example:""`
	IsCorrect   bool   `json:"is_correct" example:"true"`
	ScoreWeight int    `json:"score_weight" example:"5"`
}

// QuestionRequest is used by Admin to create/update a question and its options.
type QuestionRequest struct {
	SubCategory         string                  `json:"sub_category" binding:"required,max=50" example:"TWK"`
	QuestionText        string                  `json:"question_text" example:"Apa dasar negara Indonesia?"`
	ImageURL            string                  `json:"image_url" example:""`
	ImageCaption        string                  `json:"image_caption" example:"Perhatikan gambar berikut."`
	ExplanationText     string                  `json:"explanation_text" example:"Pancasila tercantum dalam Pembukaan UUD 1945."`
	ExplanationVideoURL string                  `json:"explanation_video_url" example:""`
	OrderNumber         int                     `json:"order_number" binding:"required,min=1" example:"1"`
	Options             []QuestionOptionRequest `json:"options" binding:"required,min=2,dive"`
}

// PromoCodeRequest is used by Admin to create/update promo codes.
type PromoCodeRequest struct {
	Code          string     `json:"code" binding:"required,max=50" example:"ALFAIZ2026"`
	DiscountType  string     `json:"discount_type" binding:"omitempty,oneof=percentage fixed" example:"percentage"`
	DiscountValue float64    `json:"discount_value" binding:"required,min=0" example:"20"`
	MaxUsage      int        `json:"max_usage" example:"100"`
	ValidUntil    *time.Time `json:"valid_until,omitempty"`
	IsActive      *bool      `json:"is_active" example:"true"`
}

// EnrollRequest is an optional payload when enrolling in a package (supports promo_code in Phase 2).
type EnrollRequest struct {
	PromoCode string `json:"promo_code" example:"ALFAIZ2026"`
}

// UpdateEnrollmentStatusRequest is used by Admin to activate, expire, or revoke an enrollment.
type UpdateEnrollmentStatusRequest struct {
	Status string `json:"status" binding:"required,oneof=active expired revoked" example:"revoked"`
}

// UpdateUserStatusRequest is used by Admin to activate or deactivate a user account.
type UpdateUserStatusRequest struct {
	IsActive *bool `json:"is_active" binding:"required" example:"false"`
}

// PaymentWebhookRequest is the Phase 2 payment gateway callback payload.
type PaymentWebhookRequest struct {
	TransactionID     string  `json:"transaction_id" binding:"required"`
	PaymentGatewayRef string  `json:"payment_gateway_ref" binding:"required"`
	Status            string  `json:"status" binding:"required,oneof=paid failed expired"`
	Amount            float64 `json:"amount"`
}

// LeaderboardEntryDTO represents a participant's rank on a tryout package leaderboard.
type LeaderboardEntryDTO struct {
	Rank          int                    `json:"rank"`
	UserID        uint                   `json:"user_id"`
	FullName      string                 `json:"full_name"`
	TargetExam    string                 `json:"target_exam"`
	TotalScore    float64                `json:"total_score"`
	SubtestScores map[string]interface{} `json:"subtest_scores"`
	FinishedAt    *time.Time             `json:"finished_at"`
}

// SaveAnswerRequest is sent by the participant during an active exam session.
type SaveAnswerRequest struct {
	QuestionID       uint  `json:"question_id" binding:"required" example:"10"`
	SelectedOptionID *uint `json:"selected_option_id" example:"42"`
	IsFlagged        bool  `json:"is_flagged" example:"false"`
}

// RedisExamSession represents exam session metadata stored in Redis.
type RedisExamSession struct {
	AttemptID uint   `json:"attempt_id"`
	UserID    uint   `json:"user_id"`
	PackageID uint   `json:"package_id"`
	StartedAt int64  `json:"started_at"`
	ExpiresAt int64  `json:"expires_at"`
	Status    string `json:"status"`
}

// RedisAnswerValue represents a single question's answer state stored in Redis Hash.
type RedisAnswerValue struct {
	SelectedOptionID *uint `json:"selected_option_id"`
	IsFlagged        bool  `json:"is_flagged"`
	AnsweredAt       int64 `json:"answered_at"`
}

// ExamOptionPublicDTO masks sensitive grading fields (IsCorrect, ScoreWeight) during active exams.
type ExamOptionPublicDTO struct {
	ID          uint   `json:"id"`
	OptionLabel string `json:"option_label"`
	OptionText  string `json:"option_text"`
	ImageURL    string `json:"image_url"`
}

// ExamQuestionPublicDTO masks ExplanationText & ExplanationVideoURL during active exams.
type ExamQuestionPublicDTO struct {
	ID           uint                  `json:"id"`
	SubCategory  string                `json:"sub_category"`
	QuestionText string                `json:"question_text"`
	ImageURL     string                `json:"image_url"`
	ImageCaption string                `json:"image_caption"`
	OrderNumber  int                   `json:"order_number"`
	Options      []ExamOptionPublicDTO `json:"options"`
}

// ExamSyncResponse returns masked questions, saved Redis answers, and remaining server seconds.
type ExamSyncResponse struct {
	AttemptID        uint                        `json:"attempt_id"`
	PackageID        uint                        `json:"package_id"`
	Status           string                      `json:"status"`
	StartedAt        time.Time                   `json:"started_at"`
	ExpiresAt        time.Time                   `json:"expires_at"`
	RemainingSeconds int64                       `json:"remaining_seconds"`
	Questions        []ExamQuestionPublicDTO     `json:"questions"`
	SavedAnswers     map[string]RedisAnswerValue `json:"saved_answers"`
}

// ExamResultQuestionDTO includes full question details, options, user selection, and explanation after completion.
type ExamResultQuestionDTO struct {
	Question         Question `json:"question"`
	SelectedOptionID *uint    `json:"selected_option_id"`
	IsFlagged        bool     `json:"is_flagged"`
	EarnedScore      int      `json:"earned_score"`
}

// SubtestResultDTO summarizes points, question counts, and optional passing grade for a single sub-category.
type SubtestResultDTO struct {
	SubCategory    string `json:"sub_category"`
	Score          int    `json:"score"`
	MaxScore       int    `json:"max_score"`
	CorrectCount   int    `json:"correct_count"`
	AnsweredCount  int    `json:"answered_count"`
	TotalQuestions int    `json:"total_questions"`
	PassingGrade   *int   `json:"passing_grade,omitempty"`
	IsPassed       *bool  `json:"is_passed,omitempty"`
}

// ExamAttemptSummaryDTO summarizes a completed exam attempt for history display.
type ExamAttemptSummaryDTO struct {
	AttemptID     uint                   `json:"attempt_id"`
	StartedAt     time.Time              `json:"started_at"`
	FinishedAt    *time.Time             `json:"finished_at"`
	TotalScore    float64                `json:"total_score"`
	SubtestScores map[string]interface{} `json:"subtest_scores,omitempty"`
}

// ExamResultResponse returns the final score breakdown, passing grade status, and question discussions.
type ExamResultResponse struct {
	AttemptID       uint                    `json:"attempt_id"`
	PackageID       uint                    `json:"package_id"`
	ParticipantName string                  `json:"participant_name,omitempty"`
	ScoringType     string                  `json:"scoring_type"`
	Status          string                  `json:"status"`
	StartedAt       time.Time               `json:"started_at"`
	FinishedAt      *time.Time              `json:"finished_at"`
	TotalScore      float64                 `json:"total_score"`
	MaxTotalScore   int                     `json:"max_total_score"`
	SubtestScores   map[string]interface{}  `json:"subtest_scores"`
	SubtestDetails  []SubtestResultDTO      `json:"subtest_details"`
	AttemptHistory  []ExamAttemptSummaryDTO `json:"attempt_history"`
	Questions       []ExamResultQuestionDTO `json:"questions"`
}

// QuestionImportPreviewItemDTO represents a parsed question in an import batch awaiting confirmation.
type QuestionImportPreviewItemDTO struct {
	ID              uint                    `json:"id"`
	OrderNumber     int                     `json:"order_number"`
	SubCategory     string                  `json:"sub_category"`
	QuestionText    string                  `json:"question_text"`
	ImageURL        string                  `json:"image_url"`
	ExplanationText string                  `json:"explanation_text"`
	Options         []QuestionOptionRequest `json:"options"`
}

// QuestionImportBatchDTO represents the staged import batch returned to Admin for confirmation.
type QuestionImportBatchDTO struct {
	BatchID        uint                           `json:"batch_id"`
	PackageID      uint                           `json:"package_id"`
	FileName       string                         `json:"file_name"`
	TotalQuestions int                            `json:"total_questions"`
	CreatedAt      time.Time                      `json:"created_at"`
	Questions      []QuestionImportPreviewItemDTO `json:"questions"`
}
