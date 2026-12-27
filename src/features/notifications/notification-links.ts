/**
 * Navegação e rótulos das notificações (Entrega 5). Lógica pura, testada em
 * notification-links.test.ts.
 */

export type NotificationReadFilter = "all" | "unread" | "read";

const ROUTES: Record<string, { path: string; action: string }> = {
  IMPLEMENTATION: { path: "/implementations", action: "Abrir implantação" },
  ACTIVITY: { path: "/activities", action: "Abrir atividade" },
  TICKET: { path: "/tickets", action: "Abrir chamado" },
  DAILY_REPORT: { path: "/daily-reports", action: "Abrir diário de obra" },
};

const SAFE_ID = /^[0-9a-f-]{36}$/i;

/** Rota da entidade relacionada, ou null quando o tipo é desconhecido (notificações antigas). */
export function notificationHref(entityType: string, entityId: string) {
  const route = ROUTES[entityType];
  if (!route || !SAFE_ID.test(entityId)) return null;
  return `${route.path}/${entityId}`;
}

export function notificationActionLabel(entityType: string) {
  return ROUTES[entityType]?.action ?? "Marcar como lida";
}

/** Texto do badge: acima de 99 mostra "99+". */
export function unreadBadgeLabel(count: number) {
  if (count <= 0) return null;
  return count > 99 ? "99+" : String(count);
}

export function parseReadFilter(value: string | null | undefined): NotificationReadFilter {
  return value === "unread" || value === "read" ? value : "all";
}

/** Página válida depois de uma mudança (ex.: marcar a última não lida da última página). */
export function clampPage(page: number, totalPages: number) {
  if (totalPages <= 0) return 1;
  return Math.min(Math.max(1, page), totalPages);
}

/**
 * Atualização automática do contador: a cada 60 s enquanto a aba está visível
 * (o TanStack Query pausa o intervalo em segundo plano) e ao voltar para a aba.
 */
export const UNREAD_COUNT_REFRESH_MS = 60_000;
