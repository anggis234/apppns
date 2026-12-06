package controller

import (
	"errors"
	"net/http"

	"apppns-be/service"
	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

func handleServiceError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrNotFound):
		utils.RespondError(c, http.StatusNotFound, err.Error())
	case errors.Is(err, service.ErrConflict):
		utils.RespondError(c, http.StatusConflict, err.Error())
	case errors.Is(err, service.ErrUnauthorized):
		utils.RespondError(c, http.StatusUnauthorized, err.Error())
	case errors.Is(err, service.ErrForbidden):
		utils.RespondError(c, http.StatusForbidden, err.Error())
	case errors.Is(err, service.ErrBadRequest), errors.Is(err, service.ErrExamCompleted):
		utils.RespondError(c, http.StatusBadRequest, err.Error())
	case errors.Is(err, service.ErrExamExpired):
		utils.RespondError(c, http.StatusGone, err.Error())
	default:
		utils.RespondError(c, http.StatusInternalServerError, "internal server error")
	}
}

