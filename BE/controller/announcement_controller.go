package controller

import (
	"net/http"

	"apppns-be/middleware"
	"apppns-be/models"
	"apppns-be/service"
	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

// AnnouncementController handles landing page, articles, testimonials, and FAQs.
type AnnouncementController struct {
	svc *service.AnnouncementService
}

// NewAnnouncementController creates a new AnnouncementController.
func NewAnnouncementController(svc *service.AnnouncementService) *AnnouncementController {
	return &AnnouncementController{svc: svc}
}

// PublicHome godoc
// @Summary      Get public landing page data
// @Description  Returns categories, featured tryout packages, testimonials, FAQs, and latest articles (no auth required)
// @Tags         Public - Information
// @Produce      json
// @Success      200  {object}  models.APIResponse{data=models.PublicHomeResponse}
// @Router       /api/v1/public/home [get]
func (ctrl *AnnouncementController) PublicHome(c *gin.Context) {
	res, err := ctrl.svc.GetPublicHome(c.Request.Context())
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// ListPublished godoc
// @Summary      List published articles & announcements
// @Description  Returns all published exam announcements and study articles (no auth required)
// @Tags         Public - Information
// @Produce      json
// @Success      200  {object}  models.APIResponse{data=[]models.Announcement}
// @Router       /api/v1/public/articles [get]
func (ctrl *AnnouncementController) ListPublished(c *gin.Context) {
	page, limit := utils.ParsePaginationParams(c, 12)
	res, err := ctrl.svc.ListPublished(page, limit)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// GetPublishedBySlug godoc
// @Summary      Get published article detail by slug
// @Description  Returns a single published article or announcement by slug (no auth required)
// @Tags         Public - Information
// @Produce      json
// @Param        slug  path      string  true  "Article Slug"
// @Success      200   {object}  models.APIResponse{data=models.Announcement}
// @Failure      404   {object}  models.APIResponse
// @Router       /api/v1/public/articles/{slug} [get]
func (ctrl *AnnouncementController) GetPublishedBySlug(c *gin.Context) {
	slug := c.Param("slug")
	item, err := ctrl.svc.GetPublishedBySlug(slug)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", item)
}

// ListAll godoc
// @Summary      List all articles & announcements (Admin)
// @Tags         Admin - Articles
// @Produce      json
// @Security     BearerAuth
// @Success      200  {object}  models.APIResponse{data=[]models.Announcement}
// @Router       /api/v1/admin/articles [get]
func (ctrl *AnnouncementController) ListAll(c *gin.Context) {
	page, limit := utils.ParsePaginationParams(c, 20)
	res, err := ctrl.svc.ListAll(page, limit)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// GetByID godoc
// @Summary      Get article by ID (Admin)
// @Tags         Admin - Articles
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Article ID"
// @Success      200  {object}  models.APIResponse{data=models.Announcement}
// @Failure      404  {object}  models.APIResponse
// @Router       /api/v1/admin/articles/{id} [get]
func (ctrl *AnnouncementController) GetByID(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid article id")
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
// @Summary      Create article/announcement (Admin)
// @Tags         Admin - Articles
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body      models.AnnouncementRequest  true  "Article payload"
// @Success      201      {object}  models.APIResponse{data=models.Announcement}
// @Failure      400      {object}  models.APIResponse
// @Router       /api/v1/admin/articles [post]
func (ctrl *AnnouncementController) Create(c *gin.Context) {
	var req models.AnnouncementRequest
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
	utils.RespondJSON(c, http.StatusCreated, "article created", item)
}

// Update godoc
// @Summary      Update article/announcement (Admin)
// @Tags         Admin - Articles
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                         true  "Article ID"
// @Param        request  body      models.AnnouncementRequest  true  "Article payload"
// @Success      200      {object}  models.APIResponse{data=models.Announcement}
// @Failure      404      {object}  models.APIResponse
// @Router       /api/v1/admin/articles/{id} [put]
func (ctrl *AnnouncementController) Update(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid article id")
		return
	}

	var req models.AnnouncementRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	item, err := ctrl.svc.Update(id, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "article updated", item)
}

// Delete godoc
// @Summary      Delete article/announcement (Admin)
// @Tags         Admin - Articles
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Article ID"
// @Success      200  {object}  models.APIResponse
// @Failure      404  {object}  models.APIResponse
// @Router       /api/v1/admin/articles/{id} [delete]
func (ctrl *AnnouncementController) Delete(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid article id")
		return
	}

	if err := ctrl.svc.Delete(id); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "article deleted", nil)
}

// --- Admin Testimonials ---

// ListTestimonials godoc
// @Summary      List all testimonials (Admin)
// @Tags         Admin - Testimonials
// @Produce      json
// @Security     BearerAuth
// @Success      200  {object}  models.APIResponse{data=[]models.Testimonial}
// @Router       /api/v1/admin/testimonials [get]
func (ctrl *AnnouncementController) ListTestimonials(c *gin.Context) {
	page, limit := utils.ParsePaginationParams(c, 20)
	res, err := ctrl.svc.ListTestimonials(c.Request.Context(), page, limit)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// CreateTestimonial godoc
// @Summary      Create testimonial (Admin)
// @Tags         Admin - Testimonials
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body      models.TestimonialRequest  true  "Testimonial payload"
// @Success      201      {object}  models.APIResponse{data=models.Testimonial}
// @Router       /api/v1/admin/testimonials [post]
func (ctrl *AnnouncementController) CreateTestimonial(c *gin.Context) {
	var req models.TestimonialRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	item, err := ctrl.svc.CreateTestimonial(req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "testimonial created", item)
}

// UpdateTestimonial godoc
// @Summary      Update testimonial (Admin)
// @Tags         Admin - Testimonials
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                        true  "Testimonial ID"
// @Param        request  body      models.TestimonialRequest  true  "Testimonial payload"
// @Success      200      {object}  models.APIResponse{data=models.Testimonial}
// @Router       /api/v1/admin/testimonials/{id} [put]
func (ctrl *AnnouncementController) UpdateTestimonial(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid testimonial id")
		return
	}
	var req models.TestimonialRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	item, err := ctrl.svc.UpdateTestimonial(id, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "testimonial updated", item)
}

// DeleteTestimonial godoc
// @Summary      Delete testimonial (Admin)
// @Tags         Admin - Testimonials
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Testimonial ID"
// @Success      200  {object}  models.APIResponse
// @Router       /api/v1/admin/testimonials/{id} [delete]
func (ctrl *AnnouncementController) DeleteTestimonial(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid testimonial id")
		return
	}
	if err := ctrl.svc.DeleteTestimonial(id); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "testimonial deleted", nil)
}

