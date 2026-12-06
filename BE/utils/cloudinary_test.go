package utils

import "testing"

func TestBuildCloudinarySignature(t *testing.T) {
	sig := BuildCloudinarySignature(map[string]string{
		"folder":    "jadinegri/questions",
		"timestamp": "1700000000",
	}, "testsecret")
	if len(sig) != 40 {
		t.Fatalf("expected 40-char SHA1 hex signature, got %d (%s)", len(sig), sig)
	}
}

