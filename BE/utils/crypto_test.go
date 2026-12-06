package utils

import "testing"

func TestEncryptDecryptSecret(t *testing.T) {
	key, err := GenerateMasterKey()
	if err != nil {
		t.Fatalf("GenerateMasterKey failed: %v", err)
	}

	secret := "super-strong-jwt-secret-2026!"
	enc, err := EncryptSecret(secret, key)
	if err != nil {
		t.Fatalf("EncryptSecret failed: %v", err)
	}
	if enc == secret {
		t.Fatalf("expected encrypted output, got plaintext")
	}

	dec, err := DecryptSecret(enc, key)
	if err != nil {
		t.Fatalf("DecryptSecret failed: %v", err)
	}
	if dec != secret {
		t.Fatalf("expected %q, got %q", secret, dec)
	}

	plain, err := DecryptSecret("plain-value", "")
	if err != nil || plain != "plain-value" {
		t.Fatalf("expected plaintext passthrough, got %q (%v)", plain, err)
	}
}

