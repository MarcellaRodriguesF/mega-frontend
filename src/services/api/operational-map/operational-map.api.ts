import { apiClient } from "../api-client";
import type { OperationalMapFilters, OperationalMapResponse } from "./operational-map.types";

export const operationalMapApi = {
  load(filters: OperationalMapFilters = {}): Promise<OperationalMapResponse> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) params.set(key, value);
    }
    const query = params.toString();
    return apiClient.get<OperationalMapResponse>(`/operational-map${query ? `?${query}` : ""}`);
  },
};
