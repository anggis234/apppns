package service

import (
	"testing"

	"apppns-be/models"
)

func uintPtr(v uint) *uint {
	return &v
}

func TestCalculateOptionEarnedScore(t *testing.T) {
	tests := []struct {
		name        string
		opt         models.QuestionOption
		scoringType string
		want        int
	}{
		{
			name:        "explicit score weight overrides default",
			opt:         models.QuestionOption{IsCorrect: false, ScoreWeight: 4},
			scoringType: models.ScoringSKDCPNS,
			want:        4,
		},
		{
			name:        "skd_cpns correct without explicit weight gives 5",
			opt:         models.QuestionOption{IsCorrect: true, ScoreWeight: 0},
			scoringType: models.ScoringSKDCPNS,
			want:        5,
		},
		{
			name:        "standard correct without explicit weight gives 1",
			opt:         models.QuestionOption{IsCorrect: true, ScoreWeight: 0},
			scoringType: models.ScoringStandard,
			want:        1,
		},
		{
			name:        "wrong answer with zero weight gives 0",
			opt:         models.QuestionOption{IsCorrect: false, ScoreWeight: 0},
			scoringType: models.ScoringSKDCPNS,
			want:        0,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := calculateOptionEarnedScore(tc.opt, tc.scoringType)
			if got != tc.want {
				t.Fatalf("calculateOptionEarnedScore() = %d, want %d", got, tc.want)
			}
		})
	}
}

func TestBuildExamResultBreakdown_SKDCPNS(t *testing.T) {
	questions := []models.Question{
		{
			ID:          1,
			SubCategory: "twk",
			OrderNumber: 1,
			Options: []models.QuestionOption{
				{ID: 11, QuestionID: 1, OptionLabel: "A", IsCorrect: false, ScoreWeight: 0},
				{ID: 12, QuestionID: 1, OptionLabel: "B", IsCorrect: true, ScoreWeight: 0}, // 5 via skd_cpns fallback
			},
		},
		{
			ID:          2,
			SubCategory: "TIU",
			OrderNumber: 2,
			Options: []models.QuestionOption{
				{ID: 21, QuestionID: 2, OptionLabel: "A", IsCorrect: true, ScoreWeight: 5},
				{ID: 22, QuestionID: 2, OptionLabel: "B", IsCorrect: false, ScoreWeight: 0},
			},
		},
		{
			ID:          3,
			SubCategory: "TKP",
			OrderNumber: 3,
			Options: []models.QuestionOption{
				{ID: 31, QuestionID: 3, OptionLabel: "A", IsCorrect: true, ScoreWeight: 5},
				{ID: 32, QuestionID: 3, OptionLabel: "B", IsCorrect: false, ScoreWeight: 4},
			},
		},
		{
			ID:          4,
			SubCategory: "TKP",
			OrderNumber: 4,
			Options: []models.QuestionOption{
				{ID: 41, QuestionID: 4, OptionLabel: "A", IsCorrect: true, ScoreWeight: 5},
				{ID: 42, QuestionID: 4, OptionLabel: "B", IsCorrect: false, ScoreWeight: 3},
			},
		},
	}

	// Answer Q1 (TWK) right (+5), Q2 (TIU) wrong (0), Q3 (TKP) weight 4 (+4), Q4 (TKP) unanswered (0)
	answers := []models.UserAnswer{
		{QuestionID: 1, SelectedOptionID: uintPtr(12)},
		{QuestionID: 2, SelectedOptionID: uintPtr(22)},
		{QuestionID: 3, SelectedOptionID: uintPtr(32)},
	}

	resultQs, totalScore, maxTotalScore, subtestScores, subtestDetails := buildExamResultBreakdown(
		questions,
		answers,
		models.ScoringSKDCPNS,
	)

	if len(resultQs) != 4 {
		t.Fatalf("expected 4 result questions, got %d", len(resultQs))
	}
	if resultQs[0].EarnedScore != 5 {
		t.Fatalf("expected Q1 earned_score = 5, got %d", resultQs[0].EarnedScore)
	}
	if resultQs[1].EarnedScore != 0 {
		t.Fatalf("expected Q2 earned_score = 0, got %d", resultQs[1].EarnedScore)
	}
	if resultQs[2].EarnedScore != 4 {
		t.Fatalf("expected Q3 earned_score = 4, got %d", resultQs[2].EarnedScore)
	}

	// Total score must equal sum of sub-babs: TWK (5) + TIU (0) + TKP (4) = 9
	if totalScore != 9 {
		t.Fatalf("expected totalScore = 9, got %v", totalScore)
	}
	if maxTotalScore != 20 {
		t.Fatalf("expected maxTotalScore = 20, got %d", maxTotalScore)
	}

	// Canonical order: TWK, TIU, TKP
	if len(subtestDetails) != 3 {
		t.Fatalf("expected 3 subtest details, got %d", len(subtestDetails))
	}
	if subtestDetails[0].SubCategory != "TWK" || subtestDetails[0].Score != 5 || subtestDetails[0].CorrectCount != 1 {
		t.Fatalf("unexpected TWK detail: %+v", subtestDetails[0])
	}
	if subtestDetails[1].SubCategory != "TIU" || subtestDetails[1].Score != 0 || subtestDetails[1].AnsweredCount != 1 {
		t.Fatalf("unexpected TIU detail: %+v", subtestDetails[1])
	}
	if subtestDetails[2].SubCategory != "TKP" || subtestDetails[2].Score != 4 || subtestDetails[2].MaxScore != 10 || subtestDetails[2].TotalQuestions != 2 {
		t.Fatalf("unexpected TKP detail: %+v", subtestDetails[2])
	}

	if passed, ok := subtestScores["is_passed"].(bool); !ok || passed {
		t.Fatalf("expected is_passed = false, got %v", subtestScores["is_passed"])
	}
	if subtestScores["TIU"] != 0 {
		t.Fatalf("expected TIU in subtestScores even with 0 points, got %v", subtestScores["TIU"])
	}
}
