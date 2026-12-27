import { apiClient } from "../api-client";
import type { ApiSuccess } from "../auth/auth.types";
import type { AnalyticsFilterOptions, AnalyticsFilters, DashboardData } from "./dashboard.types";

export function analyticsQueryString(params: Record<string, string | number | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  const value = query.toString();
  return value ? `?${value}` : "";
}

export const dashboardApi = {
  load: (filters: AnalyticsFilters) => apiClient.get<ApiSuccess<DashboardData>>(`/dashboard${analyticsQueryString({ ...filters })}`),
  filterOptions: () => apiClient.get<ApiSuccess<AnalyticsFilterOptions>>("/dashboard/filter-options"),
};
