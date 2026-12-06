package utils

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"io"
	"log"
	"os"
	"strings"
)

const encPrefix = "ENC[v1:"
const encSuffix = "]"

// GenerateMasterKey generates a random 32-byte AES-256 key encoded as hex.
func GenerateMasterKey() (string, error) {
	key := make([]byte, 32)
	if _, err := io.ReadFull(rand.Reader, key); err != nil {
		return "", err
	}
	return hex.EncodeToString(key), nil
}

// LoadMasterKey resolves the 32-byte hex master key from ENV_MASTER_KEY or ENV_MASTER_KEY_FILE (.env.key).
func LoadMasterKey() string {
	if k := strings.TrimSpace(os.Getenv("ENV_MASTER_KEY")); k != "" {
		return k
	}
	keyFile := strings.TrimSpace(os.Getenv("ENV_MASTER_KEY_FILE"))
	if keyFile == "" {
		keyFile = ".env.key"
	}
	data, err := os.ReadFile(keyFile)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(data))
}

func decodeMasterKey(masterKeyHex string) ([]byte, error) {
	key, err := hex.DecodeString(strings.TrimSpace(masterKeyHex))
	if err != nil {
		return nil, fmt.Errorf("invalid ENV_MASTER_KEY hex: %w", err)
	}
	if len(key) != 32 {
		return nil, fmt.Errorf("ENV_MASTER_KEY must be 32 bytes (64 hex chars), got %d bytes", len(key))
	}
	return key, nil
}

// EncryptSecret encrypts plaintext using AES-256-GCM and returns ENC[v1:<base64>].
func EncryptSecret(plaintext, masterKeyHex string) (string, error) {
	key, err := decodeMasterKey(masterKeyHex)
	if err != nil {
		return "", err
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}

	ciphertext := gcm.Seal(nonce, nonce, []byte(plaintext), nil)
	return encPrefix + base64.StdEncoding.EncodeToString(ciphertext) + encSuffix, nil
}

// DecryptSecret decrypts ENC[v1:<base64>] values using AES-256-GCM.
// Plaintext values without the ENC[v1: prefix are returned as-is.
func DecryptSecret(value, masterKeyHex string) (string, error) {
	trimmed := strings.TrimSpace(value)
	if !strings.HasPrefix(trimmed, encPrefix) || !strings.HasSuffix(trimmed, encSuffix) {
		return value, nil
	}

	if masterKeyHex == "" {
		return "", fmt.Errorf("encrypted secret found but ENV_MASTER_KEY / .env.key is missing")
	}
	key, err := decodeMasterKey(masterKeyHex)
	if err != nil {
		return "", err
	}

	encoded := strings.TrimSuffix(strings.TrimPrefix(trimmed, encPrefix), encSuffix)
	raw, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		return "", fmt.Errorf("invalid base64 encrypted secret: %w", err)
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	if len(raw) < gcm.NonceSize() {
		return "", fmt.Errorf("encrypted secret payload too short")
	}

	nonce, ciphertext := raw[:gcm.NonceSize()], raw[gcm.NonceSize():]
	plaintext, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return "", fmt.Errorf("failed to decrypt secret: %w", err)
	}
	return string(plaintext), nil
}

// ResolveSecret decrypts an env secret if encrypted, or exits fatally if decryption fails.
func ResolveSecret(name, value, masterKeyHex string) string {
	decrypted, err := DecryptSecret(value, masterKeyHex)
	if err != nil {
		log.Fatalf("fatal: cannot decrypt %s: %v", name, err)
	}
	return decrypted
}

