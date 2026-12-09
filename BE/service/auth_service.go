package service

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"apppns-be/models"
	"apppns-be/utils"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// AuthService handles user registration, login, and profile retrieval.
type AuthService struct {
	db             *gorm.DB
	jwtSecret      string
	jwtExpiryHours int
	googleClientID string
	mailer         utils.MailerConfig
}

// NewAuthService creates a new AuthService instance.
func NewAuthService(db *gorm.DB, jwtSecret string, jwtExpiryHours int, googleClientID string, mailer utils.MailerConfig) *AuthService {
	return &AuthService{
		db:             db,
		jwtSecret:      jwtSecret,
		jwtExpiryHours: jwtExpiryHours,
		googleClientID: strings.TrimSpace(googleClientID),
		mailer:         mailer,
	}
}

func generateVerificationToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// Register creates a new unverified participant account and sends an email confirmation link.
func (s *AuthService) Register(req models.RegisterRequest) (*models.RegisterPendingResponse, error) {
	email := strings.ToLower(strings.TrimSpace(req.Email))

	var existing int64
	if err := s.db.Model(&models.User{}).Where("email = ?", email).Count(&existing).Error; err != nil {
		return nil, err
	}
	if existing > 0 {
		return nil, fmt.Errorf("%w: email already registered", ErrConflict)
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}

	verifyToken, err := generateVerificationToken()
	if err != nil {
		return nil, err
	}
	expiresAt := time.Now().UTC().Add(24 * time.Hour)

	user := models.User{
		FullName:              strings.TrimSpace(req.FullName),
		Email:                 email,
		PasswordHash:          string(hash),
		PhoneNumber:           strings.TrimSpace(req.PhoneNumber),
		TargetExam:            strings.TrimSpace(req.TargetExam),
		Role:                  models.RoleParticipant,
		IsActive:              true,
		EmailVerified:         false,
		VerificationToken:     verifyToken,
		VerificationExpiresAt: &expiresAt,
	}
	if err := s.db.Create(&user).Error; err != nil {
		return nil, err
	}

	if err := utils.SendVerificationEmail(s.mailer, user.Email, user.FullName, verifyToken); err != nil {
		return nil, err
	}

	return &models.RegisterPendingResponse{
		Email:                user.Email,
		RequiresVerification: true,
	}, nil
}

// Login authenticates a participant or admin and returns a JWT token.
func (s *AuthService) Login(req models.LoginRequest) (*models.AuthResponse, error) {
	email := strings.ToLower(strings.TrimSpace(req.Email))

	var user models.User
	if err := s.db.Where("email = ?", email).First(&user).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrUnauthorized
		}
		return nil, err
	}

	if !user.IsActive {
		return nil, fmt.Errorf("%w: account is deactivated", ErrForbidden)
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)); err != nil {
		return nil, ErrUnauthorized
	}

	if !user.EmailVerified {
		return nil, fmt.Errorf("%w: email belum diverifikasi, silakan cek kotak masuk atau kirim ulang link konfirmasi", ErrForbidden)
	}

	token, err := utils.GenerateToken(user.ID, user.Role, s.jwtSecret, s.jwtExpiryHours)
	if err != nil {
		return nil, err
	}

	return &models.AuthResponse{
		AccessToken: token,
		TokenType:   "Bearer",
		User:        user,
	}, nil
}

// GetMe returns the authenticated user's profile.
func (s *AuthService) GetMe(userID uint) (*models.User, error) {
	var user models.User
	if err := s.db.First(&user, userID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &user, nil
}

// VerifyEmail confirms a participant's email address using the verification token.
func (s *AuthService) VerifyEmail(token string) error {
	trimmed := strings.TrimSpace(token)
	if trimmed == "" {
		return fmt.Errorf("%w: token verifikasi tidak valid", ErrBadRequest)
	}

	var user models.User
	if err := s.db.Where("verification_token = ?", trimmed).First(&user).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("%w: token verifikasi tidak ditemukan atau sudah digunakan", ErrBadRequest)
		}
		return err
	}

	if user.VerificationExpiresAt != nil && time.Now().UTC().After(*user.VerificationExpiresAt) {
		return fmt.Errorf("%w: token verifikasi sudah kedaluwarsa, silakan kirim ulang", ErrBadRequest)
	}

	user.EmailVerified = true
	user.VerificationToken = ""
	user.VerificationExpiresAt = nil
	return s.db.Save(&user).Error
}

