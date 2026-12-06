package middleware

import (
	"net/http"
	"strings"

	"apppns-be/models"
	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

const (
	ContextUserIDKey = "user_id"
	ContextRoleKey   = "role"
)

// AuthRequired validates the Bearer JWT token and stores user_id and role in Gin context.
func AuthRequired(jwtSecret string) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			utils.RespondError(c, http.StatusUnauthorized, "missing authorization header")
			c.Abort()
			return
		}

		parts := strings.SplitN(authHeader, " ", 2)
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || strings.TrimSpace(parts[1]) == "" {
			utils.RespondError(c, http.StatusUnauthorized, "invalid authorization header format")
			c.Abort()
			return
		}

		claims, err := utils.ParseToken(parts[1], jwtSecret)
		if err != nil {
			utils.RespondError(c, http.StatusUnauthorized, "invalid or expired token")
			c.Abort()
			return
		}

		c.Set(ContextUserIDKey, claims.UserID)
		c.Set(ContextRoleKey, claims.Role)
		c.Next()
	}
}

// RoleRequired enforces that the authenticated user has one of the allowed roles.
func RoleRequired(allowedRoles ...string) gin.HandlerFunc {
	allowed := make(map[string]struct{}, len(allowedRoles))
	for _, r := range allowedRoles {
		allowed[r] = struct{}{}
	}

	return func(c *gin.Context) {
		roleVal, exists := c.Get(ContextRoleKey)
		if !exists {
			utils.RespondError(c, http.StatusForbidden, "role not found in token")
			c.Abort()
			return
		}

		role, _ := roleVal.(string)
		if _, ok := allowed[role]; !ok {
			utils.RespondError(c, http.StatusForbidden, "insufficient permissions")
			c.Abort()
			return
		}

		c.Next()
	}
}

// RoleAdmin restricts access to admin users only.
func RoleAdmin() gin.HandlerFunc {
	return RoleRequired(models.RoleAdmin)
}

// RoleParticipant restricts access to participant users (or admin if needed; strict participant per PRD).
func RoleParticipant() gin.HandlerFunc {
	return RoleRequired(models.RoleParticipant)
}

// CurrentUserID extracts the authenticated user ID from Gin context.
func CurrentUserID(c *gin.Context) uint {
	val, _ := c.Get(ContextUserIDKey)
	id, _ := val.(uint)
	return id
}

