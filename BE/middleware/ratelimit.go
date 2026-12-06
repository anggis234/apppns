package middleware

import (
	"fmt"
	"net/http"
	"sync"
	"time"

	"apppns-be/utils"
	"github.com/gin-gonic/gin"
)

type rateLimitEntry struct {
	count     int
	expiresAt time.Time
}

// RateLimitByIP limits requests per client IP within the specified time window.
func RateLimitByIP(maxRequests int, window time.Duration) gin.HandlerFunc {
	var (
		mu      sync.Mutex
		entries = make(map[string]rateLimitEntry)
	)

	// Periodically purge expired entries to prevent unbounded memory growth.
	go func() {
		ticker := time.NewTicker(window)
		defer ticker.Stop()
		for range ticker.C {
			now := time.Now()
			mu.Lock()
			for ip, entry := range entries {
				if now.After(entry.expiresAt) {
					delete(entries, ip)
				}
			}
			mu.Unlock()
		}
	}()

	return func(c *gin.Context) {
		ip := c.ClientIP()
		now := time.Now()

		mu.Lock()
		entry, exists := entries[ip]
		if !exists || now.After(entry.expiresAt) {
			entries[ip] = rateLimitEntry{
				count:     1,
				expiresAt: now.Add(window),
			}
			mu.Unlock()
			c.Next()
			return
		}

		if entry.count >= maxRequests {
			retryAfter := int(time.Until(entry.expiresAt).Seconds())
			if retryAfter < 1 {
				retryAfter = 1
			}
			mu.Unlock()

			c.Header("Retry-After", fmt.Sprintf("%d", retryAfter))
			utils.RespondError(
				c,
				http.StatusTooManyRequests,
				"terlalu banyak percobaan, silakan coba lagi beberapa saat",
			)
			c.Abort()
			return
		}

		entry.count++
		entries[ip] = entry
		mu.Unlock()
		c.Next()
	}
}

