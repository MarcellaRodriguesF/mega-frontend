import type { StatusBadgeColor } from "@/components/ui/StatusBadge/StatusBadge";
import type { ImplementationDeadlineStatus } from "@/services/api/implementations/implementations.types";

const labels: Record<ImplementationDeadlineStatus, string> = {
  OVERDUE: "Atrasada",
  ON_TIME: "No prazo",
  NO_FORECAST: "Sem previsão",
  AWAITING_HANDOFF: "Em passagem",
  COMPLETED: "Concluída",
  CANCELLED: "Cancelada",
};

const colors: Record<ImplementationDeadlineStatus, StatusBadgeColor> = {
  OVERDUE: "red",
  ON_TIME: "green",
  NO_FORECAST: "yellow",
  AWAITING_HANDOFF: "blue",
  COMPLETED: "gray",
  CANCELLED: "gray",
};

export function ImplementationDeadlineLabel(status: ImplementationDeadlineStatus, daysOverdue?: number | null) {
  if (status === "OVERDUE" && daysOverdue) {
    return `Atrasada há ${daysOverdue} ${daysOverdue === 1 ? "dia" : "dias"}`;
  }
  return labels[status] ?? status;
}

export function ImplementationDeadlineColor(status: ImplementationDeadlineStatus): StatusBadgeColor {
  return colors[status] ?? "gray";
}
