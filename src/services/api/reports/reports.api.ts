import { apiClient } from "../api-client";
import type { ApiSuccess } from "../auth/auth.types";
import { analyticsQueryString } from "../dashboard/dashboard.api";
import type { AnalyticsFilterOptions } from "../dashboard/dashboard.types";
import type { ReportData, ReportQuery, ReportSummary } from "./reports.types";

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

export const reportsApi = {
  catalog: () => apiClient.get<ApiSuccess<ReportSummary[]>>("/reports"),
  filterOptions: () => apiClient.get<ApiSuccess<AnalyticsFilterOptions>>("/reports/filter-options"),
  run: (key: string, query: ReportQuery) =>
    apiClient.get<ApiSuccess<ReportData>>(`/reports/${encodeURIComponent(key)}${analyticsQueryString({ ...query })}`),
  downloadPdf: (key: string, query: ReportQuery) =>
    download(`/reports/${encodeURIComponent(key)}/export.pdf${analyticsQueryString({ ...query, page: undefined, pageSize: undefined })}`, `relatorio-${key}.pdf`),
  downloadXlsx: (key: string, query: ReportQuery) =>
    download(`/reports/${encodeURIComponent(key)}/export.xlsx${analyticsQueryString({ ...query, page: undefined, pageSize: undefined })}`, `relatorio-${key}.xlsx`),
};
