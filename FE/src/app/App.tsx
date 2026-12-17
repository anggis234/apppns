import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MainLayout } from '@/shared/components/MainLayout';
import { AdminLayout } from '@/shared/components/AdminLayout';
import { ProtectedRoute } from '@/shared/components/ProtectedRoute';

import { HomePage } from '@/features/public/pages/HomePage';
import { ProgramListPage } from '@/features/public/pages/ProgramListPage';
import { ProgramDetailPage } from '@/features/public/pages/ProgramDetailPage';
import { ArticlesPage } from '@/features/public/pages/ArticlesPage';
import { ArticleDetailPage } from '@/features/public/pages/ArticleDetailPage';
import { MaterialsPage } from '@/features/public/pages/MaterialsPage';
import { MaterialDetailPage } from '@/features/public/pages/MaterialDetailPage';

import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage';

import { MyTryoutsPage } from '@/features/participant/pages/MyTryoutsPage';
import { ProfilePage } from '@/features/participant/pages/ProfilePage';
import { ExamRunnerPage } from '@/features/exam/pages/ExamRunnerPage';
import { ExamResultPage } from '@/features/exam/pages/ExamResultPage';
import { LeaderboardPage } from '@/features/exam/pages/LeaderboardPage';

import { AdminDashboardPage } from '@/features/admin/pages/AdminDashboardPage';
import { AdminCategoriesPage } from '@/features/admin/pages/AdminCategoriesPage';
import { AdminPackagesPage } from '@/features/admin/pages/AdminPackagesPage';
import { AdminQuestionsPage } from '@/features/admin/pages/AdminQuestionsPage';
import { AdminEnrollmentsPage } from '@/features/admin/pages/AdminEnrollmentsPage';
import { AdminUsersPage } from '@/features/admin/pages/AdminUsersPage';
import { AdminArticlesPage } from '@/features/admin/pages/AdminArticlesPage';
import { AdminMaterialsPage } from '@/features/admin/pages/AdminMaterialsPage';
import { AdminTestimonialsPage } from '@/features/admin/pages/AdminTestimonialsPage';
import { AdminFaqsPage } from '@/features/admin/pages/AdminFaqsPage';
import { AdminPromoCodesPage } from '@/features/admin/pages/AdminPromoCodesPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public & Participant Routes with MainLayout */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/program" element={<ProgramListPage />} />
            <Route path="/program/:idOrSlug" element={<ProgramDetailPage />} />
            <Route path="/artikel" element={<ArticlesPage />} />
            <Route path="/artikel/:slug" element={<ArticleDetailPage />} />
            <Route path="/materi" element={<MaterialsPage />} />
            <Route path="/materi/:slug" element={<MaterialDetailPage />} />
            <Route path="/masuk" element={<LoginPage />} />
            <Route path="/daftar" element={<RegisterPage />} />
            <Route path="/verifikasi-email" element={<VerifyEmailPage />} />

            {/* Participant Protected Routes */}
            <Route element={<ProtectedRoute allowedRoles={['participant']} />}>
              <Route path="/dashboard" element={<MyTryoutsPage />} />
              <Route path="/profil" element={<ProfilePage />} />
              <Route path="/ujian/:attemptId/hasil" element={<ExamResultPage />} />
              <Route path="/tryouts/:packageId/leaderboard" element={<LeaderboardPage />} />
            </Route>
          </Route>

          {/* Fullscreen Exam Runner (Participant Only) */}
          <Route element={<ProtectedRoute allowedRoles={['participant']} />}>
            <Route path="/ujian/:attemptId" element={<ExamRunnerPage />} />
          </Route>

          {/* Admin CMS Routes */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="kategori" element={<AdminCategoriesPage />} />
              <Route path="paket" element={<AdminPackagesPage />} />
              <Route path="paket/:packageId/soal" element={<AdminQuestionsPage />} />
              <Route path="pendaftar" element={<AdminEnrollmentsPage />} />
              <Route path="ujian/:attemptId/hasil" element={<ExamResultPage isAdmin />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="artikel" element={<AdminArticlesPage />} />
              <Route path="materi" element={<AdminMaterialsPage />} />
              <Route path="testimoni" element={<AdminTestimonialsPage />} />
              <Route path="faq" element={<AdminFaqsPage />} />
              <Route path="promo" element={<AdminPromoCodesPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
export default App;

