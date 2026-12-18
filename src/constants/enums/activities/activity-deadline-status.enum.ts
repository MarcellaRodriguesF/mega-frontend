import type { StatusBadgeColor } from "@/components/ui/StatusBadge/StatusBadge";
import type {
  ActivityDeadlineStatus,
  ActivitySituation,
} from "@/services/api/activities/activities.types";

/**
 * Situação do prazo calculada pelo backend a partir da data planejada de
 * conclusão (fuso de São Paulo). Não há classificação "em risco".
 */
const labels: Record<ActivityDeadlineStatus, string> = {
  OVERDUE: "Atrasada",
  DUE_TODAY: "Vence hoje",
  ON_TIME: "No prazo",
  NO_DATES: "Sem datas planejadas",
  AWAITING_HANDOFF: "Implantação em passagem",
  IMPLEMENTATION_CLOSED: "Implantação encerrada",
  COMPLETED: "Concluída",
};

const colors: Record<ActivityDeadlineStatus, StatusBadgeColor> = {
  OVERDUE: "red",
  DUE_TODAY: "yellow",
  ON_TIME: "green",
  NO_DATES: "gray",
  AWAITING_HANDOFF: "blue",
  IMPLEMENTATION_CLOSED: "gray",
  COMPLETED: "gray",
};

export function ActivityDeadlineLabel(
  status: ActivityDeadlineStatus,
  daysOverdue?: number | null,
) {
  if (status === "OVERDUE" && daysOverdue) {
    return `Atrasada há ${daysOverdue} ${daysOverdue === 1 ? "dia" : "dias"}`;
  }
  return labels[status] ?? status;
}

export function ActivityDeadlineColor(status: ActivityDeadlineStatus): StatusBadgeColor {
  return colors[status] ?? "gray";
}

export const ACTIVITY_SITUATION_OPTIONS: { value: ActivitySituation; label: string }[] = [
  { value: "OVERDUE", label: "Atrasadas" },
  { value: "TODAY", label: "Para hoje" },
  { value: "UPCOMING", label: "Próximas" },
  { value: "BLOCKED", label: "Bloqueadas" },
];
