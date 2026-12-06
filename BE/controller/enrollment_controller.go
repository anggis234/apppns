package controller

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"strconv"
	"strings"

	"apppns-be/middleware"
	"apppns-be/models"
	"apppns-be/service"
	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

// EnrollmentController handles package enrollment, payment webhooks, and admin enrollment management.
type EnrollmentController struct {
	svc           *service.EnrollmentService
	webhookSecret string
	appEnv        string
}

// NewEnrollmentController creates a new EnrollmentController.
func NewEnrollmentController(svc *service.EnrollmentService, webhookSecret, appEnv string) *EnrollmentController {
	return &EnrollmentController{
		svc:           svc,
		webhookSecret: webhookSecret,
		appEnv:        appEnv,
	}
}

// Enroll godoc
// @Summary      Enroll in a free tryout package
// @Description  Creates a zero-amount transaction and an active enrollment atomically (supports optional promo_code for Phase 2)
// @Tags         Participant - Enrollments
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                   true   "Tryout Package ID"
// @Param        request  body      models.EnrollRequest  false  "Optional promo code payload"
// @Success      201      {object}  models.APIResponse{data=models.Enrollment}
// @Failure      400      {object}  models.APIResponse
// @Failure      404      {object}  models.APIResponse
// @Failure      409      {object}  models.APIResponse
// @Router       /api/v1/tryouts/{id}/enroll [post]
func (ctrl *EnrollmentController) Enroll(c *gin.Context) {
	packageID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}

	var req models.EnrollRequest
	if err := c.ShouldBindJSON(&req); err != nil && err != io.EOF {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	userID := middleware.CurrentUserID(c)
	enrollment, err := ctrl.svc.EnrollFreePackage(userID, packageID, req.PromoCode)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "enrolled successfully", enrollment)
}

// PaymentWebhook godoc
// @Summary      Payment gateway webhook callback (Phase 2)
// @Description  Receives payment status callback from Midtrans/Xendit and activates enrollment
// @Tags         Webhooks
// @Accept       json
// @Produce      json
// @Param        X-Webhook-Signature  header    string                        false  "Payment gateway signature"
// @Param        request              body      models.PaymentWebhookRequest  true   "Webhook payload"
// @Success      200                  {object}  models.APIResponse{data=models.Transaction}
// @Failure      400                  {object}  models.APIResponse
// @Failure      404                  {object}  models.APIResponse
// @Router       /api/v1/webhooks/payment [post]
func (ctrl *EnrollmentController) PaymentWebhook(c *gin.Context) {
	rawBody, err := io.ReadAll(c.Request.Body)
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "failed to read webhook body")
		return
	}
	c.Request.Body = io.NopCloser(bytes.NewBuffer(rawBody))

	if ctrl.webhookSecret != "" {
		sig := strings.TrimSpace(c.GetHeader("X-Webhook-Signature"))
		mac := hmac.New(sha256.New, []byte(ctrl.webhookSecret))
		mac.Write(rawBody)
		expected := hex.EncodeToString(mac.Sum(nil))
		if sig == "" || !hmac.Equal([]byte(strings.ToLower(sig)), []byte(expected)) {
			utils.RespondError(c, http.StatusUnauthorized, "invalid webhook signature")
			return
		}
	} else if ctrl.appEnv == "production" {
		utils.RespondError(c, http.StatusForbidden, "webhook secret is not configured")
		return
	}

	var req models.PaymentWebhookRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	txn, err := ctrl.svc.HandlePaymentWebhook(req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "webhook processed", txn)
}

// MyTryouts godoc
// @Summary      List participant's enrolled tryouts
// @Tags         Participant - Enrollments
// @Produce      json
// @Security     BearerAuth
// @Success      200  {object}  models.APIResponse{data=[]models.Enrollment}
// @Router       /api/v1/my-tryouts [get]
func (ctrl *EnrollmentController) MyTryouts(c *gin.Context) {
	userID := middleware.CurrentUserID(c)
	items, err := ctrl.svc.ListMyTryouts(userID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", items)
}

// ListAll godoc
// @Summary      List all enrollments with pagination (Admin)
// @Tags         Admin - Enrollments
// @Produce      json
// @Security     BearerAuth
// @Param        page        query     int     false  "Page number"     default(1)
// @Param        limit       query     int     false  "Items per page"  default(20)
// @Param        package_id  query     int     false  "Filter by Package ID"
// @Param        status      query     string  false  "Filter by status (active, expired, revoked)"
// @Success      200         {object}  models.APIResponse{data=models.PaginatedResponse}
// @Router       /api/v1/admin/enrollments [get]
func (ctrl *EnrollmentController) ListAll(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	var packageID uint
	if raw := c.Query("package_id"); raw != "" {
		if parsed, err := strconv.ParseUint(raw, 10, 64); err == nil {
			packageID = uint(parsed)
		}
	}
	status := c.Query("status")

	res, err := ctrl.svc.ListAllEnrollments(page, limit, packageID, status)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// UpdateStatus godoc
// @Summary      Update enrollment status (Admin)
// @Description  Activates, expires, or revokes a participant's enrollment
// @Tags         Admin - Enrollments
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                                   true  "Enrollment ID"
// @Param        request  body      models.UpdateEnrollmentStatusRequest  true  "Status payload"
// @Success      200      {object}  models.APIResponse{data=models.Enrollment}
// @Failure      404      {object}  models.APIResponse
// @Router       /api/v1/admin/enrollments/{id}/status [patch]
func (ctrl *EnrollmentController) UpdateStatus(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid enrollment id")
		return
	}

	var req models.UpdateEnrollmentStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	item, err := ctrl.svc.UpdateEnrollmentStatus(id, req.Status)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "enrollment status updated", item)
}
