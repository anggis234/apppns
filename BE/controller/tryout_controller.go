package controller

import (
	"io"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"

	"apppns-be/models"
	"apppns-be/service"
	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

// TryoutController handles categories, tryout packages, question bank, promo codes, and leaderboards.
type TryoutController struct {
	svc        *service.TryoutService
	cloudinary utils.CloudinaryConfig
}

// NewTryoutController creates a new TryoutController.
func NewTryoutController(svc *service.TryoutService, cloudinary utils.CloudinaryConfig) *TryoutController {
	return &TryoutController{svc: svc, cloudinary: cloudinary}
}

// ListPublicCategories godoc
// @Summary      List exam categories (Public)
// @Description  Returns all exam categories for promotional/informational display (no auth required)
// @Tags         Public - Information
// @Produce      json
// @Success      200  {object}  models.APIResponse{data=[]models.ExamCategory}
// @Router       /api/v1/categories [get]
func (ctrl *TryoutController) ListPublicCategories(c *gin.Context) {
	ctrl.ListCategories(c)
}

// ListPublishedPackages godoc
// @Summary      List published tryout packages
// @Description  Returns published tryout packages, optionally filtered by category slug/id and search query (public, no auth required)
// @Tags         Public - Information
// @Produce      json
// @Param        category  query     string  false  "Filter by Exam Category slug or ID (e.g. skd, snbt)"
// @Param        search    query     string  false  "Search by title or description"
// @Success      200       {object}  models.APIResponse{data=[]models.TryoutPackage}
// @Router       /api/v1/tryouts [get]
func (ctrl *TryoutController) ListPublishedPackages(c *gin.Context) {
	category := c.Query("category")
	if category == "" {
		category = c.Query("category_id")
	}
	search := c.Query("search")
	page, limit := utils.ParsePaginationParams(c, 12)

	res, err := ctrl.svc.ListPublishedPackages(c.Request.Context(), category, search, page, limit)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// GetPublishedPackageDetail godoc
// @Summary      Get published tryout package detail
// @Description  Returns detail of a published tryout package by slug or ID (public, no auth required)
// @Tags         Public - Information
// @Produce      json
// @Param        id   path      string  true  "Tryout Package ID or Slug"
// @Success      200  {object}  models.APIResponse{data=models.TryoutPackage}
// @Failure      404  {object}  models.APIResponse
// @Router       /api/v1/tryouts/{id} [get]
func (ctrl *TryoutController) GetPublishedPackageDetail(c *gin.Context) {
	idOrSlug := c.Param("id")
	item, err := ctrl.svc.GetPublishedPackageBySlugOrID(c.Request.Context(), idOrSlug)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", item)
}

// Leaderboard godoc
// @Summary      Get national leaderboard for a tryout package
// @Tags         Participant - Tryouts
// @Produce      json
// @Security     BearerAuth
// @Param        id     path      int  true   "Tryout Package ID"
// @Param        limit  query     int  false  "Max entries (default 50)"
// @Success      200    {object}  models.APIResponse{data=[]models.LeaderboardEntryDTO}
// @Router       /api/v1/tryouts/{id}/leaderboard [get]
func (ctrl *TryoutController) Leaderboard(c *gin.Context) {
	packageID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	items, err := ctrl.svc.GetLeaderboard(packageID, limit)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", items)
}

// --- Admin Categories ---

// ListCategories godoc
// @Summary      List exam categories (Admin)
// @Tags         Admin - Categories
// @Produce      json
// @Security     BearerAuth
// @Success      200  {object}  models.APIResponse{data=[]models.ExamCategory}
// @Router       /api/v1/admin/categories [get]
func (ctrl *TryoutController) ListCategories(c *gin.Context) {
	items, err := ctrl.svc.ListCategories(c.Request.Context())
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", items)
}

// CreateCategory godoc
// @Summary      Create exam category (Admin)
// @Tags         Admin - Categories
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body      models.CategoryRequest  true  "Category payload"
// @Success      201      {object}  models.APIResponse{data=models.ExamCategory}
// @Router       /api/v1/admin/categories [post]
func (ctrl *TryoutController) CreateCategory(c *gin.Context) {
	var req models.CategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	item, err := ctrl.svc.CreateCategory(req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "category created", item)
}

// UpdateCategory godoc
// @Summary      Update exam category (Admin)
// @Tags         Admin - Categories
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                     true  "Category ID"
// @Param        request  body      models.CategoryRequest  true  "Category payload"
// @Success      200      {object}  models.APIResponse{data=models.ExamCategory}
// @Router       /api/v1/admin/categories/{id} [put]
func (ctrl *TryoutController) UpdateCategory(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid category id")
		return
	}

	var req models.CategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	item, err := ctrl.svc.UpdateCategory(id, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "category updated", item)
}

// DeleteCategory godoc
// @Summary      Delete exam category (Admin)
// @Tags         Admin - Categories
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Category ID"
// @Success      200  {object}  models.APIResponse
// @Router       /api/v1/admin/categories/{id} [delete]
func (ctrl *TryoutController) DeleteCategory(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid category id")
		return
	}

	if err := ctrl.svc.DeleteCategory(id); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "category deleted", nil)
}

