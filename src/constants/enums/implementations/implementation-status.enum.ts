import type { StatusBadgeColor } from "@/components/ui/StatusBadge/StatusBadge";

export enum ImplementationStatus {
  WAITING_ASSIGNMENT = "WAITING_ASSIGNMENT",
  WAITING_RECEIPT = "WAITING_RECEIPT",
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export const ImplementationStatusLabel = (
  value?: ImplementationStatus | string,
): string => {
  const map: Record<ImplementationStatus, string> = {
    [ImplementationStatus.WAITING_ASSIGNMENT]: "Aguardando responsável",
    [ImplementationStatus.WAITING_RECEIPT]: "Aguardando recebimento",
    [ImplementationStatus.IN_PROGRESS]: "Em andamento",
    [ImplementationStatus.COMPLETED]: "Concluída",
    [ImplementationStatus.CANCELLED]: "Cancelada",
  };

  if (!value || !(value in map)) return "Não identificado";

  return map[value as ImplementationStatus];
};

export const ImplementationStatusColor = (
  value?: ImplementationStatus | string,
): StatusBadgeColor => {
  const map: Record<ImplementationStatus, StatusBadgeColor> = {
    [ImplementationStatus.WAITING_ASSIGNMENT]: "yellow",
    [ImplementationStatus.WAITING_RECEIPT]: "yellow",
    [ImplementationStatus.IN_PROGRESS]: "blue",
    [ImplementationStatus.COMPLETED]: "green",
    [ImplementationStatus.CANCELLED]: "gray",
  };

  if (!value || !(value in map)) return "gray";

  return map[value as ImplementationStatus];
};