// ResendVerification generates a new token and resends the verification email if the account is unverified.
func (s *AuthService) ResendVerification(email string) error {
	normalized := strings.ToLower(strings.TrimSpace(email))
	var user models.User
	if err := s.db.Where("email = ?", normalized).First(&user).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		return err
	}

	if user.EmailVerified {
		return nil
	}

	verifyToken, err := generateVerificationToken()
	if err != nil {
		return err
	}
	expiresAt := time.Now().UTC().Add(24 * time.Hour)
	user.VerificationToken = verifyToken
	user.VerificationExpiresAt = &expiresAt

	if err := s.db.Save(&user).Error; err != nil {
		return err
	}

	return utils.SendVerificationEmail(s.mailer, user.Email, user.FullName, verifyToken)
}

type googleTokenInfo struct {
	Aud           string `json:"aud"`
	Email         string `json:"email"`
	EmailVerified string `json:"email_verified"`
	Name          string `json:"name"`
	Sub           string `json:"sub"`
}

// GoogleLogin authenticates or auto-registers a participant using a Google ID token.
func (s *AuthService) GoogleLogin(idToken string) (*models.AuthResponse, error) {
	if s.googleClientID == "" {
		return nil, fmt.Errorf("%w: Google login belum dikonfigurasi", ErrBadRequest)
	}

	endpoint := "https://oauth2.googleapis.com/tokeninfo?id_token=" + url.QueryEscape(strings.TrimSpace(idToken))
	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Get(endpoint)
	if err != nil {
		return nil, fmt.Errorf("gagal memverifikasi token Google: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, ErrUnauthorized
	}

	var info googleTokenInfo
	if err := json.NewDecoder(resp.Body).Decode(&info); err != nil {
		return nil, ErrUnauthorized
	}

	if info.Aud != s.googleClientID || info.EmailVerified != "true" || strings.TrimSpace(info.Email) == "" {
		return nil, ErrUnauthorized
	}

	email := strings.ToLower(strings.TrimSpace(info.Email))
	var user models.User
	err = s.db.Where("email = ?", email).First(&user).Error
	if err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, err
		}

		// Auto-register new participant from Google profile
		randomBytes := make([]byte, 24)
		_, _ = rand.Read(randomBytes)
		hash, hashErr := bcrypt.GenerateFromPassword([]byte(hex.EncodeToString(randomBytes)), bcrypt.DefaultCost)
		if hashErr != nil {
			return nil, hashErr
		}

		fullName := strings.TrimSpace(info.Name)
		if fullName == "" {
			fullName = strings.Split(email, "@")[0]
		}

		user = models.User{
			FullName:      fullName,
			Email:         email,
			PasswordHash:  string(hash),
			Role:          models.RoleParticipant,
			IsActive:      true,
			EmailVerified: true,
		}
		if createErr := s.db.Create(&user).Error; createErr != nil {
			return nil, createErr
		}
	} else {
		if user.Role != models.RoleParticipant {
			return nil, fmt.Errorf("%w: login Google hanya tersedia untuk peserta", ErrForbidden)
		}
		if !user.IsActive {
			return nil, fmt.Errorf("%w: account is deactivated", ErrForbidden)
		}
	}

	token, err := utils.GenerateToken(user.ID, user.Role, s.jwtSecret, s.jwtExpiryHours)
	if err != nil {
		return nil, err
	}

	return &models.AuthResponse{
		AccessToken: token,
		TokenType:   "Bearer",
		User:        user,
	}, nil
}

// ListUsers returns paginated registered users with optional role, status, and search filters.
func (s *AuthService) ListUsers(page, limit int, role, status, search string) (*models.PaginatedResponse, error) {
	page, limit = utils.NormalizePagination(page, limit, 20)

	query := s.db.Model(&models.User{})
	if r := strings.TrimSpace(role); r != "" {
		query = query.Where("role = ?", r)
	}
	switch strings.TrimSpace(status) {
	case "active":
		query = query.Where("is_active = ?", true)
	case "inactive":
		query = query.Where("is_active = ?", false)
	}
	if q := strings.TrimSpace(search); q != "" {
		like := "%" + q + "%"
		query = query.Where("full_name ILIKE ? OR email ILIKE ?", like, like)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, err
	}

	var users []models.User
	offset := (page - 1) * limit
	if err := query.Order("created_at DESC, id DESC").
		Limit(limit).Offset(offset).
		Find(&users).Error; err != nil {
		return nil, err
	}

	res := utils.BuildPaginatedResponse(users, page, limit, total)
	return &res, nil
}

// UpdateUserStatus activates or deactivates a user account.
func (s *AuthService) UpdateUserStatus(adminID, targetUserID uint, isActive bool) (*models.User, error) {
	if adminID == targetUserID && !isActive {
		return nil, fmt.Errorf("%w: tidak dapat menonaktifkan akun Anda sendiri", ErrBadRequest)
	}

	var user models.User
	if err := s.db.First(&user, targetUserID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	if err := s.db.Model(&user).Update("is_active", isActive).Error; err != nil {
		return nil, err
	}
	user.IsActive = isActive
	return &user, nil
}

