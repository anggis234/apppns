import { ENDPOINTS } from '@/shared/api/endpoints';
import { httpClient, unwrap } from '@/shared/api/httpClient';
import type {
  Enrollment,
  ExamAttempt,
  ExamResultResponse,
  ExamSyncResponse,
  LeaderboardEntry,
} from '@/types/api';

export interface SaveAnswerPayload {
  question_id: number;
  selected_option_id: number | null;
  is_flagged: boolean;
}

export const participantApi = {
  enroll: (packageId: number, promoCode?: string) =>
    unwrap<Enrollment>(
      httpClient.post(
        ENDPOINTS.ENROLL_TRYOUT(packageId),
        promoCode ? { promo_code: promoCode } : {}
      )
    ),

  getMyTryouts: () => unwrap<Enrollment[]>(httpClient.get(ENDPOINTS.MY_TRYOUTS)),

  getLeaderboard: (packageId: number | string, limit = 50) =>
    unwrap<LeaderboardEntry[]>(
      httpClient.get(ENDPOINTS.TRYOUT_LEADERBOARD(packageId), { params: { limit } })
    ),

  startExam: (enrollmentId: number) =>
    unwrap<ExamAttempt>(httpClient.post(ENDPOINTS.EXAM_START(enrollmentId))),

  syncExam: (attemptId: number | string) =>
    unwrap<ExamSyncResponse>(httpClient.get(ENDPOINTS.EXAM_SYNC(attemptId))),

  saveAnswer: (attemptId: number | string, payload: SaveAnswerPayload) =>
    unwrap<null>(httpClient.post(ENDPOINTS.EXAM_ANSWER(attemptId), payload)),

  pauseExam: (attemptId: number | string) =>
    unwrap<ExamAttempt>(httpClient.post(ENDPOINTS.EXAM_PAUSE(attemptId))),

  resumeExam: (attemptId: number | string) =>
    unwrap<ExamAttempt>(httpClient.post(ENDPOINTS.EXAM_RESUME(attemptId))),

  submitExam: (attemptId: number | string) =>
    unwrap<ExamAttempt>(httpClient.post(ENDPOINTS.EXAM_SUBMIT(attemptId))),

  getExamResult: (attemptId: number | string) =>
    unwrap<ExamResultResponse>(httpClient.get(ENDPOINTS.EXAM_RESULT(attemptId))),
};

