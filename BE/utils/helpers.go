package utils

import (
	"os"
	"regexp"
	"strconv"
	"strings"

	"apppns-be/models"
	"github.com/gin-gonic/gin"
)

var nonAlnumRegex = regexp.MustCompile(`[^a-z0-9]+`)

// GetEnv returns the environment variable value or a fallback if unset/empty.
func GetEnv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

// GetEnvInt parses an integer environment variable or returns fallback.
func GetEnvInt(key string, fallback int) int {
	val := os.Getenv(key)
	if val == "" {
		return fallback
	}
	parsed, err := strconv.Atoi(val)
	if err != nil {
		return fallback
	}
	return parsed
}

// RespondJSON writes a standardized success API response.
func RespondJSON(c *gin.Context, status int, message string, data interface{}) {
	c.JSON(status, models.APIResponse{
		Success: true,
		Message: message,
		Data:    data,
	})
}

// RespondError writes a standardized error API response.
func RespondError(c *gin.Context, status int, message string) {
	c.JSON(status, models.APIResponse{
		Success: false,
		Message: message,
	})
}

// ParseUintParam parses a positive uint path parameter from Gin context.
func ParseUintParam(c *gin.Context, name string) (uint, error) {
	raw := c.Param(name)
	id, err := strconv.ParseUint(raw, 10, 64)
	if err != nil || id == 0 {
		return 0, strconv.ErrSyntax
	}
	return uint(id), nil
}

// Slugify converts a title into a URL-friendly lowercase slug.
func Slugify(input string) string {
	s := strings.ToLower(strings.TrimSpace(input))
	s = nonAlnumRegex.ReplaceAllString(s, "-")
	return strings.Trim(s, "-")
}