// --- Admin Packages ---

// ListAllPackages godoc
// @Summary      List all tryout packages (Admin)
// @Tags         Admin - Tryouts
// @Produce      json
// @Security     BearerAuth
// @Success      200  {object}  models.APIResponse{data=[]models.TryoutPackage}
// @Router       /api/v1/admin/tryouts [get]
func (ctrl *TryoutController) ListAllPackages(c *gin.Context) {
	page, limit := utils.ParsePaginationParams(c, 20)
	res, err := ctrl.svc.ListAllPackages(page, limit)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// CreatePackage godoc
// @Summary      Create single or bundling tryout package (Admin)
// @Tags         Admin - Tryouts
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body      models.TryoutPackageRequest  true  "Tryout package payload"
// @Success      201      {object}  models.APIResponse{data=models.TryoutPackage}
// @Router       /api/v1/admin/tryouts [post]
func (ctrl *TryoutController) CreatePackage(c *gin.Context) {
	var req models.TryoutPackageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	item, err := ctrl.svc.CreatePackage(req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "tryout package created", item)
}

// UpdatePackage godoc
// @Summary      Update tryout package (Admin)
// @Tags         Admin - Tryouts
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                          true  "Package ID"
// @Param        request  body      models.TryoutPackageRequest  true  "Tryout package payload"
// @Success      200      {object}  models.APIResponse{data=models.TryoutPackage}
// @Router       /api/v1/admin/tryouts/{id} [put]
func (ctrl *TryoutController) UpdatePackage(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}

	var req models.TryoutPackageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	item, err := ctrl.svc.UpdatePackage(id, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "tryout package updated", item)
}

// DeletePackage godoc
// @Summary      Delete tryout package (Admin)
// @Tags         Admin - Tryouts
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Package ID"
// @Success      200  {object}  models.APIResponse
// @Router       /api/v1/admin/tryouts/{id} [delete]
func (ctrl *TryoutController) DeletePackage(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}

	if err := ctrl.svc.DeletePackage(id); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "tryout package deleted", nil)
}

// --- Admin Questions ---

// ListQuestions godoc
// @Summary      List questions in a tryout package (Admin)
// @Tags         Admin - Questions
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Tryout Package ID"
// @Success      200  {object}  models.APIResponse{data=[]models.Question}
// @Router       /api/v1/admin/tryouts/{id}/questions [get]
func (ctrl *TryoutController) ListQuestions(c *gin.Context) {
	packageID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}

	items, err := ctrl.svc.ListQuestionsByPackage(packageID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", items)
}

// CreateQuestion godoc
// @Summary      Create question and options in a tryout package (Admin)
// @Tags         Admin - Questions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                     true  "Tryout Package ID"
// @Param        request  body      models.QuestionRequest  true  "Question payload"
// @Success      201      {object}  models.APIResponse{data=models.Question}
// @Router       /api/v1/admin/tryouts/{id}/questions [post]
func (ctrl *TryoutController) CreateQuestion(c *gin.Context) {
	packageID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}

	var req models.QuestionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	item, err := ctrl.svc.CreateQuestion(packageID, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "question created", item)
}

