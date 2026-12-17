export const ENDPOINTS = {
  // Public
  PUBLIC_HOME: '/public/home',
  PUBLIC_ARTICLES: '/public/articles',
  PUBLIC_ARTICLE_DETAIL: (slug: string) => `/public/articles/${slug}`,
  PUBLIC_MATERIALS: '/public/materials',
  PUBLIC_MATERIAL_DETAIL: (slug: string) => `/public/materials/${slug}`,
  PUBLIC_CATEGORIES: '/categories',
  PUBLIC_TRYOUTS: '/tryouts',
  PUBLIC_TRYOUT_DETAIL: (idOrSlug: string | number) => `/tryouts/${idOrSlug}`,

  // Auth
  AUTH_REGISTER: '/auth/register',
  AUTH_LOGIN: '/auth/login',
  AUTH_GOOGLE: '/auth/google',
  AUTH_VERIFY_EMAIL: '/auth/verify-email',
  AUTH_RESEND_VERIFICATION: '/auth/resend-verification',
  AUTH_ME: '/auth/me',

  // Participant
  ENROLL_TRYOUT: (packageId: number | string) => `/tryouts/${packageId}/enroll`,
  TRYOUT_LEADERBOARD: (packageId: number | string) => `/tryouts/${packageId}/leaderboard`,
  MY_TRYOUTS: '/my-tryouts',
  EXAM_START: (enrollmentId: number | string) => `/exams/${enrollmentId}/start`,
  EXAM_SYNC: (attemptId: number | string) => `/exams/${attemptId}/sync`,
  EXAM_ANSWER: (attemptId: number | string) => `/exams/${attemptId}/answer`,
  EXAM_PAUSE: (attemptId: number | string) => `/exams/${attemptId}/pause`,
  EXAM_RESUME: (attemptId: number | string) => `/exams/${attemptId}/resume`,
  EXAM_SUBMIT: (attemptId: number | string) => `/exams/${attemptId}/submit`,
  EXAM_RESULT: (attemptId: number | string) => `/exams/${attemptId}/result`,

  // Admin
  ADMIN_CATEGORIES: '/admin/categories',
  ADMIN_CATEGORY_DETAIL: (id: number | string) => `/admin/categories/${id}`,
  ADMIN_TRYOUTS: '/admin/tryouts',
  ADMIN_TRYOUT_DETAIL: (id: number | string) => `/admin/tryouts/${id}`,
  ADMIN_QUESTIONS: (packageId: number | string) => `/admin/tryouts/${packageId}/questions`,
  ADMIN_UPLOAD: '/admin/upload',
  ADMIN_QUESTIONS_IMPORT: (packageId: number | string) =>
    `/admin/tryouts/${packageId}/questions/import`,
  ADMIN_QUESTIONS_IMPORT_CONFIRM: (packageId: number | string, batchId: number | string) =>
    `/admin/tryouts/${packageId}/questions/import/${batchId}/confirm`,
  ADMIN_QUESTIONS_IMPORT_CANCEL: (packageId: number | string, batchId: number | string) =>
    `/admin/tryouts/${packageId}/questions/import/${batchId}`,
  ADMIN_QUESTION_DETAIL: (packageId: number | string, questionId: number | string) =>
    `/admin/tryouts/${packageId}/questions/${questionId}`,
  ADMIN_ARTICLES: '/admin/articles',
  ADMIN_ARTICLE_DETAIL: (id: number | string) => `/admin/articles/${id}`,
  ADMIN_MATERIALS: '/admin/materials',
  ADMIN_MATERIAL_DETAIL: (id: number | string) => `/admin/materials/${id}`,
  ADMIN_TESTIMONIALS: '/admin/testimonials',
  ADMIN_TESTIMONIAL_DETAIL: (id: number | string) => `/admin/testimonials/${id}`,
  ADMIN_FAQS: '/admin/faqs',
  ADMIN_FAQ_DETAIL: (id: number | string) => `/admin/faqs/${id}`,
  ADMIN_PROMO_CODES: '/admin/promo-codes',
  ADMIN_PROMO_CODE_DETAIL: (id: number | string) => `/admin/promo-codes/${id}`,
  ADMIN_ENROLLMENTS: '/admin/enrollments',
  ADMIN_ENROLLMENT_STATUS: (id: number | string) => `/admin/enrollments/${id}/status`,
  ADMIN_EXAM_RESULT: (attemptId: number | string) => `/admin/exams/${attemptId}/result`,
  ADMIN_USERS: '/admin/users',
  ADMIN_USER_STATUS: (id: number | string) => `/admin/users/${id}/status`,
} as const;

