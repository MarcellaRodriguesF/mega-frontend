import { apiClient } from "../api-client";

import type {
  ProfessionalFunctionRequest,
  ProfessionalFunctionResponse,
  ProfessionalFunctionStatusFilter,
  ProfessionalFunctionsResponse,
} from "./professional-functions.types";

/** Chaves de cache: listas por filtro, invalidadas juntas após qualquer escrita. */
export const professionalFunctionsKeys = {
  all: ["professional-functions"] as const,
  list: (status: ProfessionalFunctionStatusFilter, search = "") => ["professional-functions", status, search] as const,
};

export const professionalFunctionsApi = {
  list(status: ProfessionalFunctionStatusFilter = "ALL", search = ""): Promise<ProfessionalFunctionsResponse> {
    const params = new URLSearchParams({ status });
    if (search.trim()) params.set("search", search.trim());
    return apiClient.get<ProfessionalFunctionsResponse>(`/professional-functions?${params.toString()}`);
  },

  create(data: Required<Pick<ProfessionalFunctionRequest, "name">> & Pick<ProfessionalFunctionRequest, "description">): Promise<ProfessionalFunctionResponse> {
    return apiClient.post<ProfessionalFunctionResponse>("/professional-functions", data);
  },

  update(id: string, data: ProfessionalFunctionRequest): Promise<ProfessionalFunctionResponse> {
    return apiClient.patch<ProfessionalFunctionResponse>(`/professional-functions/${id}`, data);
  },

  delete(id: string): Promise<{ data: null }> {
    return apiClient.delete<{ data: null }>(`/professional-functions/${id}`);
  },
};
