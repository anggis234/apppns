package utils

import (
	"bytes"
	"crypto/sha1"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

type CloudinaryConfig struct {
	CloudName string
	APIKey    string
	APISecret string
	Folder    string
}

type cloudinaryUploadResponse struct {
	SecureURL string `json:"secure_url"`
	Error     *struct {
		Message string `json:"message"`
	} `json:"error,omitempty"`
}

// BuildCloudinarySignature generates the SHA-1 signature required by Cloudinary signed uploads.
func BuildCloudinarySignature(params map[string]string, apiSecret string) string {
	keys := make([]string, 0, len(params))
	for k, v := range params {
		if v != "" {
			keys = append(keys, k)
		}
	}
	sort.Strings(keys)

	parts := make([]string, 0, len(keys))
	for _, k := range keys {
		parts = append(parts, fmt.Sprintf("%s=%s", k, params[k]))
	}
	payload := strings.Join(parts, "&") + apiSecret
	sum := sha1.Sum([]byte(payload))
	return fmt.Sprintf("%x", sum)
}

// UploadToCloudinary uploads an in-memory file directly to Cloudinary and returns its secure_url.
func UploadToCloudinary(cfg CloudinaryConfig, fileName string, fileBytes []byte) (string, error) {
	if cfg.CloudName == "" || cfg.APIKey == "" || cfg.APISecret == "" {
		return "", fmt.Errorf("konfigurasi Cloudinary belum lengkap di environment")
	}

	timestamp := strconv.FormatInt(time.Now().Unix(), 10)
	signParams := map[string]string{
		"timestamp": timestamp,
	}
	if cfg.Folder != "" {
		signParams["folder"] = cfg.Folder
	}
	signature := BuildCloudinarySignature(signParams, cfg.APISecret)

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)

	part, err := writer.CreateFormFile("file", fileName)
	if err != nil {
		return "", err
	}
	if _, err := part.Write(fileBytes); err != nil {
		return "", err
	}

	_ = writer.WriteField("api_key", cfg.APIKey)
	_ = writer.WriteField("timestamp", timestamp)
	_ = writer.WriteField("signature", signature)
	if cfg.Folder != "" {
		_ = writer.WriteField("folder", cfg.Folder)
	}
	if err := writer.Close(); err != nil {
		return "", err
	}

	endpoint := fmt.Sprintf("https://api.cloudinary.com/v1_1/%s/image/upload", cfg.CloudName)
	req, err := http.NewRequest(http.MethodPost, endpoint, &body)
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", writer.FormDataContentType())

	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("gagal menghubungi Cloudinary: %w", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}

	var parsed cloudinaryUploadResponse
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return "", fmt.Errorf("respons Cloudinary tidak valid: %w", err)
	}
	if parsed.Error != nil {
		return "", fmt.Errorf("cloudinary error: %s", parsed.Error.Message)
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 || parsed.SecureURL == "" {
		return "", fmt.Errorf("upload Cloudinary gagal (status %d)", resp.StatusCode)
	}

	return parsed.SecureURL, nil
}

