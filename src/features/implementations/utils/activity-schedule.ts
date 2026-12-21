import type { ImplementationActivity } from "@/services/api/implementations/implementations.types";

/**
 * Utilidades de cronograma compartilhadas entre o Gantt e a lista de etapas
 * (antes só dentro do Gantt). Nenhuma regra nova: atraso e bloqueio seguem o
 * que o cronograma já exibia.
 */

export function dayNumber(value: string) {
  return Date.parse(`${value}T00:00:00.000Z`) / 86_400_000;
}

/** Dias corridos, incluindo início e término (regra do planejamento). */
export function inclusiveDays(start: string, end: string) {
  if (!start || !end || end < start) return "";
  return String(dayNumber(end) - dayNumber(start) + 1);
}

export function localToday(now: Date = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function shortDate(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`))
    : "Sem data";
}

/** Mesmo critério da barra vermelha do Gantt: não concluída e término planejado já passou. */
export function isActivityLate(activity: Pick<ImplementationActivity, "status" | "plannedEndAt">, today: string) {
  return activity.status !== "COMPLETED" && Boolean(activity.plannedEndAt) && activity.plannedEndAt!.slice(0, 10) < today;
}

/** Bloqueada: não concluída com alguma predecessora pendente (mesma regra do backend). */
export function pendingPredecessors(activity: Pick<ImplementationActivity, "status" | "predecessors">) {
  if (activity.status === "COMPLETED") return [];
  return activity.predecessors.filter((item) => item.status !== "COMPLETED");
}

export function progressOf(activities: Pick<ImplementationActivity, "status">[]) {
  if (!activities.length) return 0;
  return Math.round((activities.filter((activity) => activity.status === "COMPLETED").length / activities.length) * 100);
}
