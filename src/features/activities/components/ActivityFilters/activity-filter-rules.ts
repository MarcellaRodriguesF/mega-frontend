import type { ActivityCentralFilters, ActivityScope } from "@/services/api/activities/activities.types";

/** Filtros editados no drawer (a aba Todas/Minhas e os cards de situação ficam na página). */
export type ActivityDrawerFilters = Omit<ActivityCentralFilters, "assignee" | "situation">;

/**
 * Mudança de um campo do drawer com as dependências da Central de Atividades:
 * unidade e implantação dependem do cliente; implantação depende da unidade.
 * "all" volta para "sem filtro" (Vínculo volta para "all").
 */
export function activityDraftChange(key: keyof ActivityDrawerFilters, rawValue: string): Partial<ActivityDrawerFilters> {
  const value = rawValue === "all" || rawValue === "" ? undefined : rawValue;
  const changes: Partial<ActivityDrawerFilters> = { [key]: value };
  if (key === "companyId") Object.assign(changes, { unitId: undefined, implementationId: undefined });
  if (key === "unitId") changes.implementationId = undefined;
  if (key === "scope") changes.scope = (value ?? "all") as ActivityScope;
  return changes;
}
