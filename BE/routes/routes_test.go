package routes

import (
	"net/http"
	"net/http/httptest"
	"strings"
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

func TestSitemapXMLRoute(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r, _, _, _ := SetUpRouter(config.Config{
		AppEnv:    "test",
		JWTSecret: "test-secret",
		AppURL:    "https://ayonegri.site",
	}, nil, nil)

	req := httptest.NewRequest(http.MethodGet, "/sitemap.xml", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /sitemap.xml, got %d", rec.Code)
	}
	body := rec.Body.String()
	for _, want := range []string{
		"https://ayonegri.site/",
		"https://ayonegri.site/program",
		"https://ayonegri.site/materi",
		"https://ayonegri.site/artikel",
	} {
		if !strings.Contains(body, want) {
			t.Fatalf("expected sitemap.xml to contain %q, got:\n%s", want, body)
		}
	}
}

