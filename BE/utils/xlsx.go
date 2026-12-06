package utils

import (
	"archive/zip"
	"bytes"
	"encoding/xml"
	"fmt"
	"io"
	"strconv"
	"strings"
)

type xlsxSST struct {
	Items []struct {
		T string `xml:"t"`
		R []struct {
			T string `xml:"t"`
		} `xml:"r"`
	} `xml:"si"`
}

type xlsxWorksheet struct {
	SheetData struct {
		Rows []struct {
			R     int `xml:"r,attr"`
			Cells []struct {
				Ref   string `xml:"r,attr"`
				Type  string `xml:"t,attr"`
				Value string `xml:"v"`
				IS    struct {
					T string `xml:"t"`
				} `xml:"is"`
			} `xml:"c"`
		} `xml:"row"`
	} `xml:"sheetData"`
}

func colLettersToIndex(ref string) int {
	col := 0
	for i := 0; i < len(ref); i++ {
		ch := ref[i]
		if ch >= 'A' && ch <= 'Z' {
			col = col*26 + int(ch-'A'+1)
		} else if ch >= 'a' && ch <= 'z' {
			col = col*26 + int(ch-'a'+1)
		} else {
			break
		}
	}
	return col - 1
}

// ParseXLSXRows parses the first worksheet of an .xlsx binary into a 2D slice of cell strings.
func ParseXLSXRows(data []byte) ([][]string, error) {
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, fmt.Errorf("invalid xlsx archive: %w", err)
	}

	files := make(map[string]*zip.File, len(zr.File))
	for _, f := range zr.File {
		files[f.Name] = f
	}

	readFile := func(name string) ([]byte, error) {
		f, ok := files[name]
		if !ok {
			return nil, fmt.Errorf("missing %s in xlsx", name)
		}
		rc, err := f.Open()
		if err != nil {
			return nil, err
		}
		defer rc.Close()
		return io.ReadAll(rc)
	}

	var sharedStrings []string
	if _, ok := files["xl/sharedStrings.xml"]; ok {
		rawSST, err := readFile("xl/sharedStrings.xml")
		if err != nil {
			return nil, err
		}
		var sst xlsxSST
		if err := xml.Unmarshal(rawSST, &sst); err != nil {
			return nil, fmt.Errorf("parse sharedStrings: %w", err)
		}
		sharedStrings = make([]string, len(sst.Items))
		for i, si := range sst.Items {
			if si.T != "" {
				sharedStrings[i] = si.T
			} else if len(si.R) > 0 {
				var sb strings.Builder
				for _, run := range si.R {
					sb.WriteString(run.T)
				}
				sharedStrings[i] = sb.String()
			}
		}
	}

	sheetBytes, err := readFile("xl/worksheets/sheet1.xml")
	if err != nil {
		return nil, err
	}

	var ws xlsxWorksheet
	if err := xml.Unmarshal(sheetBytes, &ws); err != nil {
		return nil, fmt.Errorf("parse sheet1: %w", err)
	}

	rows := make([][]string, 0, len(ws.SheetData.Rows))
	for _, r := range ws.SheetData.Rows {
		maxCol := 0
		for _, c := range r.Cells {
			idx := colLettersToIndex(c.Ref)
			if idx > maxCol {
				maxCol = idx
			}
		}
		rowVals := make([]string, maxCol+1)
		for _, c := range r.Cells {
			idx := colLettersToIndex(c.Ref)
			if idx < 0 || idx >= len(rowVals) {
				continue
			}
			val := strings.TrimSpace(c.Value)
			switch c.Type {
			case "s":
				sIdx, convErr := strconv.Atoi(val)
				if convErr == nil && sIdx >= 0 && sIdx < len(sharedStrings) {
					val = strings.TrimSpace(sharedStrings[sIdx])
				}
			case "inlineStr":
				val = strings.TrimSpace(c.IS.T)
			}
			rowVals[idx] = val
		}
		rows = append(rows, rowVals)
	}

	return rows, nil
}

