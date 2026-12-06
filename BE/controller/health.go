package controller

import (
	"net/http"

	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

// HealthCheck godoc
// @Summary      Health check
// @Description  Returns service health status
// @Tags         System
// @Produce      json
// @Success      200  {object}  models.APIResponse
// @Router       /health [get]
func HealthCheck(c *gin.Context) {
	utils.RespondJSON(c, http.StatusOK, "ok", gin.H{"status": "ok"})
}
