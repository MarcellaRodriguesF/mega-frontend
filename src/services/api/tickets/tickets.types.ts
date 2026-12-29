import type { ApiSuccess } from "../auth/auth.types";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "CLOSED";
export interface TicketReason {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
}
export interface TicketCatalogs {
  companies: { id: string; tradeName: string }[];
  providers: { id: string; name: string }[];
  reasons: { id: string; name: string }[];
  users: { id: string; name: string | null; email: string }[];
}
/** Anexo (evidência) do chamado. O arquivo só é obtido pela API autenticada. */
export interface TicketAttachment {
  id: string;
  ticketId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string | null;
  uploadedByName: string;
  createdAt: string;
  canDelete: boolean;
}

export interface Ticket {
  id: string;
  number: number;
  name: string;
  description: string | null;
  companyId: string;
  unitId: string | null;
  providerId: string;
  reasonId: string;
  assignedToId: string | null;
  creatorName: string;
  status: TicketStatus;
  openedAt: string;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  company: { id: string; tradeName: string };
  unit: { id: string; name: string; companyId: string } | null;
  provider: { id: string; name: string };
  reason: { id: string; name: string; isActive: boolean };
  assignedTo: { id: string; name: string | null; email: string } | null;
  createdBy: { id: string; name: string | null; email: string } | null;
  durationSeconds: number;
  durationLabel: string;
}
export interface TicketEvent {
  id: string;
  ticketId: string;
  actorUserId: string | null;
  actorName: string;
  eventType: string;
  description: string;
  previousValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  reason: string | null;
  createdAt: string;
}
export interface TicketPage {
  items: Ticket[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export interface TicketEventsPage {
  items: TicketEvent[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export interface TicketQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  companyId?: string;
  unitId?: string;
  providerId?: string;
  reasonId?: string;
  status?: TicketStatus | "";
  openedFrom?: string;
  openedTo?: string;
  closedFrom?: string;
  closedTo?: string;
  sortBy?:
    | "openedAt"
    | "closedAt"
    | "name"
    | "number"
    | "status"
    | "createdAt"
    | "company"
    | "unit"
    | "provider"
    | "reason";
  sortDirection?: "asc" | "desc";
}
/** Unidade do cliente com o provedor da conectividade ativa (null: sem provedor vinculado). */
export interface TicketUnitOption {
  id: string;
  name: string;
  companyId: string;
  provider: { id: string; name: string } | null;
}
export interface TicketWrite {
  name?: string;
  description?: string;
  companyId: string;
  unitId: string | null;
  /** Omitido quando a unidade define o provedor (o backend resolve e valida). */
  providerId?: string;
  reasonId: string;
  assignedToId?: string | null;
  status?: TicketStatus;
  openedAt?: string;
  closedAt?: string | null;
}
export interface TicketStats {
  total: number;
  byStatus: Record<TicketStatus, number>;
  byProvider: { id: string; name: string; count: number }[];
  byCompany: { id: string; name: string; count: number }[];
  byReason: { id: string; name: string; count: number }[];
}
export interface TicketImportIssue {
  line: number;
  field: string;
  message: string;
}
export interface TicketImportPreview {
  headers: string[];
  mapping: Record<string, string | undefined>;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  possibleDuplicates: number;
  rows: {
    line: number;
    values: Record<string, string | null>;
    valid: boolean;
    possibleDuplicate: boolean;
    errors: TicketImportIssue[];
  }[];
  issues: TicketImportIssue[];
}
export type TicketResponse = ApiSuccess<Ticket>;
export type TicketsResponse = ApiSuccess<TicketPage>;
export type TicketEventsResponse = ApiSuccess<TicketEventsPage>;