// UpdateQuestion godoc
// @Summary      Update question and options (Admin)
// @Tags         Admin - Questions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id           path      int                     true  "Tryout Package ID"
// @Param        question_id  path      int                     true  "Question ID"
// @Param        request      body      models.QuestionRequest  true  "Question payload"
// @Success      200          {object}  models.APIResponse{data=models.Question}
// @Router       /api/v1/admin/tryouts/{id}/questions/{question_id} [put]
func (ctrl *TryoutController) UpdateQuestion(c *gin.Context) {
	packageID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}
	questionID, err := utils.ParseUintParam(c, "question_id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid question id")
		return
	}

	var req models.QuestionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	item, err := ctrl.svc.UpdateQuestion(packageID, questionID, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "question updated", item)
}

// DeleteQuestion godoc
// @Summary      Delete question from a tryout package (Admin)
// @Tags         Admin - Questions
// @Produce      json
// @Security     BearerAuth
// @Param        id           path      int  true  "Tryout Package ID"
// @Param        question_id  path      int  true  "Question ID"
// @Success      200          {object}  models.APIResponse
// @Router       /api/v1/admin/tryouts/{id}/questions/{question_id} [delete]
func (ctrl *TryoutController) DeleteQuestion(c *gin.Context) {
	packageID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}
	questionID, err := utils.ParseUintParam(c, "question_id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid question id")
		return
	}

	if err := ctrl.svc.DeleteQuestion(packageID, questionID); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "question deleted", nil)
}

// --- Admin Promo Codes ---

// ListPromoCodes godoc
// @Summary      List promo codes (Admin)
// @Tags         Admin - Promo Codes
// @Produce      json
// @Security     BearerAuth
// @Success      200  {object}  models.APIResponse{data=[]models.PromoCode}
// @Router       /api/v1/admin/promo-codes [get]
func (ctrl *TryoutController) ListPromoCodes(c *gin.Context) {
	items, err := ctrl.svc.ListPromoCodes()
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", items)
}

// CreatePromoCode godoc
// @Summary      Create promo code (Admin)
// @Tags         Admin - Promo Codes
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body      models.PromoCodeRequest  true  "Promo code payload"
// @Success      201      {object}  models.APIResponse{data=models.PromoCode}
// @Router       /api/v1/admin/promo-codes [post]
func (ctrl *TryoutController) CreatePromoCode(c *gin.Context) {
	var req models.PromoCodeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	item, err := ctrl.svc.CreatePromoCode(req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "promo code created", item)
}

// UpdatePromoCode godoc
// @Summary      Update promo code (Admin)
// @Tags         Admin - Promo Codes
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                      true  "Promo Code ID"
// @Param        request  body      models.PromoCodeRequest  true  "Promo code payload"
// @Success      200      {object}  models.APIResponse{data=models.PromoCode}
// @Router       /api/v1/admin/promo-codes/{id} [put]
func (ctrl *TryoutController) UpdatePromoCode(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid promo code id")
		return
	}
	var req models.PromoCodeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	item, err := ctrl.svc.UpdatePromoCode(id, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "promo code updated", item)
}

// DeletePromoCode godoc
// @Summary      Delete promo code (Admin)
// @Tags         Admin - Promo Codes
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Promo Code ID"
// @Success      200  {object}  models.APIResponse
// @Router       /api/v1/admin/promo-codes/{id} [delete]
func (ctrl *TryoutController) DeletePromoCode(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid promo code id")
		return
	}
	if err := ctrl.svc.DeletePromoCode(id); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "promo code deleted", nil)
}

// --- Excel Question Import ---

// ImportQuestions godoc
// @Summary      Upload & stage questions from Excel template (Admin)
// @Tags         Admin - Questions
// @Accept       multipart/form-data
// @Produce      json
// @Security     BearerAuth
// @Param        id    path      int   true  "Tryout Package ID"
// @Param        file  formData  file  true  "Excel (.xlsx) file matching templateImportSoal.xlsx"
// @Success      201   {object}  models.APIResponse{data=models.QuestionImportBatchDTO}
// @Router       /api/v1/admin/tryouts/{id}/questions/import [post]
func (ctrl *TryoutController) ImportQuestions(c *gin.Context) {
	packageID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}

	fileHeader, err := c.FormFile("file")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "file excel (.xlsx) wajib diunggah")
		return
	}

	f, err := fileHeader.Open()
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "gagal membaca file")
		return
	}
	defer f.Close()

	fileBytes, err := io.ReadAll(f)
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "gagal membaca isi file")
		return
	}

	batch, err := ctrl.svc.StageImportQuestionsFromXLSX(packageID, fileHeader.Filename, fileBytes)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "soal berhasil diimport ke staging, silakan konfirmasi", batch)
}

