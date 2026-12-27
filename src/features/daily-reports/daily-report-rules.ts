/**
 * Diário de Obra — rótulos e cálculos usados na tela. O backend recalcula e
 * decide (daily-reports.rules.ts); aqui só se antecipa o resultado para o
 * usuário ver a evolução enquanto digita.
 */
import type { StatusBadgeColor } from "@/components/ui/StatusBadge/StatusBadge";
import type { DailyReportActivityStatus, DailyReportStatus } from "@/services/api/daily-reports/daily-reports.types";
import type { DraftContent } from "./offline-store";

export const REPORT_STATUS_LABEL: Record<DailyReportStatus, string> = {
  DRAFT: "Rascunho",
  IN_PROGRESS: "Em preenchimento",
  IN_REVIEW: "Em análise",
  APPROVED: "Aprovado",
  REJECTED: "Reprovado",
  RECTIFIED: "Retificado",
};

export const REPORT_STATUS_COLOR: Record<DailyReportStatus, StatusBadgeColor> = {
  DRAFT: "gray",
  IN_PROGRESS: "yellow",
  IN_REVIEW: "blue",
  APPROVED: "green",
  REJECTED: "red",
  RECTIFIED: "purple",
};

export const ACTIVITY_STATUS_LABEL: Record<DailyReportActivityStatus, string> = {
  NOT_STARTED: "Não iniciada",
  IN_PROGRESS: "Em andamento",
  COMPLETED: "Finalizada",
  SUSPENDED: "Suspensa",
  NOT_EXECUTED: "Não executada",
};

export const ACTIVITY_STATUS_COLOR: Record<DailyReportActivityStatus, StatusBadgeColor> = {
  NOT_STARTED: "gray",
  IN_PROGRESS: "yellow",
  COMPLETED: "green",
  SUSPENDED: "purple",
  NOT_EXECUTED: "red",
};

export const ACTIVITY_STATUS_OPTIONS = (Object.keys(ACTIVITY_STATUS_LABEL) as DailyReportActivityStatus[]).map((value) => ({
  value,
  label: ACTIVITY_STATUS_LABEL[value],
}));

export const REPORT_STATUS_OPTIONS = (Object.keys(REPORT_STATUS_LABEL) as DailyReportStatus[]).map((value) => ({
  value,
  label: REPORT_STATUS_LABEL[value],
}));

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Mesma regra do backend: quantidade orçada > 0 é base; sem base, o status decide; senão null. */
export function computeProgress(status: DailyReportActivityStatus, planned: number | null, executed: number | null): number | null {
  if (planned !== null && planned > 0 && executed !== null) return Math.min(100, Math.max(0, round2((executed / planned) * 100)));
  if (status === "COMPLETED") return 100;
  if (status === "NOT_STARTED" || status === "NOT_EXECUTED") return 0;
  return null;
}

export function formatPercent(value: number) {
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value)}%`;
}

export function formatQuantity(value: number | null) {
  return value === null ? "0" : new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(value);
}

export function formatDate(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

export function formatDateTime(iso: string | null) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

/** Hoje (data local do aparelho) em AAAA-MM-DD. */
export function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  // Fallback para navegadores antigos em contexto não seguro.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    return (char === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}

/** Mensagem amigável para os códigos de erro do módulo. */
export function dailyReportErrorMessage(error: unknown, fallback = "Não foi possível concluir a operação.") {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
    const details = "details" in error && Array.isArray(error.details) ? (error.details as { message: string; field?: string }[]) : [];
    const listed = details.filter((item) => item.field !== "existingId" && item.field !== "version").map((item) => item.message);
    return listed.length ? `${error.message} ${listed.join(" ")}` : error.message;
  }
  return fallback;
}

/**
 * Linhas recém-adicionadas e ainda sem o mínimo exigido (nome da atividade,
 * função e profissional/fornecedor) ficam só no aparelho até serem preenchidas.
 */
export function completeRowsOnly(content: DraftContent): DraftContent {
  const validRoots = new Set(content.activities.filter((item) => !item.parentId && item.name.trim()).map((item) => item.id));
  return {
    ...content,
    labor: content.labor.filter((item) => item.role.trim() && (item.userId || item.providerId || item.professionalName?.trim() || item.companyName?.trim())),
    activities: content.activities.filter((item) => item.name.trim() && (!item.parentId || validRoots.has(item.parentId))),
  };
}

