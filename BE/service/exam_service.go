package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"sort"
	"strconv"
	"strings"
	"time"

	"apppns-be/models"
	"github.com/redis/go-redis/v9"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

const (
	redisBufferDuration = 15 * time.Minute
	pausedBufferTTL     = 7 * 24 * time.Hour
	networkGracePeriod  = 5 * time.Second
)

// ExamService manages exam lifecycle, real-time Redis answer storage, SKD/standard scoring, and auto-submit.
type ExamService struct {
	db  *gorm.DB
	rdb *redis.Client
}

// NewExamService creates a new ExamService.
func NewExamService(db *gorm.DB, rdb *redis.Client) *ExamService {
	return &ExamService{db: db, rdb: rdb}
}

func examSessionKey(attemptID uint) string {
	return fmt.Sprintf("exam_session:%d", attemptID)
}

func examAnswersKey(attemptID uint) string {
	return fmt.Sprintf("exam_answers:%d", attemptID)
}

// StartOrResumeExam starts a new exam attempt or resumes an active unexpired attempt.
func (s *ExamService) StartOrResumeExam(ctx context.Context, userID, enrollmentID uint) (*models.ExamAttempt, error) {
	var enrollment models.Enrollment
	if err := s.db.Preload("Package").First(&enrollment, enrollmentID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	if enrollment.UserID != userID {
		return nil, ErrForbidden
	}
	if enrollment.Status != models.EnrollmentActive {
		return nil, fmt.Errorf("%w: enrollment is %s", ErrForbidden, enrollment.Status)
	}
	now := time.Now().UTC()
	if enrollment.ExpiredAt != nil && now.After(*enrollment.ExpiredAt) {
		return nil, fmt.Errorf("%w: enrollment access has expired", ErrForbidden)
	}
	if enrollment.Package == nil || enrollment.Package.Status != models.PackagePublished {
		return nil, fmt.Errorf("%w: tryout package is not available", ErrBadRequest)
	}

	var activeAttempt models.ExamAttempt
	err := s.db.Where("enrollment_id = ? AND status IN ?", enrollmentID, []string{models.AttemptInProgress, models.AttemptPaused}).
		Order("id DESC").
		First(&activeAttempt).Error
	if err == nil {
		if activeAttempt.Status == models.AttemptPaused {
			if err := s.ensureRedisSession(ctx, activeAttempt, userID, enrollment.PackageID); err != nil {
				return nil, err
			}
			return &activeAttempt, nil
		}
		if now.Before(activeAttempt.ExpiresAt) {
			if err := s.ensureRedisSession(ctx, activeAttempt, userID, enrollment.PackageID); err != nil {
				return nil, err
			}
			return &activeAttempt, nil
		}
		if _, submitErr := s.SubmitExam(ctx, userID, activeAttempt.ID, true); submitErr != nil {
			return nil, submitErr
		}
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	if !enrollment.Package.IsRetakeAllowed {
		var completedCount int64
		if err := s.db.Model(&models.ExamAttempt{}).
			Where("enrollment_id = ? AND status = ?", enrollmentID, models.AttemptCompleted).
			Count(&completedCount).Error; err != nil {
			return nil, err
		}
		if completedCount > 0 {
			return nil, fmt.Errorf("%w: retake is not allowed for this package", ErrForbidden)
		}
	}

	duration := enrollment.Package.DurationMinutes
	if duration <= 0 {
		duration = 100
	}

	attempt := models.ExamAttempt{
		EnrollmentID:  enrollmentID,
		StartedAt:     now,
		ExpiresAt:     now.Add(time.Duration(duration) * time.Minute),
		Status:        models.AttemptInProgress,
		SubtestScores: datatypes.JSON([]byte(`{}`)),
	}
	if err := s.db.Create(&attempt).Error; err != nil {
		return nil, err
	}

	if err := s.ensureRedisSession(ctx, attempt, userID, enrollment.PackageID); err != nil {
		return nil, err
	}

	return &attempt, nil
}

func (s *ExamService) ensureRedisSession(ctx context.Context, attempt models.ExamAttempt, userID, packageID uint) error {
	ttl := time.Until(attempt.ExpiresAt) + redisBufferDuration
	if attempt.Status == models.AttemptPaused {
		ttl = pausedBufferTTL
	} else if ttl <= 0 {
		ttl = redisBufferDuration
	}

	session := models.RedisExamSession{
		AttemptID: attempt.ID,
		UserID:    userID,
		PackageID: packageID,
		StartedAt: attempt.StartedAt.Unix(),
		ExpiresAt: attempt.ExpiresAt.Unix(),
		Status:    attempt.Status,
	}
	payload, err := json.Marshal(session)
	if err != nil {
		return err
	}

	pipe := s.rdb.Pipeline()
	pipe.Set(ctx, examSessionKey(attempt.ID), payload, ttl)
	pipe.Expire(ctx, examAnswersKey(attempt.ID), ttl)
	_, err = pipe.Exec(ctx)
	return err
}

// SyncExam returns masked questions, saved answers from Redis, and remaining server seconds.
func (s *ExamService) SyncExam(ctx context.Context, userID, attemptID uint) (*models.ExamSyncResponse, error) {
	attempt, err := s.loadOwnedAttempt(attemptID, userID)
	if err != nil {
		return nil, err
	}
	if attempt.Status != models.AttemptInProgress && attempt.Status != models.AttemptPaused {
		return nil, ErrExamCompleted
	}

	now := time.Now().UTC()
	var remaining int64
	if attempt.Status == models.AttemptPaused {
		remaining = attempt.RemainingSeconds
		if remaining < 0 {
			remaining = 0
		}
		if err := s.ensureRedisSession(ctx, *attempt, userID, attempt.Enrollment.PackageID); err != nil {
			return nil, err
		}
	} else {
		if now.After(attempt.ExpiresAt) {
			_, _ = s.SubmitExam(ctx, userID, attemptID, true)
			return nil, ErrExamExpired
		}
		remaining = int64(attempt.ExpiresAt.Sub(now).Seconds())
		if remaining < 0 {
			remaining = 0
		}
	}

	var questions []models.Question
	if err := s.db.Preload("Options", func(db *gorm.DB) *gorm.DB {
		return db.Order("option_label ASC")
	}).Where("package_id = ?", attempt.Enrollment.PackageID).
		Order("order_number ASC").
		Find(&questions).Error; err != nil {
		return nil, err
	}

	maskedQuestions := make([]models.ExamQuestionPublicDTO, 0, len(questions))
	for _, q := range questions {
		opts := make([]models.ExamOptionPublicDTO, 0, len(q.Options))
		for _, o := range q.Options {
			opts = append(opts, models.ExamOptionPublicDTO{
				ID:          o.ID,
				OptionLabel: o.OptionLabel,
				OptionText:  o.OptionText,
				ImageURL:    o.ImageURL,
			})
		}
		maskedQuestions = append(maskedQuestions, models.ExamQuestionPublicDTO{
			ID:           q.ID,
			SubCategory:  q.SubCategory,
			QuestionText: q.QuestionText,
			ImageURL:     q.ImageURL,
			ImageCaption: q.ImageCaption,
			OrderNumber:  q.OrderNumber,
			Options:      opts,
		})
	}

	rawAnswers, err := s.rdb.HGetAll(ctx, examAnswersKey(attemptID)).Result()
	if err != nil {
		return nil, err
	}

	savedAnswers := make(map[string]models.RedisAnswerValue, len(rawAnswers))
	for qID, valStr := range rawAnswers {
		var val models.RedisAnswerValue
		if jsonErr := json.Unmarshal([]byte(valStr), &val); jsonErr == nil {
			savedAnswers[qID] = val
		}
	}

	return &models.ExamSyncResponse{
		AttemptID:        attempt.ID,
		PackageID:        attempt.Enrollment.PackageID,
		Status:           attempt.Status,
		StartedAt:        attempt.StartedAt,
		ExpiresAt:        attempt.ExpiresAt,
		RemainingSeconds: remaining,
		Questions:        maskedQuestions,
		SavedAnswers:     savedAnswers,
	}, nil
}

// PauseExam freezes the exam countdown timer and persists remaining_seconds so the participant can resume later.
func (s *ExamService) PauseExam(ctx context.Context, userID, attemptID uint) (*models.ExamAttempt, error) {
	attempt, err := s.loadOwnedAttempt(attemptID, userID)
	if err != nil {
		return nil, err
	}
	if attempt.Status == models.AttemptPaused {
		return attempt, nil
	}
	if attempt.Status != models.AttemptInProgress {
		return nil, ErrExamCompleted
	}

	now := time.Now().UTC()
	remaining := int64(attempt.ExpiresAt.Sub(now).Seconds())
	if remaining <= 0 {
		if _, submitErr := s.SubmitExam(ctx, userID, attemptID, true); submitErr != nil {
			return nil, submitErr
		}
		return nil, ErrExamExpired
	}

	if err := s.db.Model(attempt).Updates(map[string]interface{}{
		"status":            models.AttemptPaused,
		"paused_at":         now,
		"remaining_seconds": remaining,
	}).Error; err != nil {
		return nil, err
	}

	attempt.Status = models.AttemptPaused
	attempt.PausedAt = &now
	attempt.RemainingSeconds = remaining

	if err := s.ensureRedisSession(ctx, *attempt, userID, attempt.Enrollment.PackageID); err != nil {
		log.Printf("warning: failed to refresh redis session on pause for attempt %d: %v", attempt.ID, err)
	}
	return attempt, nil
}

// ResumeExam restores a paused exam attempt and recalculates expires_at from remaining_seconds.
func (s *ExamService) ResumeExam(ctx context.Context, userID, attemptID uint) (*models.ExamAttempt, error) {
	attempt, err := s.loadOwnedAttempt(attemptID, userID)
	if err != nil {
		return nil, err
	}
	if attempt.Status == models.AttemptInProgress {
		if time.Now().UTC().After(attempt.ExpiresAt) {
			if _, submitErr := s.SubmitExam(ctx, userID, attemptID, true); submitErr != nil {
				return nil, submitErr
			}
			return nil, ErrExamExpired
		}
		return attempt, nil
	}
	if attempt.Status != models.AttemptPaused {
		return nil, ErrExamCompleted
	}

	now := time.Now().UTC()
	remaining := attempt.RemainingSeconds
	if remaining <= 0 {
		if _, submitErr := s.SubmitExam(ctx, userID, attemptID, true); submitErr != nil {
			return nil, submitErr
		}
		return nil, ErrExamExpired
	}

	newExpiresAt := now.Add(time.Duration(remaining) * time.Second)
	if err := s.db.Model(attempt).Updates(map[string]interface{}{
		"status":            models.AttemptInProgress,
		"expires_at":        newExpiresAt,
		"paused_at":         nil,
		"remaining_seconds": 0,
	}).Error; err != nil {
		return nil, err
	}

	attempt.Status = models.AttemptInProgress
	attempt.ExpiresAt = newExpiresAt
	attempt.PausedAt = nil
	attempt.RemainingSeconds = 0

	if err := s.ensureRedisSession(ctx, *attempt, userID, attempt.Enrollment.PackageID); err != nil {
		return nil, err
	}
	return attempt, nil
}

// SaveAnswer writes a participant's answer directly to Redis without hitting PostgreSQL.
func (s *ExamService) SaveAnswer(ctx context.Context, userID, attemptID uint, req models.SaveAnswerRequest) error {
	attempt, err := s.loadOwnedAttempt(attemptID, userID)
	if err != nil {
		return err
	}
	if attempt.Status == models.AttemptPaused {
		return fmt.Errorf("%w: ujian sedang dijeda, klik lanjutkan untuk melanjutkan", ErrBadRequest)
	}
	if attempt.Status != models.AttemptInProgress {
		return ErrExamCompleted
	}

	now := time.Now().UTC()
	if now.After(attempt.ExpiresAt.Add(networkGracePeriod)) {
		_, _ = s.SubmitExam(ctx, userID, attemptID, true)
		return ErrExamExpired
	}

	var question models.Question
	if err := s.db.Where("id = ? AND package_id = ?", req.QuestionID, attempt.Enrollment.PackageID).
		First(&question).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("%w: question not in this package", ErrBadRequest)
		}
		return err
	}

	if req.SelectedOptionID != nil {
		var optCount int64
		if err := s.db.Model(&models.QuestionOption{}).
			Where("id = ? AND question_id = ?", *req.SelectedOptionID, req.QuestionID).
			Count(&optCount).Error; err != nil {
			return err
		}
		if optCount == 0 {
			return fmt.Errorf("%w: option does not belong to question", ErrBadRequest)
		}
	}

	val := models.RedisAnswerValue{
		SelectedOptionID: req.SelectedOptionID,
		IsFlagged:        req.IsFlagged,
		AnsweredAt:       now.Unix(),
	}
	encoded, err := json.Marshal(val)
	if err != nil {
		return err
	}

	answersKey := examAnswersKey(attemptID)
	field := strconv.FormatUint(uint64(req.QuestionID), 10)
	if err := s.rdb.HSet(ctx, answersKey, field, encoded).Err(); err != nil {
		return err
	}

	ttl := time.Until(attempt.ExpiresAt) + redisBufferDuration
	if ttl > 0 {
		_ = s.rdb.Expire(ctx, answersKey, ttl).Err()
	}

	return nil
}

