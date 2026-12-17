package controller

import (
	"net/http"

	"apppns-be/middleware"
	"apppns-be/models"
	"apppns-be/service"
	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

// ExamController handles timed exam sessions, Redis answer sync, submission, and results.
type ExamController struct {
	svc *service.ExamService
}

// NewExamController creates a new ExamController.
func NewExamController(svc *service.ExamService) *ExamController {
	return &ExamController{svc: svc}
}

// Start godoc
// @Summary      Start or resume an exam session
// @Description  Creates a new exam attempt and Redis session, or resumes an active unexpired attempt
// @Tags         Participant - Exams
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Enrollment ID"
// @Success      200  {object}  models.APIResponse{data=models.ExamAttempt}
// @Failure      403  {object}  models.APIResponse
// @Failure      404  {object}  models.APIResponse
// @Router       /api/v1/exams/{id}/start [post]
func (ctrl *ExamController) Start(c *gin.Context) {
	enrollmentID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid enrollment_id")
		return
	}

	userID := middleware.CurrentUserID(c)
	attempt, err := ctrl.svc.StartOrResumeExam(c.Request.Context(), userID, enrollmentID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "exam session ready", attempt)
}

// Sync godoc
// @Summary      Sync exam questions and saved Redis answers
// @Description  Returns masked questions (without answer keys/explanations), saved Redis answers, and remaining server seconds
// @Tags         Participant - Exams
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Attempt ID"
// @Success      200  {object}  models.APIResponse{data=models.ExamSyncResponse}
// @Failure      410  {object}  models.APIResponse
// @Router       /api/v1/exams/{id}/sync [get]
func (ctrl *ExamController) Sync(c *gin.Context) {
	attemptID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid attempt_id")
		return
	}

	userID := middleware.CurrentUserID(c)
	res, err := ctrl.svc.SyncExam(c.Request.Context(), userID, attemptID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// SaveAnswer godoc
// @Summary      Save answer to Redis in real-time
// @Description  Writes the selected option and flag state to Redis without touching PostgreSQL
// @Tags         Participant - Exams
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      int                       true  "Attempt ID"
// @Param        request  body      models.SaveAnswerRequest  true  "Answer payload"
// @Success      200      {object}  models.APIResponse
// @Failure      400      {object}  models.APIResponse
// @Failure      410      {object}  models.APIResponse
// @Router       /api/v1/exams/{id}/answer [post]
func (ctrl *ExamController) SaveAnswer(c *gin.Context) {
	attemptID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid attempt_id")
		return
	}

	var req models.SaveAnswerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	userID := middleware.CurrentUserID(c)
	if err := ctrl.svc.SaveAnswer(c.Request.Context(), userID, attemptID, req); err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "answer saved", nil)
}

// Pause godoc
// @Summary      Pause an active exam attempt
// @Description  Freezes the exam countdown timer and saves remaining seconds
// @Tags         Participant - Exams
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Attempt ID"
// @Success      200  {object}  models.APIResponse{data=models.ExamAttempt}
// @Failure      400  {object}  models.APIResponse
// @Router       /api/v1/exams/{id}/pause [post]
func (ctrl *ExamController) Pause(c *gin.Context) {
	attemptID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid attempt_id")
		return
	}

	userID := middleware.CurrentUserID(c)
	attempt, err := ctrl.svc.PauseExam(c.Request.Context(), userID, attemptID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "exam paused", attempt)
}

// Resume godoc
// @Summary      Resume a paused exam attempt
// @Description  Restores the exam timer from saved remaining seconds
// @Tags         Participant - Exams
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Attempt ID"
// @Success      200  {object}  models.APIResponse{data=models.ExamAttempt}
// @Failure      400  {object}  models.APIResponse
// @Router       /api/v1/exams/{id}/resume [post]
func (ctrl *ExamController) Resume(c *gin.Context) {
	attemptID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid attempt_id")
		return
	}

	userID := middleware.CurrentUserID(c)
	attempt, err := ctrl.svc.ResumeExam(c.Request.Context(), userID, attemptID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "exam resumed", attempt)
}

// Submit godoc
// @Summary      Submit exam attempt
// @Description  Migrates all Redis answers to PostgreSQL in bulk, computes total/sub-category scores, and clears Redis keys
// @Tags         Participant - Exams
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Attempt ID"
// @Success      200  {object}  models.APIResponse{data=models.ExamAttempt}
// @Failure      404  {object}  models.APIResponse
// @Router       /api/v1/exams/{id}/submit [post]
func (ctrl *ExamController) Submit(c *gin.Context) {
	attemptID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid attempt_id")
		return
	}

	userID := middleware.CurrentUserID(c)
	attempt, err := ctrl.svc.SubmitExam(c.Request.Context(), userID, attemptID, false)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "exam submitted", attempt)
}

// Result godoc
// @Summary      Get exam result and explanations
// @Description  Returns final score breakdown per sub-category and full question discussions
// @Tags         Participant - Exams
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Attempt ID"
// @Success      200  {object}  models.APIResponse{data=models.ExamResultResponse}
// @Failure      400  {object}  models.APIResponse
// @Router       /api/v1/exams/{id}/result [get]
func (ctrl *ExamController) Result(c *gin.Context) {
	attemptID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid attempt_id")
		return
	}

	userID := middleware.CurrentUserID(c)
	res, err := ctrl.svc.GetResult(userID, attemptID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

// AdminResult godoc
// @Summary      Get any participant's exam result and mistakes (Admin)
// @Description  Returns final score breakdown, attempt history, and question-by-question answers for any completed attempt
// @Tags         Admin - Exams
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      int  true  "Attempt ID"
// @Success      200  {object}  models.APIResponse{data=models.ExamResultResponse}
// @Failure      400  {object}  models.APIResponse
// @Router       /api/v1/admin/exams/{id}/result [get]
func (ctrl *ExamController) AdminResult(c *gin.Context) {
	attemptID, err := utils.ParseUintParam(c, "id")
	if err != nil {
		utils.RespondError(c, http.StatusBadRequest, "invalid attempt_id")
		return
	}

	res, err := ctrl.svc.GetResultForAdmin(attemptID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	utils.RespondJSON(c, http.StatusOK, "ok", res)
}

