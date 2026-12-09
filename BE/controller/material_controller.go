package controller

import (
	"net/http"
	"strconv"

	"apppns-be/middleware"
	"apppns-be/models"
	"apppns-be/service"
	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

// MaterialController handles public study material reading and admin material authoring.
type MaterialController struct {
	svc *service.MaterialService
}

// NewMaterialController creates a new MaterialController.
func NewMaterialController(svc *service.MaterialService) *MaterialController {
	return &MaterialController{svc: svc}
}

// ListPublished godoc
// @Summary      List published study materials
// @Description  Returns published exam study materials with optional category_id, sub_category, and search filters (no auth required)
// @Tags         Public - Study Materials
// @Produce      json
// @Param        category_id   query     int     false  "Filter by Exam Category ID"
// @Param        sub_category  query     string  false  "Filter by sub-category (e.g. TWK, TIU, TKP)"
// @Param        search        query     string  false  "Search keyword"
// @Success      200           {object}  models.APIResponse{data=[]models.StudyMaterial}
// @Router       /api/v1/public/materials [get]
func (ctrl *MaterialController) ListPublished(c *gin.Context) {
	var categoryID *uint
	if rawCat := c.Query("category_id"); rawCat != "" {
		parsed, err := strconv.ParseUint(rawCat, 10, 64)
		if err != nil {
			utils.RespondError(c, http.StatusBadRequest, "invalid category_id")
			return
		}
		v := uint(parsed)
		categoryID = &v
	}

	page, limit := utils.ParsePaginationParams(c, 12)
	res, err := ctrl.svc.ListPublished(c.Request.Context(), categoryID, c.Query("sub_category"), c.Query("search"), page, limit)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// GetPublishedBySlug godoc
// @Summary      Get published study material detail by slug
// @Description  Returns a single published study material by slug (no auth required)
// @Tags         Public - Study Materials
// @Produce      json
// @Param        slug  path      string  true  "Material Slug"
// @Success      200   {object}  models.APIResponse{data=models.StudyMaterial}
// @Failure      404   {object}  models.APIResponse
// @Router       /api/v1/public/materials/{slug} [get]
func (ctrl *MaterialController) GetPublishedBySlug(c *gin.Context) {
	item, err := ctrl.svc.GetPublishedBySlug(c.Param("slug"))
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", item)
}

// ListAll godoc
// @Summary      List all study materials (Admin)
// @Tags         Admin - Study Materials
// @Produce      json
// @Security     BearerAuth
// @Success      200  {object}  models.APIResponse{data=[]models.StudyMaterial}
// @Router       /api/v1/admin/materials [get]
func (ctrl *MaterialController) ListAll(c *gin.Context) {
	page, limit := utils.ParsePaginationParams(c, 20)
	res, err := ctrl.svc.ListAll(page, limit)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// GetByID godoc
// @Summary      Get study material by ID (Admin)
// @Tags         Admin - Study Materials
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Material ID"
// @Success      200  {object}  models.APIResponse{data=models.StudyMaterial}
// @Failure      404  {object}  models.APIResponse
// @Router       /api/v1/admin/materials/{id} [get]
func (ctrl *MaterialController) GetByID(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid material id")
		return
	}
	item, err := ctrl.svc.GetByID(id)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", item)
}

// Create godoc
// @Summary      Create study material (Admin)
// @Tags         Admin - Study Materials
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body      models.StudyMaterialRequest  true  "Study material payload"
// @Success      201      {object}  models.APIResponse{data=models.StudyMaterial}
// @Failure      400      {object}  models.APIResponse
// @Router       /api/v1/admin/materials [post]
func (ctrl *MaterialController) Create(c *gin.Context) {
	var req models.StudyMaterialRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	adminID := middleware.CurrentUserID(c)
	item, err := ctrl.svc.Create(adminID, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "study material created", item)
}

// Update godoc
// @Summary      Update study material (Admin)
// @Tags         Admin - Study Materials
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                          true  "Material ID"
// @Param        request  body      models.StudyMaterialRequest  true  "Study material payload"
// @Success      200      {object}  models.APIResponse{data=models.StudyMaterial}
// @Failure      404      {object}  models.APIResponse
// @Router       /api/v1/admin/materials/{id} [put]
func (ctrl *MaterialController) Update(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid material id")
		return
	}

	var req models.StudyMaterialRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	item, err := ctrl.svc.Update(id, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "study material updated", item)
}

// Delete godoc
// @Summary      Delete study material (Admin)
// @Tags         Admin - Study Materials
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Material ID"
// @Success      200  {object}  models.APIResponse
// @Failure      404  {object}  models.APIResponse
// @Router       /api/v1/admin/materials/{id} [delete]
func (ctrl *MaterialController) Delete(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid material id")
		return
	}

	if err := ctrl.svc.Delete(id); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "study material deleted", nil)
}
