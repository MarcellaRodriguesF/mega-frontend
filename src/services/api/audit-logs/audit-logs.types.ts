export type AuditEntityType =
  | "USER"
  | "ACCESS_PROFILE"
  | "COMPANY"
  | "UNIT"
  | "PROVIDER"
  | "UNIT_CONNECTIVITY"
  | "PROFESSIONAL_FUNCTION";

export interface AuditLogItem {
  id: string;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  /** Campos alterados ({ campo: { from, to } }) ou detalhes da ação. Nunca contém senhas ou tokens. */
  changes: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  /** null quando o autor foi removido ou a ação foi do próprio sistema. */
  actor: { id: string; name: string | null; email: string } | null;
}

export interface AuditLogQuery {
  entityType?: AuditEntityType;
  action?: string;
  actorUserId?: string;
  /** AAAA-MM-DD (dia inteiro no fuso de Brasília). */
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export interface AuditLogPage {
  items: AuditLogItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