// SubmitExam migrates Redis answers to PostgreSQL in bulk, computes subtest scores & passing grade, and deletes Redis keys.
func (s *ExamService) SubmitExam(ctx context.Context, userID, attemptID uint, skipOwnershipCheck bool) (*models.ExamAttempt, error) {
	var attempt models.ExamAttempt
	if err := s.db.Preload("Enrollment.Package").First(&attempt, attemptID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	if !skipOwnershipCheck && (attempt.Enrollment == nil || attempt.Enrollment.UserID != userID) {
		return nil, ErrForbidden
	}
	if attempt.Status == models.AttemptCompleted {
		return &attempt, nil
	}

	var questions []models.Question
	if err := s.db.Preload("Options").
		Where("package_id = ?", attempt.Enrollment.PackageID).
		Find(&questions).Error; err != nil {
		return nil, err
	}

	scoringType := models.ScoringStandard
	if attempt.Enrollment.Package != nil && attempt.Enrollment.Package.ScoringType != "" {
		scoringType = attempt.Enrollment.Package.ScoringType
	}

	optionByID := make(map[uint]models.QuestionOption)
	questionByID := make(map[uint]models.Question, len(questions))
	subtestInt := make(map[string]int)
	for _, q := range questions {
		questionByID[q.ID] = q
		subtestInt[normalizeSubCategory(q.SubCategory)] = 0
		for _, opt := range q.Options {
			optionByID[opt.ID] = opt
		}
	}

	rawAnswers, err := s.rdb.HGetAll(ctx, examAnswersKey(attemptID)).Result()
	if err != nil {
		return nil, err
	}

	userAnswers := make([]models.UserAnswer, 0, len(rawAnswers))
	totalScore := 0.0

	for qIDStr, valStr := range rawAnswers {
		qID64, parseErr := strconv.ParseUint(qIDStr, 10, 64)
		if parseErr != nil {
			continue
		}
		qID := uint(qID64)
		q, exists := questionByID[qID]
		if !exists {
			continue
		}

		var redisVal models.RedisAnswerValue
		if jsonErr := json.Unmarshal([]byte(valStr), &redisVal); jsonErr != nil {
			continue
		}

		userAnswers = append(userAnswers, models.UserAnswer{
			AttemptID:        attempt.ID,
			QuestionID:       qID,
			SelectedOptionID: redisVal.SelectedOptionID,
			IsFlagged:        redisVal.IsFlagged,
		})

		if redisVal.SelectedOptionID != nil {
			if opt, ok := optionByID[*redisVal.SelectedOptionID]; ok && opt.QuestionID == qID {
				earned := calculateOptionEarnedScore(opt, scoringType)
				totalScore += float64(earned)
				subCat := normalizeSubCategory(q.SubCategory)
				subtestInt[subCat] += earned
			}
		}
	}

	subtestPayload := make(map[string]interface{}, len(subtestInt)+1)
	for k, v := range subtestInt {
		subtestPayload[k] = v
	}
	if scoringType == models.ScoringSKDCPNS {
		subtestPayload["is_passed"] = subtestInt["TWK"] >= 65 && subtestInt["TIU"] >= 80 && subtestInt["TKP"] >= 166
	}

	subtestJSON, err := json.Marshal(subtestPayload)
	if err != nil {
		return nil, err
	}

	finishedAt := time.Now().UTC()
	err = s.db.Transaction(func(tx *gorm.DB) error {
		if len(userAnswers) > 0 {
			if err := tx.CreateInBatches(&userAnswers, 100).Error; err != nil {
				return err
			}
		}

		updates := map[string]interface{}{
			"status":         models.AttemptCompleted,
			"finished_at":    finishedAt,
			"total_score":    totalScore,
			"subtest_scores": datatypes.JSON(subtestJSON),
		}
		return tx.Model(&models.ExamAttempt{}).
			Where("id = ? AND status IN ?", attempt.ID, []string{models.AttemptInProgress, models.AttemptPaused}).
			Updates(updates).Error
	})
	if err != nil {
		return nil, err
	}

	if delErr := s.rdb.Del(ctx, examSessionKey(attempt.ID), examAnswersKey(attempt.ID)).Err(); delErr != nil {
		log.Printf("warning: failed to delete redis keys for attempt %d: %v", attempt.ID, delErr)
	}

	attempt.Status = models.AttemptCompleted
	attempt.FinishedAt = &finishedAt
	attempt.TotalScore = totalScore
	attempt.SubtestScores = datatypes.JSON(subtestJSON)
	return &attempt, nil
}

// GetResult returns the completed exam score breakdown, passing grade status, and question explanations.
func (s *ExamService) GetResult(userID, attemptID uint) (*models.ExamResultResponse, error) {
	attempt, err := s.loadOwnedAttempt(attemptID, userID)
	if err != nil {
		return nil, err
	}
	return s.getResultForAttempt(attempt)
}

// GetResultForAdmin returns any participant's completed exam result and question breakdown for admin review.
func (s *ExamService) GetResultForAdmin(attemptID uint) (*models.ExamResultResponse, error) {
	var attempt models.ExamAttempt
	if err := s.db.Preload("Enrollment.Package").Preload("Enrollment.User").First(&attempt, attemptID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return s.getResultForAttempt(&attempt)
}

func (s *ExamService) getResultForAttempt(attempt *models.ExamAttempt) (*models.ExamResultResponse, error) {
	if attempt.Status != models.AttemptCompleted {
		return nil, fmt.Errorf("%w: exam attempt is not completed yet", ErrBadRequest)
	}
	if attempt.Enrollment == nil {
		return nil, ErrNotFound
	}

	var questions []models.Question
	if err := s.db.Preload("Options", func(db *gorm.DB) *gorm.DB {
		return db.Order("option_label ASC")
	}).Where("package_id = ?", attempt.Enrollment.PackageID).
		Order("order_number ASC").
		Find(&questions).Error; err != nil {
		return nil, err
	}

	var answers []models.UserAnswer
	if err := s.db.Where("attempt_id = ?", attempt.ID).Find(&answers).Error; err != nil {
		return nil, err
	}

	var historyAttempts []models.ExamAttempt
	if err := s.db.Where("enrollment_id = ? AND status = ?", attempt.EnrollmentID, models.AttemptCompleted).
		Order("id DESC").
		Find(&historyAttempts).Error; err != nil {
		return nil, err
	}

	attemptHistory := make([]models.ExamAttemptSummaryDTO, 0, len(historyAttempts))
	for _, h := range historyAttempts {
		var subMap map[string]interface{}
		if len(h.SubtestScores) > 0 {
			_ = json.Unmarshal(h.SubtestScores, &subMap)
		}
		attemptHistory = append(attemptHistory, models.ExamAttemptSummaryDTO{
			AttemptID:     h.ID,
			StartedAt:     h.StartedAt,
			FinishedAt:    h.FinishedAt,
			TotalScore:    h.TotalScore,
			SubtestScores: subMap,
		})
	}

	scoringType := models.ScoringStandard
	if attempt.Enrollment.Package != nil && attempt.Enrollment.Package.ScoringType != "" {
		scoringType = attempt.Enrollment.Package.ScoringType
	}

	participantName := ""
	if attempt.Enrollment.User != nil {
		participantName = attempt.Enrollment.User.FullName
	}

	resultQuestions, totalScore, maxTotalScore, subtestScores, subtestDetails := buildExamResultBreakdown(questions, answers, scoringType)

	return &models.ExamResultResponse{
		AttemptID:       attempt.ID,
		PackageID:       attempt.Enrollment.PackageID,
		ParticipantName: participantName,
		ScoringType:     scoringType,
		Status:          attempt.Status,
		StartedAt:       attempt.StartedAt,
		FinishedAt:      attempt.FinishedAt,
		TotalScore:      totalScore,
		MaxTotalScore:   maxTotalScore,
		SubtestScores:   subtestScores,
		SubtestDetails:  subtestDetails,
		AttemptHistory:  attemptHistory,
		Questions:       resultQuestions,
	}, nil
}

// StartAutoSubmitWorker periodically checks for expired in-progress attempts and submits them automatically.
func (s *ExamService) StartAutoSubmitWorker(ctx context.Context) {
	ticker := time.NewTicker(1 * time.Minute)
	go func() {
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				s.processExpiredAttempts(ctx)
			}
		}
	}()
}

