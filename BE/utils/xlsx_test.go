package utils

import (
	"os"
	"path/filepath"
	"testing"
)

func TestParseXLSXRows_TemplateImportSoal(t *testing.T) {
	path := filepath.Join("..", "..", "templateImportSoal.xlsx")
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("failed to read templateImportSoal.xlsx: %v", err)
	}

	rows, err := ParseXLSXRows(data)
	if err != nil {
		t.Fatalf("ParseXLSXRows failed: %v", err)
	}
	if len(rows) < 2 {
		t.Fatalf("expected at least 2 rows, got %d", len(rows))
	}
	if rows[0][0] != "no" || rows[0][1] != "Sub-Kategori" || rows[0][2] != "Pertanyaan Gambar (Opsional)" || rows[0][3] != "Pertanyaan" {
		t.Fatalf("unexpected header row: %+v", rows[0])
	}
	if rows[1][1] != "TWK" || rows[1][7] != "tidak" || rows[1][9] != "5" {
		t.Fatalf("unexpected sample row: %+v", rows[1])
	}
}

