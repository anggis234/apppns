import { ENDPOINTS } from '@/shared/api/endpoints';
import { httpClient, unwrap } from '@/shared/api/httpClient';
import type {
  Announcement,
  Enrollment,
  EnrollmentStatus,
  ExamCategory,
  ExamResultResponse,
  FAQ,
  PaginatedResponse,
  PromoCode,
  Question,
  QuestionImportBatch,
  StudyMaterial,
  Testimonial,
  TryoutPackage,
  User,
} from '@/types/api';

export const adminApi = {
  // Categories
  listCategories: () => unwrap<ExamCategory[]>(httpClient.get(ENDPOINTS.ADMIN_CATEGORIES)),
  createCategory: (payload: Partial<ExamCategory>) =>
    unwrap<ExamCategory>(httpClient.post(ENDPOINTS.ADMIN_CATEGORIES, payload)),
  updateCategory: (id: number, payload: Partial<ExamCategory>) =>
    unwrap<ExamCategory>(httpClient.put(ENDPOINTS.ADMIN_CATEGORY_DETAIL(id), payload)),
  deleteCategory: (id: number) =>
    unwrap<null>(httpClient.delete(ENDPOINTS.ADMIN_CATEGORY_DETAIL(id))),

  // Tryout Packages
  listPackages: (params?: { page?: number; limit?: number }) =>
    unwrap<PaginatedResponse<TryoutPackage>>(httpClient.get(ENDPOINTS.ADMIN_TRYOUTS, { params })),
  createPackage: (payload: Partial<TryoutPackage> & { bundle_package_ids?: number[] }) =>
    unwrap<TryoutPackage>(httpClient.post(ENDPOINTS.ADMIN_TRYOUTS, payload)),
  updatePackage: (id: number, payload: Partial<TryoutPackage> & { bundle_package_ids?: number[] }) =>
    unwrap<TryoutPackage>(httpClient.put(ENDPOINTS.ADMIN_TRYOUT_DETAIL(id), payload)),
  deletePackage: (id: number) =>
    unwrap<null>(httpClient.delete(ENDPOINTS.ADMIN_TRYOUT_DETAIL(id))),

  // Questions
  listQuestions: (packageId: number | string) =>
    unwrap<Question[]>(httpClient.get(ENDPOINTS.ADMIN_QUESTIONS(packageId))),
  createQuestion: (packageId: number | string, payload: unknown) =>
    unwrap<Question>(httpClient.post(ENDPOINTS.ADMIN_QUESTIONS(packageId), payload)),
  updateQuestion: (packageId: number | string, questionId: number, payload: unknown) =>
    unwrap<Question>(httpClient.put(ENDPOINTS.ADMIN_QUESTION_DETAIL(packageId, questionId), payload)),
  deleteQuestion: (packageId: number | string, questionId: number) =>
    unwrap<null>(httpClient.delete(ENDPOINTS.ADMIN_QUESTION_DETAIL(packageId, questionId))),
  importQuestions: (packageId: number | string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return unwrap<QuestionImportBatch>(
      httpClient.post(ENDPOINTS.ADMIN_QUESTIONS_IMPORT(packageId), formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    );
  },
  confirmImportQuestions: (packageId: number | string, batchId: number) =>
    unwrap<{ imported_count: number }>(
      httpClient.post(ENDPOINTS.ADMIN_QUESTIONS_IMPORT_CONFIRM(packageId, batchId))
    ),
  cancelImportQuestions: (packageId: number | string, batchId: number) =>
    unwrap<null>(httpClient.delete(ENDPOINTS.ADMIN_QUESTIONS_IMPORT_CANCEL(packageId, batchId))),
  uploadImage: (file: File, folder?: 'questions' | 'articles' | 'materials') => {
    const formData = new FormData();
    formData.append('file', file);
    if (folder) {
      formData.append('folder', folder);
    }
    return unwrap<{ url: string }>(
      httpClient.post(ENDPOINTS.ADMIN_UPLOAD, formData, {
        params: folder ? { folder } : undefined,
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    );
  },

  // Enrollments
  listEnrollments: (params?: {
    page?: number;
    limit?: number;
    package_id?: number;
    status?: string;
  }) =>
    unwrap<PaginatedResponse<Enrollment>>(
      httpClient.get(ENDPOINTS.ADMIN_ENROLLMENTS, { params })
    ),
  updateEnrollmentStatus: (id: number, status: EnrollmentStatus) =>
    unwrap<Enrollment>(httpClient.patch(ENDPOINTS.ADMIN_ENROLLMENT_STATUS(id), { status })),
  getExamResult: (attemptId: number | string) =>
    unwrap<ExamResultResponse>(httpClient.get(ENDPOINTS.ADMIN_EXAM_RESULT(attemptId))),

  // Users
  listUsers: (params?: {
    page?: number;
    limit?: number;
    role?: string;
    status?: string;
    search?: string;
  }) => unwrap<PaginatedResponse<User>>(httpClient.get(ENDPOINTS.ADMIN_USERS, { params })),
  updateUserStatus: (id: number, is_active: boolean) =>
    unwrap<User>(httpClient.patch(ENDPOINTS.ADMIN_USER_STATUS(id), { is_active })),

  // Articles
  listArticles: (params?: { page?: number; limit?: number }) =>
    unwrap<PaginatedResponse<Announcement>>(httpClient.get(ENDPOINTS.ADMIN_ARTICLES, { params })),
  createArticle: (payload: Partial<Announcement>) =>
    unwrap<Announcement>(httpClient.post(ENDPOINTS.ADMIN_ARTICLES, payload)),
  updateArticle: (id: number, payload: Partial<Announcement>) =>
    unwrap<Announcement>(httpClient.put(ENDPOINTS.ADMIN_ARTICLE_DETAIL(id), payload)),
  deleteArticle: (id: number) =>
    unwrap<null>(httpClient.delete(ENDPOINTS.ADMIN_ARTICLE_DETAIL(id))),

  // Study Materials
  listMaterials: (params?: { page?: number; limit?: number }) =>
    unwrap<PaginatedResponse<StudyMaterial>>(httpClient.get(ENDPOINTS.ADMIN_MATERIALS, { params })),
  createMaterial: (payload: Partial<StudyMaterial>) =>
    unwrap<StudyMaterial>(httpClient.post(ENDPOINTS.ADMIN_MATERIALS, payload)),
  updateMaterial: (id: number, payload: Partial<StudyMaterial>) =>
    unwrap<StudyMaterial>(httpClient.put(ENDPOINTS.ADMIN_MATERIAL_DETAIL(id), payload)),
  deleteMaterial: (id: number) =>
    unwrap<null>(httpClient.delete(ENDPOINTS.ADMIN_MATERIAL_DETAIL(id))),

  // Testimonials
  listTestimonials: (params?: { page?: number; limit?: number }) =>
    unwrap<PaginatedResponse<Testimonial>>(httpClient.get(ENDPOINTS.ADMIN_TESTIMONIALS, { params })),
  createTestimonial: (payload: Partial<Testimonial>) =>
    unwrap<Testimonial>(httpClient.post(ENDPOINTS.ADMIN_TESTIMONIALS, payload)),
  updateTestimonial: (id: number, payload: Partial<Testimonial>) =>
    unwrap<Testimonial>(httpClient.put(ENDPOINTS.ADMIN_TESTIMONIAL_DETAIL(id), payload)),
  deleteTestimonial: (id: number) =>
    unwrap<null>(httpClient.delete(ENDPOINTS.ADMIN_TESTIMONIAL_DETAIL(id))),

  // FAQs
  listFaqs: () => unwrap<FAQ[]>(httpClient.get(ENDPOINTS.ADMIN_FAQS)),
  createFaq: (payload: Partial<FAQ>) =>
    unwrap<FAQ>(httpClient.post(ENDPOINTS.ADMIN_FAQS, payload)),
  updateFaq: (id: number, payload: Partial<FAQ>) =>
    unwrap<FAQ>(httpClient.put(ENDPOINTS.ADMIN_FAQ_DETAIL(id), payload)),
  deleteFaq: (id: number) =>
    unwrap<null>(httpClient.delete(ENDPOINTS.ADMIN_FAQ_DETAIL(id))),

  // Promo Codes
  listPromoCodes: () => unwrap<PromoCode[]>(httpClient.get(ENDPOINTS.ADMIN_PROMO_CODES)),
  createPromoCode: (payload: Partial<PromoCode>) =>
    unwrap<PromoCode>(httpClient.post(ENDPOINTS.ADMIN_PROMO_CODES, payload)),
  updatePromoCode: (id: number, payload: Partial<PromoCode>) =>
    unwrap<PromoCode>(httpClient.put(ENDPOINTS.ADMIN_PROMO_CODE_DETAIL(id), payload)),
  deletePromoCode: (id: number) =>
    unwrap<null>(httpClient.delete(ENDPOINTS.ADMIN_PROMO_CODE_DETAIL(id))),
};

