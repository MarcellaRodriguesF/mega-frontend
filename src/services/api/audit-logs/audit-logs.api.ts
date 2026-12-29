import { apiClient } from "../api-client";
import type { AuditLogPage, AuditLogQuery } from "./audit-logs.types";

export const auditLogsKeys = {
  all: ["audit-logs"] as const,
  list: (query: AuditLogQuery) => ["audit-logs", query] as const,
};

export const auditLogsApi = {
  list(query: AuditLogQuery): Promise<{ data: AuditLogPage }> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === "") continue;
      params.set(key, String(value));
    }
    return apiClient.get<{ data: AuditLogPage }>(`/audit-logs?${params.toString()}`);
  },
};
