import { apiClient } from "../api-client";
import type { ApiSuccess } from "../auth/auth.types";
import type {
  HelpAdminArticle,
  HelpAdminArticleRow,
  HelpAdminCategory,
  HelpArticle,
  HelpArticleInput,
  HelpArticleSummary,
  HelpArticleStatus,
  HelpCategoryInput,
  HelpCategoryPage,
  HelpContextResult,
  HelpHome,
} from "./help.types";

export const helpApi = {
  home: () => apiClient.get<ApiSuccess<HelpHome>>("/help"),
  search: (q: string, signal?: AbortSignal) =>
    apiClient.get<ApiSuccess<{ query: string; results: HelpArticleSummary[] }>>(`/help/search?q=${encodeURIComponent(q)}`, { signal }),
  category: (slug: string) => apiClient.get<ApiSuccess<HelpCategoryPage>>(`/help/categories/${encodeURIComponent(slug)}`),
  article: (slug: string) => apiClient.get<ApiSuccess<HelpArticle>>(`/help/articles/${encodeURIComponent(slug)}`),
  context: (key: string) => apiClient.get<ApiSuccess<HelpContextResult>>(`/help/context/${encodeURIComponent(key)}`),
  imageBlob: (id: string) => apiClient.getBlob(`/help/images/${encodeURIComponent(id)}`),

  admin: {
    articles: (filters: { status?: HelpArticleStatus; categoryId?: string; search?: string }) => {
      const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value) as [string, string][]).toString();
      return apiClient.get<ApiSuccess<HelpAdminArticleRow[]>>(`/help/admin/articles${query ? `?${query}` : ""}`);
    },
    article: (id: string) => apiClient.get<ApiSuccess<HelpAdminArticle>>(`/help/admin/articles/${id}`),
    create: (input: HelpArticleInput) => apiClient.post<ApiSuccess<HelpAdminArticle>>("/help/admin/articles", input),
    update: (id: string, input: HelpArticleInput) => apiClient.put<ApiSuccess<HelpAdminArticle>>(`/help/admin/articles/${id}`, input),
    changeStatus: (id: string, action: "publish" | "unpublish" | "archive" | "restore") =>
      apiClient.post<ApiSuccess<HelpAdminArticle>>(`/help/admin/articles/${id}/${action}`, {}),
    remove: (id: string) => apiClient.delete<ApiSuccess<null>>(`/help/admin/articles/${id}`),
    categories: () => apiClient.get<ApiSuccess<HelpAdminCategory[]>>("/help/admin/categories"),
    createCategory: (input: HelpCategoryInput) => apiClient.post<ApiSuccess<HelpAdminCategory[]>>("/help/admin/categories", input),
    updateCategory: (id: string, input: HelpCategoryInput) => apiClient.put<ApiSuccess<HelpAdminCategory[]>>(`/help/admin/categories/${id}`, input),
    reorderCategories: (ids: string[]) => apiClient.post<ApiSuccess<HelpAdminCategory[]>>("/help/admin/categories/reorder", { ids }),
    removeCategory: (id: string) => apiClient.delete<ApiSuccess<HelpAdminCategory[]>>(`/help/admin/categories/${id}`),
    uploadImage: (file: File, alt?: string) => {
      const form = new FormData();
      form.append("file", file);
      if (alt) form.append("alt", alt);
      return apiClient.post<ApiSuccess<{ id: string; alt: string | null; fileName: string }>>("/help/admin/images", form);
    },
  },
};
