import { apiClient } from "../api-client";
import type { ApiSuccess } from "../auth/auth.types";
import type {
  Ticket,
  TicketCatalogs,
  TicketEventsPage,
  TicketImportPreview,
  TicketPage,
  TicketQuery,
  TicketReason,
  TicketStats,
  TicketStatus,
  TicketUnitOption,
  TicketWrite,
  TicketAttachment,
} from "./tickets.types";
import { openDocumentPreview } from "../documents/document-files";

function queryString(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "") query.set(key, String(value));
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
  URL.revokeObjectURL(url);
}

export const ticketsApi = {
  attachments: (id: string) => apiClient.get<ApiSuccess<TicketAttachment[]>>(`/tickets/${id}/attachments`),
  uploadAttachment: (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient.post<ApiSuccess<TicketAttachment>>(`/tickets/${id}/attachments`, form);
  },
  deleteAttachment: (id: string, attachmentId: string) =>
    apiClient.delete<ApiSuccess<null>>(`/tickets/${id}/attachments/${attachmentId}`),
  downloadAttachment: (id: string, attachment: TicketAttachment) =>
    download(`/tickets/${id}/attachments/${attachment.id}/file?disposition=attachment`, attachment.fileName),
  async previewAttachment(id: string, attachment: TicketAttachment) {
    const file = await apiClient.getBlob(`/tickets/${id}/attachments/${attachment.id}/file?disposition=inline`);
    openDocumentPreview(file.blob, file.fileName || attachment.fileName);
  },
  catalogs: () => apiClient.get<ApiSuccess<TicketCatalogs>>("/tickets/catalog"),
  units: (companyId: string) =>
    apiClient.get<ApiSuccess<TicketUnitOption[]>>(
      `/tickets/catalog/companies/${companyId}/units`,
    ),
  reasons: (includeInactive = false) =>
    apiClient.get<ApiSuccess<TicketReason[]>>(
      `/tickets/reasons${queryString({ includeInactive: includeInactive ? "true" : undefined })}`,
    ),
  createReason: (data: { name: string; description: string | null }) =>
    apiClient.post<ApiSuccess<TicketReason>>("/tickets/reasons", data),
  updateReason: (
    id: string,
    data: Partial<Pick<TicketReason, "name" | "description" | "isActive">>,
  ) =>
    apiClient.patch<ApiSuccess<TicketReason>>(`/tickets/reasons/${id}`, data),
  list: (query: TicketQuery = {}) =>
    apiClient.get<ApiSuccess<TicketPage>>(
      `/tickets${queryString(query as Record<string, string | number | undefined>)}`,
    ),
  stats: (query: TicketQuery = {}) =>
    apiClient.get<ApiSuccess<TicketStats>>(
      `/tickets/stats${queryString(query as Record<string, string | number | undefined>)}`,
    ),
  findById: (id: string) => apiClient.get<ApiSuccess<Ticket>>(`/tickets/${id}`),
  create: (data: TicketWrite) =>
    apiClient.post<ApiSuccess<Ticket>>("/tickets", data),
  update: (id: string, data: Partial<TicketWrite>) =>
    apiClient.patch<ApiSuccess<Ticket>>(`/tickets/${id}`, data),
  start: (id: string, reason?: string) =>
    apiClient.post<ApiSuccess<Ticket>>(`/tickets/${id}/start`, { reason }),
  close: (id: string, input?: { reason?: string; closedAt?: string }) =>
    apiClient.post<ApiSuccess<Ticket>>(`/tickets/${id}/close`, input ?? {}),
  reopen: (id: string, reason?: string) =>
    apiClient.post<ApiSuccess<Ticket>>(`/tickets/${id}/reopen`, { reason }),
  /**
   * Atualização operacional: novo status, descrição ou ambos. `requestId`
   * torna o envio idempotente (repetição devolve o registro já gravado).
   */
  registerUpdate: (
    id: string,
    input: { status?: TicketStatus; description?: string; closedAt?: string; requestId: string },
  ) => apiClient.post<ApiSuccess<Ticket>>(`/tickets/${id}/updates`, input),
  delete: (id: string) => apiClient.delete<ApiSuccess<null>>(`/tickets/${id}`),
  events: (id: string, page = 1, pageSize = 25) =>
    apiClient.get<ApiSuccess<TicketEventsPage>>(
      `/tickets/${id}/events${queryString({ page, pageSize })}`,
    ),
  async export(query: TicketQuery, format: "csv" | "xlsx") {
    await download(
      `/tickets/export${queryString({ ...query, format } as Record<string, string | number | undefined>)}`,
      `chamados.${format}`,
    );
  },
  async downloadTemplate(format: "csv" | "xlsx") {
    await download(
      `/tickets/import-template${queryString({ format })}`,
      `modelo-chamados.${format}`,
    );
  },
  previewImport(file: File, mapping?: Record<string, string | undefined>) {
    const form = new FormData();
    form.append("file", file, file.name);
    if (mapping) form.append("mapping", JSON.stringify(mapping));
    return apiClient.post<ApiSuccess<TicketImportPreview>>(
      "/tickets/import/preview",
      form,
    );
  },
  importFile(
    file: File,
    options: {
      mapping?: Record<string, string | undefined>;
      importValidRowsOnly: boolean;
    },
  ) {
    const form = new FormData();
    form.append("file", file, file.name);
    if (options.mapping)
      form.append("mapping", JSON.stringify(options.mapping));
    form.append("importValidRowsOnly", String(options.importValidRowsOnly));
    return apiClient.post<
      ApiSuccess<{
        imported: number;
        ignored: number;
        invalid: number;
        possibleDuplicates: number;
        issues: { line: number; field: string; message: string }[];
      }>
    >("/tickets/import", form);
  },
};

export type { TicketStatus };