// --- Admin FAQs ---

// ListFAQs godoc
// @Summary      List all FAQs (Admin)
// @Tags         Admin - FAQs
// @Produce      json
// @Security     BearerAuth
// @Success      200  {object}  models.APIResponse{data=[]models.FAQ}
// @Router       /api/v1/admin/faqs [get]
func (ctrl *AnnouncementController) ListFAQs(c *gin.Context) {
	items, err := ctrl.svc.ListFAQs()
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", items)
}

// CreateFAQ godoc
// @Summary      Create FAQ (Admin)
// @Tags         Admin - FAQs
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body      models.FAQRequest  true  "FAQ payload"
// @Success      201      {object}  models.APIResponse{data=models.FAQ}
// @Router       /api/v1/admin/faqs [post]
func (ctrl *AnnouncementController) CreateFAQ(c *gin.Context) {
	var req models.FAQRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	item, err := ctrl.svc.CreateFAQ(req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusCreated, "faq created", item)
}

// UpdateFAQ godoc
// @Summary      Update FAQ (Admin)
// @Tags         Admin - FAQs
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                true  "FAQ ID"
// @Param        request  body      models.FAQRequest  true  "FAQ payload"
// @Success      200      {object}  models.APIResponse{data=models.FAQ}
// @Router       /api/v1/admin/faqs/{id} [put]
func (ctrl *AnnouncementController) UpdateFAQ(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid faq id")
		return
	}
	var req models.FAQRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	item, err := ctrl.svc.UpdateFAQ(id, req)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "faq updated", item)
}

// DeleteFAQ godoc
// @Summary      Delete FAQ (Admin)
// @Tags         Admin - FAQs
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "FAQ ID"
// @Success      200  {object}  models.APIResponse
// @Router       /api/v1/admin/faqs/{id} [delete]
func (ctrl *AnnouncementController) DeleteFAQ(c *gin.Context) {
	id, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid faq id")
		return
	}
	if err := ctrl.svc.DeleteFAQ(id); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "faq deleted", nil)
}
