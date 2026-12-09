package controller

import (
	"encoding/xml"
	"net/http"
	"strings"
	"time"

	"apppns-be/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type sitemapURLSet struct {
	XMLName xml.Name     `xml:"urlset"`
	Xmlns   string       `xml:"xmlns,attr"`
	URLs    []sitemapURL `xml:"url"`
}

type sitemapURL struct {
	Loc        string `xml:"loc"`
	LastMod    string `xml:"lastmod,omitempty"`
	ChangeFreq string `xml:"changefreq,omitempty"`
	Priority   string `xml:"priority,omitempty"`
}

// SitemapController serves a dynamic XML sitemap for search engines.
type SitemapController struct {
	db     *gorm.DB
	appURL string
}

// NewSitemapController creates a new SitemapController.
func NewSitemapController(db *gorm.DB, appURL string) *SitemapController {
	return &SitemapController{db: db, appURL: strings.TrimRight(strings.TrimSpace(appURL), "/")}
}

func (ctrl *SitemapController) resolveBaseURL(c *gin.Context) string {
	if ctrl.appURL != "" && !strings.Contains(ctrl.appURL, "localhost") && !strings.Contains(ctrl.appURL, "127.0.0.1") {
		return ctrl.appURL
	}
	host := strings.TrimSpace(c.Request.Host)
	if host != "" && !strings.Contains(host, "localhost") && !strings.Contains(host, "127.0.0.1") {
		scheme := "https"
		if proto := c.GetHeader("X-Forwarded-Proto"); proto != "" {
			scheme = proto
		}
		return scheme + "://" + host
	}
	if ctrl.appURL != "" {
		return ctrl.appURL
	}
	return "https://ayonegri.site"
}

// SitemapXML generates /sitemap.xml dynamically from published packages, materials, and articles.
func (ctrl *SitemapController) SitemapXML(c *gin.Context) {
	baseURL := ctrl.resolveBaseURL(c)

	urls := []sitemapURL{
		{Loc: baseURL + "/", ChangeFreq: "daily", Priority: "1.0"},
		{Loc: baseURL + "/program", ChangeFreq: "daily", Priority: "0.9"},
		{Loc: baseURL + "/materi", ChangeFreq: "daily", Priority: "0.9"},
		{Loc: baseURL + "/artikel", ChangeFreq: "daily", Priority: "0.8"},
	}

	if ctrl.db != nil {
		var packages []models.TryoutPackage
		if err := ctrl.db.Select("slug, created_at").
			Where("status = ?", models.PackagePublished).
			Order("created_at DESC").
			Find(&packages).Error; err == nil {
			for _, pkg := range packages {
				if pkg.Slug == "" {
					continue
				}
				urls = append(urls, sitemapURL{
					Loc:        baseURL + "/program/" + pkg.Slug,
					LastMod:    pkg.CreatedAt.UTC().Format(time.DateOnly),
					ChangeFreq: "weekly",
					Priority:   "0.8",
				})
			}
		}

		var materials []models.StudyMaterial
		if err := ctrl.db.Select("slug, updated_at, created_at").
			Where("status = ?", models.MaterialPublished).
			Order("created_at DESC").
			Find(&materials).Error; err == nil {
			for _, mat := range materials {
				if mat.Slug == "" {
					continue
				}
				lastMod := mat.UpdatedAt
				if lastMod.IsZero() {
					lastMod = mat.CreatedAt
				}
				urls = append(urls, sitemapURL{
					Loc:        baseURL + "/materi/" + mat.Slug,
					LastMod:    lastMod.UTC().Format(time.DateOnly),
					ChangeFreq: "weekly",
					Priority:   "0.8",
				})
			}
		}

		var articles []models.Announcement
		if err := ctrl.db.Select("slug, created_at").
			Where("status = ?", models.AnnouncementPublished).
			Order("created_at DESC").
			Find(&articles).Error; err == nil {
			for _, art := range articles {
				if art.Slug == "" {
					continue
				}
				urls = append(urls, sitemapURL{
					Loc:        baseURL + "/artikel/" + art.Slug,
					LastMod:    art.CreatedAt.UTC().Format(time.DateOnly),
					ChangeFreq: "weekly",
					Priority:   "0.7",
				})
			}
		}
	}

	payload := sitemapURLSet{
		Xmlns: "http://www.sitemaps.org/schemas/sitemap/0.9",
		URLs:  urls,
	}

	raw, err := xml.MarshalIndent(payload, "", "  ")
	if err != nil {
		c.String(http.StatusInternalServerError, "failed to generate sitemap")
		return
	}

	c.Data(http.StatusOK, "application/xml; charset=utf-8", append([]byte(xml.Header), raw...))
}
