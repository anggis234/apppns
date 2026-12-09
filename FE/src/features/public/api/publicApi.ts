import { ENDPOINTS } from '@/shared/api/endpoints';
import { httpClient, unwrap } from '@/shared/api/httpClient';
import type {
  Announcement,
  ExamCategory,
  PublicHomeResponse,
  StudyMaterial,
  TryoutPackage,
} from '@/types/api';

export const publicApi = {
  getHome: () => unwrap<PublicHomeResponse>(httpClient.get(ENDPOINTS.PUBLIC_HOME)),

  getCategories: () => unwrap<ExamCategory[]>(httpClient.get(ENDPOINTS.PUBLIC_CATEGORIES)),

  getTryouts: (params?: { category?: string; search?: string }) =>
    unwrap<TryoutPackage[]>(httpClient.get(ENDPOINTS.PUBLIC_TRYOUTS, { params })),

  getTryoutDetail: (idOrSlug: string | number) =>
    unwrap<TryoutPackage>(httpClient.get(ENDPOINTS.PUBLIC_TRYOUT_DETAIL(idOrSlug))),

  getArticles: () => unwrap<Announcement[]>(httpClient.get(ENDPOINTS.PUBLIC_ARTICLES)),

  getArticleBySlug: (slug: string) =>
    unwrap<Announcement>(httpClient.get(ENDPOINTS.PUBLIC_ARTICLE_DETAIL(slug))),

  getMaterials: (params?: { category_id?: number; sub_category?: string; search?: string }) =>
    unwrap<StudyMaterial[]>(httpClient.get(ENDPOINTS.PUBLIC_MATERIALS, { params })),

  getMaterialBySlug: (slug: string) =>
    unwrap<StudyMaterial>(httpClient.get(ENDPOINTS.PUBLIC_MATERIAL_DETAIL(slug))),
};

