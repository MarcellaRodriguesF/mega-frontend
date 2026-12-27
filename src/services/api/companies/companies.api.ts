import { apiClient } from "../api-client";

import type {
  CreateCompanyRequest,
  CreateCompanyResponse,
  CompaniesResponse,
  CompanyResponse,
  UpdateCompanyRequest,
  CnpjLookupResult,
} from "./companies.types";
import type { ApiSuccess } from "../auth/auth.types";

export const companiesApi = {
  create(data: CreateCompanyRequest): Promise<CreateCompanyResponse> {
    return apiClient.post<CreateCompanyResponse>("/companies", data);
  },

  findAll(): Promise<CompaniesResponse> {
    return apiClient.get<CompaniesResponse>("/companies");
  },

  findById(id: string): Promise<CompanyResponse> {
    return apiClient.get<CompanyResponse>(`/companies/${id}`);
  },

  update(id: string, data: UpdateCompanyRequest): Promise<CompanyResponse> {
    return apiClient.patch<CompanyResponse>(`/companies/${id}`, data);
  },

  /** Consulta o CNPJ em fonte externa (pelo backend) para preencher o formulário. */
  lookupCnpj(cnpj: string, signal?: AbortSignal): Promise<ApiSuccess<CnpjLookupResult>> {
    return apiClient.get<ApiSuccess<CnpjLookupResult>>(`/companies/cnpj-lookup/${encodeURIComponent(cnpj)}`, { signal });
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`/companies/${id}`);
  },
};