// ConfirmImportQuestions godoc
// @Summary      Confirm staged import and save questions to package (Admin)
// @Tags         Admin - Questions
// @Produce      json
// @Security     BearerAuth
// @Param        id        path  int  true  "Tryout Package ID"
// @Param        batch_id  path  int  true  "Import Batch ID"
// @Success      200       {object}  models.APIResponse
// @Router       /api/v1/admin/tryouts/{id}/questions/import/{batch_id}/confirm [post]
func (ctrl *TryoutController) ConfirmImportQuestions(c *gin.Context) {
	packageID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}
	batchID, err := utils.ParseUintParam(c, "batch_id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid batch id")
		return
	}

	count, err := ctrl.svc.ConfirmImportQuestions(packageID, batchID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "soal berhasil dikonfirmasi dan disimpan ke paket tryout", gin.H{
		"imported_count": count,
	})
}

// CancelImportQuestions godoc
// @Summary      Cancel staged import and delete temporary batch (Admin)
// @Tags         Admin - Questions
// @Produce      json
// @Security     BearerAuth
// @Param        id        path  int  true  "Tryout Package ID"
// @Param        batch_id  path  int  true  "Import Batch ID"
// @Success      200       {object}  models.APIResponse
// @Router       /api/v1/admin/tryouts/{id}/questions/import/{batch_id} [delete]
func (ctrl *TryoutController) CancelImportQuestions(c *gin.Context) {
	packageID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid package id")
		return
	}
	batchID, err := utils.ParseUintParam(c, "batch_id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid batch id")
		return
	}

	if err := ctrl.svc.CancelImportQuestions(packageID, batchID); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "draft import soal berhasil dihapus", nil)
}

// UploadImage godoc
// @Summary      Upload an image for questions, options, or articles (Admin)
// @Tags         Admin - Questions
// @Accept       multipart/form-data
// @Produce      json
// @Security     BearerAuth
// @Param        folder  query     string  false  "Target subfolder (questions or articles)"
// @Param        file    formData  file    true   "Image file (jpg, jpeg, png, webp, gif)"
// @Success      201     {object}  models.APIResponse
// @Router       /api/v1/admin/upload [post]
func (ctrl *TryoutController) UploadImage(c *gin.Context) {
	fileHeader, err := c.FormFile("file")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "file gambar wajib diunggah")
		return
	}
	if fileHeader.Size > 2*1024*1024 {
		utils.RespondError(c, http.StatusBadRequest, "ukuran gambar maksimal 2 MB")
		return
	}

	ext := strings.ToLower(filepath.Ext(fileHeader.Filename))
	switch ext {
	case ".jpg", ".jpeg", ".png", ".webp", ".gif":
	default:
		utils.RespondError(c, http.StatusBadRequest, "format gambar harus jpg, jpeg, png, webp, atau gif")
		return
	}

	f, err := fileHeader.Open()
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "gagal membaca file gambar")
		return
	}
	defer f.Close()

	fileBytes, err := io.ReadAll(f)
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "gagal membaca isi file gambar")
		return
	}

	cfg := ctrl.cloudinary
	if folder := strings.TrimSpace(c.DefaultQuery("folder", c.PostForm("folder"))); folder == "articles" {
		if idx := strings.LastIndex(cfg.Folder, "/"); idx != -1 {
			cfg.Folder = cfg.Folder[:idx+1] + "articles"
		} else if cfg.Folder != "" {
			cfg.Folder = cfg.Folder + "/articles"
		} else {
			cfg.Folder = "jadinegri/articles"
		}
	}

	secureURL, err := utils.UploadToCloudinary(cfg, fileHeader.Filename, fileBytes)
	if err != nil {
		utils.RespondError(c, http.StatusBadGateway, err.Error())
		return
	}

	utils.RespondJSON(c, http.StatusCreated, "gambar berhasil diunggah ke Cloudinary", gin.H{
		"url": secureURL,
	})
}
