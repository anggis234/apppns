export type UserRole = 'participant' | 'admin';

export interface APIResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone_number: string;
  target_exam: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface ExamCategory {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  icon_url: string;
  sort_order: number;
  tryout_packages?: TryoutPackage[];
}

export interface PackageBundle {
  id: number;
  bundle_package_id: number;
  child_package_id: number;
  child_package?: TryoutPackage;
}

export type PackageType = 'single' | 'bundling';
export type ScoringType = 'standard' | 'skd_cpns' | 'irt_snbt';
export type PackageStatus = 'draft' | 'published' | 'archived';

export interface TryoutPackage {
  id: number;
  category_id: number;
  category?: ExamCategory;
  title: string;
  slug: string;
  description: string;
  package_type: PackageType;
  scoring_type: ScoringType;
  total_questions: number;
  duration_minutes: number;
  is_retake_allowed: boolean;
  active_duration_days: number;
  starts_at?: string | null;
  ends_at?: string | null;
  is_free: boolean;
  original_price: number;
  discount_price?: number | null;
  status: PackageStatus;
  created_at: string;
  questions?: Question[];
  bundle_items?: PackageBundle[];
}

export interface QuestionOption {
  id: number;
  question_id: number;
  option_label: 'A' | 'B' | 'C' | 'D' | 'E';
  option_text: string;
  image_url: string;
  is_correct: boolean;
  score_weight: number;
}

export interface Question {
  id: number;
  package_id: number;
  sub_category: string;
  question_text: string;
  image_url: string;
  image_caption?: string;
  explanation_text: string;
  explanation_video_url: string;
  order_number: number;
  options?: QuestionOption[];
}

export interface Announcement {
  id: number;
  title: string;
  slug: string;
  content: string;
  thumbnail_url: string;
  tag: string;
  status: 'draft' | 'published';
  created_by: number;
  author?: User;
  created_at: string;
}

export interface StudyMaterial {
  id: number;
  category_id?: number | null;
  category?: ExamCategory;
  sub_category: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  thumbnail_url: string;
  status: 'draft' | 'published';
  sort_order: number;
  created_by: number;
  author?: User;
  created_at: string;
  updated_at: string;
}

export interface Testimonial {
  id: number;
  student_name: string;
  achievement_badge: string;
  content: string;
  avatar_url: string;
  is_featured: boolean;
  created_at: string;
}

export interface FAQ {
  id: number;
  category: string;
  question: string;
  answer: string;
  sort_order: number;
}

export interface PublicHomeResponse {
  categories: ExamCategory[];
  featured_packages: TryoutPackage[];
  testimonials: Testimonial[];
  faqs: FAQ[];
  latest_articles: Announcement[];
  latest_materials?: StudyMaterial[];
}

export type EnrollmentStatus = 'active' | 'expired' | 'revoked';

export interface Transaction {
  id: string;
  user_id: number;
  package_id: number;
  promo_code_id?: number | null;
  amount: number;
  status: 'pending' | 'paid' | 'failed' | 'expired';
  payment_method: string;
  payment_gateway_ref?: string | null;
  paid_at?: string | null;
}

export interface ExamAttempt {
  id: number;
  enrollment_id: number;
  started_at: string;
  expires_at: string;
  paused_at?: string | null;
  remaining_seconds?: number;
  finished_at?: string | null;
  total_score: number;
  subtest_scores?: Record<string, unknown>;
  status: 'in_progress' | 'paused' | 'completed';
}

export interface Enrollment {
  id: number;
  user_id: number;
  user?: User;
  package_id: number;
  package?: TryoutPackage;
  transaction_id: string;
  transaction?: Transaction;
  status: EnrollmentStatus;
  enrolled_at: string;
  expired_at?: string | null;
  exam_attempts?: ExamAttempt[];
}

export interface ExamOptionPublic {
  id: number;
  option_label: 'A' | 'B' | 'C' | 'D' | 'E';
  option_text: string;
  image_url: string;
}

export interface ExamQuestionPublic {
  id: number;
  sub_category: string;
  question_text: string;
  image_url: string;
  image_caption?: string;
  order_number: number;
  options: ExamOptionPublic[];
}

export interface RedisAnswerValue {
  selected_option_id: number | null;
  is_flagged: boolean;
  answered_at: number;
}

export interface ExamSyncResponse {
  attempt_id: number;
  package_id: number;
  status: 'in_progress' | 'paused' | 'completed';
  started_at: string;
  expires_at: string;
  remaining_seconds: number;
  questions: ExamQuestionPublic[];
  saved_answers: Record<string, RedisAnswerValue>;
}

export interface ExamResultQuestion {
  question: Question;
  selected_option_id: number | null;
  is_flagged: boolean;
  earned_score: number;
}

export interface SubtestResult {
  sub_category: string;
  score: number;
  max_score: number;
  correct_count: number;
  answered_count: number;
  total_questions: number;
  passing_grade?: number;
  is_passed?: boolean;
}

export interface ExamAttemptSummary {
  attempt_id: number;
  started_at: string;
  finished_at?: string | null;
  total_score: number;
  subtest_scores?: Record<string, unknown>;
}

export interface ExamResultResponse {
  attempt_id: number;
  package_id: number;
  participant_name?: string;
  scoring_type?: string;
  status: string;
  started_at: string;
  finished_at?: string | null;
  total_score: number;
  max_total_score?: number;
  subtest_scores?: Record<string, unknown>;
  subtest_details?: SubtestResult[];
  attempt_history?: ExamAttemptSummary[];
  questions: ExamResultQuestion[];
}

export interface LeaderboardEntry {
  rank: number;
  user_id: number;
  full_name: string;
  target_exam: string;
  total_score: number;
  subtest_scores?: Record<string, unknown>;
  finished_at?: string | null;
}

export interface PromoCode {
  id: number;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  max_usage: number;
  used_count: number;
  valid_until?: string | null;
  is_active: boolean;
}

export interface QuestionImportOption {
  option_label: 'A' | 'B' | 'C' | 'D' | 'E';
  option_text: string;
  image_url?: string;
  is_correct: boolean;
  score_weight: number;
}

export interface QuestionImportPreviewItem {
  id: number;
  order_number: number;
  sub_category: string;
  question_text: string;
  image_url?: string;
  explanation_text: string;
  options: QuestionImportOption[];
}

export interface QuestionImportBatch {
  batch_id: number;
  package_id: number;
  file_name: string;
  total_questions: number;
  created_at: string;
  questions: QuestionImportPreviewItem[];
}