func (s *ExamService) processExpiredAttempts(ctx context.Context) {
	var expired []models.ExamAttempt
	now := time.Now().UTC()
	if err := s.db.Where("status = ? AND expires_at < ?", models.AttemptInProgress, now).
		Find(&expired).Error; err != nil {
		log.Printf("auto-submit worker query error: %v", err)
		return
	}

	for _, attempt := range expired {
		if _, err := s.SubmitExam(ctx, 0, attempt.ID, true); err != nil {
			log.Printf("auto-submit worker failed for attempt %d: %v", attempt.ID, err)
		} else {
			log.Printf("auto-submit worker completed attempt %d", attempt.ID)
		}
	}
}

func (s *ExamService) loadOwnedAttempt(attemptID, userID uint) (*models.ExamAttempt, error) {
	var attempt models.ExamAttempt
	if err := s.db.Preload("Enrollment.Package").First(&attempt, attemptID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if attempt.Enrollment == nil || attempt.Enrollment.UserID != userID {
		return nil, ErrForbidden
	}
	return &attempt, nil
}

func normalizeSubCategory(subCat string) string {
	normalized := strings.ToUpper(strings.TrimSpace(subCat))
	if normalized == "" {
		return "GENERAL"
	}
	return normalized
}

func calculateOptionEarnedScore(opt models.QuestionOption, scoringType string) int {
	if opt.ScoreWeight > 0 {
		return opt.ScoreWeight
	}
	if opt.IsCorrect {
		if scoringType == models.ScoringSKDCPNS {
			return 5
		}
		return 1
	}
	return 0
}

func calculateQuestionMaxScore(q models.Question, scoringType string) int {
	maxScore := 0
	for _, opt := range q.Options {
		if score := calculateOptionEarnedScore(opt, scoringType); score > maxScore {
			maxScore = score
		}
	}
	return maxScore
}

func skdPassingGrade(subCat string) (int, bool) {
	switch subCat {
	case "TWK":
		return 65, true
	case "TIU":
		return 80, true
	case "TKP":
		return 166, true
	default:
		return 0, false
	}
}

func buildExamResultBreakdown(
	questions []models.Question,
	answers []models.UserAnswer,
	scoringType string,
) ([]models.ExamResultQuestionDTO, float64, int, map[string]interface{}, []models.SubtestResultDTO) {
	answerByQ := make(map[uint]models.UserAnswer, len(answers))
	for _, a := range answers {
		answerByQ[a.QuestionID] = a
	}

	resultQuestions := make([]models.ExamResultQuestionDTO, 0, len(questions))
	subtestAgg := make(map[string]*models.SubtestResultDTO)
	totalPoints := 0
	maxTotalPoints := 0

	for _, q := range questions {
		subCat := normalizeSubCategory(q.SubCategory)
		agg, exists := subtestAgg[subCat]
		if !exists {
			agg = &models.SubtestResultDTO{SubCategory: subCat}
			subtestAgg[subCat] = agg
		}

		qMax := calculateQuestionMaxScore(q, scoringType)
		agg.TotalQuestions++
		agg.MaxScore += qMax
		maxTotalPoints += qMax

		ans, hasAns := answerByQ[q.ID]
		var selectedID *uint
		isFlagged := false
		earned := 0

		if hasAns {
			selectedID = ans.SelectedOptionID
			isFlagged = ans.IsFlagged
			if selectedID != nil {
				agg.AnsweredCount++
				for _, opt := range q.Options {
					if opt.ID == *selectedID {
						earned = calculateOptionEarnedScore(opt, scoringType)
						if opt.IsCorrect {
							agg.CorrectCount++
						}
						break
					}
				}
			}
		}

		agg.Score += earned
		totalPoints += earned

		resultQuestions = append(resultQuestions, models.ExamResultQuestionDTO{
			Question:         q,
			SelectedOptionID: selectedID,
			IsFlagged:        isFlagged,
			EarnedScore:      earned,
		})
	}

	subtestScores := make(map[string]interface{}, len(subtestAgg)+1)
	subtestDetails := make([]models.SubtestResultDTO, 0, len(subtestAgg))
	for subCat, agg := range subtestAgg {
		subtestScores[subCat] = agg.Score
		if scoringType == models.ScoringSKDCPNS {
			if pg, ok := skdPassingGrade(subCat); ok {
				pgVal := pg
				passedVal := agg.Score >= pgVal
				agg.PassingGrade = &pgVal
				agg.IsPassed = &passedVal
			}
		}
		subtestDetails = append(subtestDetails, *agg)
	}

	if scoringType == models.ScoringSKDCPNS {
		twkScore := 0
		tiuScore := 0
		tkpScore := 0
		if agg, ok := subtestAgg["TWK"]; ok {
			twkScore = agg.Score
		}
		if agg, ok := subtestAgg["TIU"]; ok {
			tiuScore = agg.Score
		}
		if agg, ok := subtestAgg["TKP"]; ok {
			tkpScore = agg.Score
		}
		subtestScores["is_passed"] = twkScore >= 65 && tiuScore >= 80 && tkpScore >= 166
	}

	sortSubtestDetails(subtestDetails)
	return resultQuestions, float64(totalPoints), maxTotalPoints, subtestScores, subtestDetails
}

func sortSubtestDetails(details []models.SubtestResultDTO) {
	order := map[string]int{"TWK": 1, "TIU": 2, "TKP": 3}
	sort.Slice(details, func(i, j int) bool {
		oi, oki := order[details[i].SubCategory]
		oj, okj := order[details[j].SubCategory]
		if oki && okj {
			return oi < oj
		}
		if oki != okj {
			return oki
		}
		return details[i].SubCategory < details[j].SubCategory
	})
}
