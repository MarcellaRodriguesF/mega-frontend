import { apiClient } from "../api-client";
import type { ApiSuccess } from "../auth/auth.types";

import type {
  CatalogCompaniesResponse,
  CatalogTemplateResponse,
  CatalogTemplatesResponse,
  CatalogUnitsResponse,
  CreateImplementationRequest,
  ImplementationResponse,
  ImplementationDashboardResponse,
  ImplementationDashboardFilters,
  ScheduleImportRow,
  ScheduleImportPreview,
  ImplementationsResponse,
  ListImplementationsQuery,
  StageResponse,
  ImplementationDocumentsResponse,
  ImplementationDocumentResponse,
  ImplementationDocumentCategory,
  ImplementationEventsResponse,
  ImplementationResponsibleCandidatesResponse,
} from "./implementations.types";
import { openDocumentPreview, saveDocumentFile } from "../documents/document-files";

function toQuery(params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    searchParams.set(key, String(value));
  }

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const implementationsApi = {
  listResponsibleCandidates(): Promise<ImplementationResponsibleCandidatesResponse> {
    return apiClient.get<ImplementationResponsibleCandidatesResponse>("/implementations/catalog/responsible-users");
  },
  assignResponsible(id: string, userId: string): Promise<ImplementationResponse> {
    return apiClient.put<ImplementationResponse>(`/implementations/${id}/responsible`, { userId });
  },
  confirmReceipt(id: string, reason?: string): Promise<ImplementationResponse> {
    return apiClient.post<ImplementationResponse>(`/implementations/${id}/receive`, reason ? { reason } : {});
  },
  listEvents(id: string, page = 1, pageSize = 25): Promise<ImplementationEventsResponse> {
    return apiClient.get<ImplementationEventsResponse>(`/implementations/${id}/events${toQuery({ page, pageSize })}`);
  },
  listDocuments(id: string): Promise<ImplementationDocumentsResponse> {
    return apiClient.get<ImplementationDocumentsResponse>(`/implementations/${id}/documents`);
  },

  uploadDocument(id: string, data: { category: ImplementationDocumentCategory; name: string; file: File }): Promise<ImplementationDocumentResponse> {
    const form = new FormData();
    form.append("category", data.category);
    if (data.name.trim()) form.append("name", data.name.trim());
    form.append("file", data.file, data.file.name);
    return apiClient.post<ImplementationDocumentResponse>(`/implementations/${id}/documents`, form);
  },

  updateDocument(id: string, documentId: string, data: { category?: ImplementationDocumentCategory; name?: string }): Promise<ImplementationDocumentResponse> {
    return apiClient.patch<ImplementationDocumentResponse>(`/implementations/${id}/documents/${documentId}`, data);
  },

  async downloadDocument(id: string, document: { id: string; originalName: string }) {
    const file = await apiClient.getBlob(`/implementations/${id}/documents/${document.id}/file?disposition=attachment`);
    saveDocumentFile(file.blob, file.fileName || document.originalName);
  },

  async previewDocument(id: string, document: { id: string; originalName: string }) {
    const file = await apiClient.getBlob(`/implementations/${id}/documents/${document.id}/file?disposition=inline`);
    openDocumentPreview(file.blob, file.fileName || document.originalName);
  },

  deleteDocument(id: string, documentId: string): Promise<{ success: boolean }> {
    return apiClient.delete(`/implementations/${id}/documents/${documentId}`);
  },

  create(data: CreateImplementationRequest): Promise<ImplementationResponse> {
    return apiClient.post<ImplementationResponse>("/implementations", data);
  },

  findAll(params: ListImplementationsQuery = {}): Promise<ImplementationsResponse> {
    return apiClient.get<ImplementationsResponse>(
      `/implementations${toQuery({
        page: params.page,
        pageSize: params.pageSize,
        unitId: params.unitId,
        companyId: params.companyId,
        status: params.status,
        responsibleId: params.responsibleId,
        deadline: params.deadline,
        includeActivities: params.includeActivities ? "true" : undefined,
      })}`,
    );
  },

  listResponsibles(): Promise<ImplementationResponsibleCandidatesResponse> {
    return apiClient.get<ImplementationResponsibleCandidatesResponse>("/implementations/catalog/responsibles");
  },

  dashboard(filters: ImplementationDashboardFilters = {}): Promise<ImplementationDashboardResponse> {
    return apiClient.get<ImplementationDashboardResponse>(`/implementations/dashboard${toQuery({ ...filters })}`);
  },

  previewScheduleImport(id: string, rows: ScheduleImportRow[]): Promise<ApiSuccess<ScheduleImportPreview>> {
    return apiClient.post<ApiSuccess<ScheduleImportPreview>>(`/implementations/${id}/schedule-import/preview`, { rows });
  },

  importSchedule(id: string, rows: ScheduleImportRow[]): Promise<ApiSuccess<{ activitiesCreated: number; stagesCreated: number }>> {
    return apiClient.post<ApiSuccess<{ activitiesCreated: number; stagesCreated: number }>>(`/implementations/${id}/schedule-import`, { rows });
  },

  findById(id: string): Promise<ImplementationResponse> {
    return apiClient.get<ImplementationResponse>(`/implementations/${id}`);
  },

  listPublishedTemplates(): Promise<CatalogTemplatesResponse> {
    return apiClient.get<CatalogTemplatesResponse>(
      "/implementations/catalog/templates",
    );
  },

  previewTemplate(id: string): Promise<CatalogTemplateResponse> {
    return apiClient.get<CatalogTemplateResponse>(
      `/implementations/catalog/templates/${id}`,
    );
  },

  listUnits(companyId?: string): Promise<CatalogUnitsResponse> {
    return apiClient.get<CatalogUnitsResponse>(
      `/implementations/catalog/units${toQuery({ companyId })}`,
    );
  },

  listCompanies(): Promise<CatalogCompaniesResponse> {
    return apiClient.get<CatalogCompaniesResponse>(
      "/implementations/catalog/companies",
    );
  },

  createStage(
    id: string,
      data: { name: string; description: string | null; plannedStartAt?: string | null; plannedEndAt?: string | null },
  ): Promise<StageResponse> {
    return apiClient.post<StageResponse>(`/implementations/${id}/stages`, data);
  },

  cancel(id: string, reason?: string): Promise<ImplementationResponse> {
    return apiClient.post<ImplementationResponse>(`/implementations/${id}/cancel`, reason ? { reason } : {});
  },

  /** A data de conclusão é definida pelo servidor. */
  complete(id: string): Promise<ImplementationResponse> {
    return apiClient.post<ImplementationResponse>(`/implementations/${id}/complete`, {});
  },

  /** PATCH parcial: campos omitidos são preservados; null limpa. */
  update(id: string, data: { name?: string; description?: string | null; commercialNotes?: string | null }): Promise<ImplementationResponse> {
    return apiClient.patch<ImplementationResponse>(`/implementations/${id}`, data);
  },

  updateForecast(id: string, data: { currentExpectedCompletionAt: string | null; reason: string }): Promise<ImplementationResponse> {
    return apiClient.patch<ImplementationResponse>(`/implementations/${id}/forecast`, data);
  },

  updateStage(id: string, stageId: string, data: { name: string; description: string | null; plannedStartAt?: string | null; plannedEndAt?: string | null }): Promise<StageResponse> {
    return apiClient.patch<StageResponse>(`/implementations/${id}/stages/${stageId}`, data);
  },

  deleteStage(id: string, stageId: string): Promise<{ success: boolean }> {
    return apiClient.delete<{ success: boolean }>(`/implementations/${id}/stages/${stageId}`);
  },
};
