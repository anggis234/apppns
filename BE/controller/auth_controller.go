package controller

import (
	"net/http"

	"apppns-be/middleware"
	"apppns-be/models"
	"apppns-be/service"
	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

// AuthController handles authentication endpoints.
type AuthController struct {
	authService *service.AuthService
}

// NewAuthController creates a new AuthController.
func NewAuthController(authService *service.AuthService) *AuthController {
	return &AuthController{authService: authService}
}

// Register godoc
// @Summary      Register participant account
// @Description  Registers a new participant account with unique email and bcrypt-hashed password
// @Tags         Auth
// @Accept       json
// @Produce      json
// @Param        request  body      models.RegisterRequest  true  "Registration payload"
// @Success      201      {object}  models.APIResponse{data=models.AuthResponse}
// @Failure      400      {object}  models.APIResponse
// @Failure      409      {object}  models.APIResponse
// @Router       /api/v1/auth/register [post]
func (ctrl *AuthController) Register(c *gin.Context) {
	var req models.RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	res, err := ctrl.authService.Register(req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "registrasi berhasil, silakan cek email untuk konfirmasi akun", res)
}

// Login godoc
// @Summary      Multi-role login
// @Description  Authenticates participant or admin and returns a JWT token
// @Tags         Auth
// @Accept       json
// @Produce      json
// @Param        request  body      models.LoginRequest  true  "Login credentials"
// @Success      200      {object}  models.APIResponse{data=models.AuthResponse}
// @Failure      400      {object}  models.APIResponse
// @Failure      401      {object}  models.APIResponse
// @Router       /api/v1/auth/login [post]
func (ctrl *AuthController) Login(c *gin.Context) {
	var req models.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	res, err := ctrl.authService.Login(req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "login successful", res)
}

// GoogleLogin godoc
// @Summary      Participant Google Sign-In
// @Description  Verifies Google ID token and logs in or registers a participant account
// @Tags         Auth
// @Accept       json
// @Produce      json
// @Param        request  body      models.GoogleLoginRequest  true  "Google ID token payload"
// @Success      200      {object}  models.APIResponse{data=models.AuthResponse}
// @Failure      400      {object}  models.APIResponse
// @Failure      401      {object}  models.APIResponse
// @Failure      403      {object}  models.APIResponse
// @Router       /api/v1/auth/google [post]
func (ctrl *AuthController) GoogleLogin(c *gin.Context) {
	var req models.GoogleLoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	res, err := ctrl.authService.GoogleLogin(req.IDToken)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "google login successful", res)
}

// VerifyEmail godoc
// @Summary      Verify registered email address
// @Description  Confirms a participant account using the token sent via email
// @Tags         Auth
// @Produce      json
// @Param        token  query     string  true  "Verification token"
// @Success      200    {object}  models.APIResponse
// @Failure      400    {object}  models.APIResponse
// @Router       /api/v1/auth/verify-email [get]
func (ctrl *AuthController) VerifyEmail(c *gin.Context) {
	token := c.Query("token")
	if err := ctrl.authService.VerifyEmail(token); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "email berhasil diverifikasi, silakan masuk", nil)
}

// ResendVerification godoc
// @Summary      Resend email verification link
// @Description  Sends a fresh email confirmation link to an unverified participant
// @Tags         Auth
// @Accept       json
// @Produce      json
// @Param        request  body      models.ResendVerificationRequest  true  "Email payload"
// @Success      200      {object}  models.APIResponse
// @Router       /api/v1/auth/resend-verification [post]
func (ctrl *AuthController) ResendVerification(c *gin.Context) {
	var req models.ResendVerificationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	if err := ctrl.authService.ResendVerification(req.Email); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "jika email terdaftar dan belum diverifikasi, link konfirmasi telah dikirim", nil)
}

// Me godoc
// @Summary      Get current user profile
// @Description  Returns the profile of the currently authenticated user
// @Tags         Auth
// @Produce      json
// @Security     BearerAuth
// @Success      200  {object}  models.APIResponse{data=models.User}
// @Failure      401  {object}  models.APIResponse
// @Router       /api/v1/auth/me [get]
func (ctrl *AuthController) Me(c *gin.Context) {
	userID := middleware.CurrentUserID(c)
	user, err := ctrl.authService.GetMe(userID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", user)
}

// ListUsers godoc
// @Summary      List registered users (Admin)
// @Tags         Admin - Users
// @Produce      json
// @Security     BearerAuth
// @Param        page    query     int     false  "Page number"     default(1)
// @Param        limit   query     int     false  "Items per page"  default(20)
// @Param        role    query     string  false  "Filter by role (admin|participant)"
// @Param        status  query     string  false  "Filter by status (active|inactive)"
// @Param        search  query     string  false  "Search by name or email"
// @Success      200     {object}  models.APIResponse{data=models.PaginatedResponse}
// @Router       /api/v1/admin/users [get]
func (ctrl *AuthController) ListUsers(c *gin.Context) {
	page, limit := utils.ParsePaginationParams(c, 20)
	res, err := ctrl.authService.ListUsers(page, limit, c.Query("role"), c.Query("status"), c.Query("search"))
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// UpdateUserStatus godoc
// @Summary      Activate or deactivate user account (Admin)
// @Tags         Admin - Users
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                             true  "User ID"
// @Param        request  body      models.UpdateUserStatusRequest  true  "Status payload"
// @Success      200      {object}  models.APIResponse{data=models.User}
// @Failure      400      {object}  models.APIResponse
// @Failure      404      {object}  models.APIResponse
// @Router       /api/v1/admin/users/{id}/status [patch]
func (ctrl *AuthController) UpdateUserStatus(c *gin.Context) {
	targetID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid user id")
		return
	}

	var req models.UpdateUserStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	adminID := middleware.CurrentUserID(c)
	user, err := ctrl.authService.UpdateUserStatus(adminID, targetID, *req.IsActive)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "user status updated", user)
}

