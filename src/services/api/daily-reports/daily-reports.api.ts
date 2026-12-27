import { apiClient } from "../api-client";
import type { ApiSuccess } from "../auth/auth.types";
import type {
  ActivityExecution,
  CreateDailyReportInput,
  DailyReportCompanyOption,
  DailyReportContentInput,
  DailyReportDetail,
  DailyReportEventsPage,
  DailyReportImplementationOption,
  DailyReportPage,
  DailyReportPhoto,
  DailyReportQuery,
  ExportPdfParams,
  LaborSuggestions,
  PhotoUploadInput,
  PlannedActivityOption,
  PreviousLabor,
  WeatherCondition,
} from "./daily-reports.types";

function queryString(params: Record<string, string | number | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  const value = query.toString();
  return value ? `?${value}` : "";
}

async function download(path: string, fallbackName: string) {
  const file = await apiClient.getBlob(path);
  const url = URL.createObjectURL(file.blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.fileName || fallbackName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const dailyReportsApi = {
  list: (query: DailyReportQuery) =>
    apiClient.get<ApiSuccess<DailyReportPage>>(`/daily-reports${queryString({ ...query })}`),
  get: (id: string) => apiClient.get<ApiSuccess<DailyReportDetail>>(`/daily-reports/${id}`),
  create: (input: CreateDailyReportInput) =>
    apiClient.post<ApiSuccess<DailyReportDetail>>("/daily-reports", input),
  saveContent: (id: string, input: DailyReportContentInput) =>
    apiClient.put<ApiSuccess<DailyReportDetail>>(`/daily-reports/${id}/content`, input),
  remove: (id: string) => apiClient.delete<ApiSuccess<null>>(`/daily-reports/${id}`),
  submit: (id: string) => apiClient.post<ApiSuccess<DailyReportDetail>>(`/daily-reports/${id}/submit`),
  approve: (id: string, notes?: string | null) =>
    apiClient.post<ApiSuccess<DailyReportDetail>>(`/daily-reports/${id}/approve`, { notes: notes || null }),
  reject: (id: string, reason: string) =>
    apiClient.post<ApiSuccess<DailyReportDetail>>(`/daily-reports/${id}/reject`, { reason }),
  rectify: (id: string, reason: string) =>
    apiClient.post<ApiSuccess<DailyReportDetail>>(`/daily-reports/${id}/rectify`, { reason }),
  history: (id: string, page: number, pageSize: number) =>
    apiClient.get<ApiSuccess<DailyReportEventsPage>>(`/daily-reports/${id}/history${queryString({ page, pageSize })}`),

  uploadPhoto: (id: string, input: PhotoUploadInput) => {
    const form = new FormData();
    form.append("file", input.file, input.fileName);
    form.append("clientRequestId", input.clientRequestId);
    if (input.caption) form.append("caption", input.caption);
    if (input.locationLabel) form.append("locationLabel", input.locationLabel);
    if (input.dailyReportActivityId) form.append("dailyReportActivityId", input.dailyReportActivityId);
    if (input.takenAt) form.append("takenAt", input.takenAt);
    if (input.width) form.append("width", String(input.width));
    if (input.height) form.append("height", String(input.height));
    return apiClient.post<ApiSuccess<DailyReportPhoto>>(`/daily-reports/${id}/photos`, form);
  },
  updatePhoto: (id: string, photoId: string, input: { caption?: string | null; locationLabel?: string | null; dailyReportActivityId?: string | null }) =>
    apiClient.patch<ApiSuccess<DailyReportPhoto>>(`/daily-reports/${id}/photos/${photoId}`, input),
  deletePhoto: (id: string, photoId: string) => apiClient.delete<ApiSuccess<null>>(`/daily-reports/${id}/photos/${photoId}`),
  photoBlob: (id: string, photoId: string) => apiClient.getBlob(`/daily-reports/${id}/photos/${photoId}/file`),

  catalogCompanies: () => apiClient.get<ApiSuccess<DailyReportCompanyOption[]>>("/daily-reports/catalog/companies"),
  previousLabor: (links: { implementationId?: string | null; companyId?: string | null }) =>
    apiClient.get<ApiSuccess<PreviousLabor | null>>(`/daily-reports/catalog/previous-labor${queryString(links)}`),
  catalogImplementations: () =>
    apiClient.get<ApiSuccess<DailyReportImplementationOption[]>>("/daily-reports/catalog/implementations"),
  weatherConditions: (includeInactive = false) =>
    apiClient.get<ApiSuccess<WeatherCondition[]>>(`/daily-reports/catalog/weather-conditions${includeInactive ? "?includeInactive=true" : ""}`),
  createWeatherCondition: (input: { name: string; workable: boolean; isActive?: boolean; sortOrder?: number }) =>
    apiClient.post<ApiSuccess<WeatherCondition>>("/daily-reports/catalog/weather-conditions", input),
  updateWeatherCondition: (id: string, input: Partial<{ name: string; workable: boolean; isActive: boolean; sortOrder: number }>) =>
    apiClient.patch<ApiSuccess<WeatherCondition>>(`/daily-reports/catalog/weather-conditions/${id}`, input),
  laborSuggestions: (links: { implementationId?: string | null; companyId?: string | null }) =>
    apiClient.get<ApiSuccess<LaborSuggestions>>(`/daily-reports/catalog/labor${queryString(links)}`),
  plannedActivities: (implementationId: string) =>
    apiClient.get<ApiSuccess<PlannedActivityOption[]>>(`/daily-reports/catalog/planned-activities${queryString({ implementationId })}`),
  activityExecutions: (activityId: string) =>
    apiClient.get<ApiSuccess<ActivityExecution[]>>(`/daily-reports/activity-executions${queryString({ activityId })}`),

  downloadReportPdf: (id: string, number: number) => download(`/daily-reports/${id}/pdf`, `diario-de-obra-n${number}.pdf`),
  downloadExportPdf: (params: ExportPdfParams) =>
    download(`/daily-reports/export/pdf${queryString({ ...params })}`, "diarios-de-obra.pdf"),
};
