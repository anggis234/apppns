package utils

import (
	"math"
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

// NormalizePagination clamps page (>= 1) and limit (1..100, defaulting to defaultLimit).
func NormalizePagination(page, limit, defaultLimit int) (int, int) {
	if defaultLimit <= 0 || defaultLimit > 100 {
		defaultLimit = 20
	}
	if page <= 0 {
		page = 1
	}
	if limit <= 0 || limit > 100 {
		limit = defaultLimit
	}
	return page, limit
}

// ParsePaginationParams reads page and limit query parameters with safe bounds.
func ParsePaginationParams(c *gin.Context, defaultLimit int) (int, int) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", strconv.Itoa(defaultLimit)))
	return NormalizePagination(page, limit, defaultLimit)
}

// BuildPaginatedResponse constructs a standardized PaginatedResponse.
func BuildPaginatedResponse(items interface{}, page, limit int, total int64) models.PaginatedResponse {
	page, limit = NormalizePagination(page, limit, limit)
	totalPages := 0
	if total > 0 {
		totalPages = int(math.Ceil(float64(total) / float64(limit)))
	}
	return models.PaginatedResponse{
		Items:      items,
		Page:       page,
		Limit:      limit,
		TotalItems: total,
		TotalPages: totalPages,
	}
}

// PaginateSlice slices an in-memory slice into a standardized PaginatedResponse.
func PaginateSlice[T any](all []T, page, limit int) models.PaginatedResponse {
	page, limit = NormalizePagination(page, limit, limit)
	total := int64(len(all))
	start := (page - 1) * limit
	if start >= len(all) {
		return BuildPaginatedResponse([]T{}, page, limit, total)
	}
	end := start + limit
	if end > len(all) {
		end = len(all)
	}
	return BuildPaginatedResponse(all[start:end], page, limit, total)
}

