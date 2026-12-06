package routes

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"apppns-be/config"
	"github.com/gin-gonic/gin"
)

func TestSetUpRouterNoPanic(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r, _, _, _ := SetUpRouter(config.Config{AppEnv: "test", JWTSecret: "test-secret"}, nil, nil)

	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /health, got %d", rec.Code)
	}
}

