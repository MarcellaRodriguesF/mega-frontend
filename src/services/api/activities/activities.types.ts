import type { ApiSuccess } from "../auth/auth.types";
import type { ImplementationWorkStatus } from "@/constants/enums/implementations/implementation-work-status.enum";
import type {
  AssignmentRole,
  ImplementationActivity,
  ImplementationAssignment,
} from "../implementations/implementations.types";

export type ActivityAssigneeView = "ALL" | "MINE";
export type ActivitySituation = "OVERDUE" | "TODAY" | "UPCOMING" | "BLOCKED";
export type ActivityScope = "all" | "independent" | "linked";
export type ActivityDeadlineStatus =
  | "COMPLETED"
  | "OVERDUE"
  | "DUE_TODAY"
  | "ON_TIME"
  | "NO_DATES"
  | "AWAITING_HANDOFF"
  | "IMPLEMENTATION_CLOSED";

export interface ActivityPerson {
  assignmentId: string;
  userId: string;
  userName: string;
  /** Função profissional atual (somente exibição). */
  professionalFunction?: string | null;
}

export interface ActivityDependencyRef {
  dependencyId: string;
  id: string;
  name: string;
  status: ImplementationWorkStatus | string;
}

/** Ação calculada pelo backend: `authorized` decide se o botão aparece. */
export interface ActivityAction {
  authorized: boolean;
  available: boolean;
  reason: string | null;
  reasonCode: string | null;
}

/** Campos derivados comuns à listagem da Central e ao detalhe. */
export interface ActivityDerived {
  company: { id: string | null; name: string | null } | null;
  unit: { id: string | null; name: string | null } | null;
  executors: ActivityPerson[];
  supervisor: ActivityPerson | null;
  deadline: { status: ActivityDeadlineStatus; daysOverdue: number | null };
  dependencies: {
    total: number;
    blocked: boolean;
    pending: ActivityDependencyRef[];
    satisfied: ActivityDependencyRef[];
  };
  actions: { start: ActivityAction; complete: ActivityAction };
}

export interface ActivitySummary extends ActivityDerived {
  id: string;
  name: string;
  description: string | null;
  status: ImplementationWorkStatus;
  startedAt: string | null;
  completedAt: string | null;
  plannedStartAt: string | null;
  plannedEndAt: string | null;
  plannedDurationDays: number | null;
  planningNotes: string | null;
  companyId: string | null;
  companyTradeName: string | null;
  unitId: string | null;
  unitName: string | null;
  implementation: { id: string; name: string; status: string } | null;
  stage: { id: string; name: string } | null;
  assignments: Pick<ImplementationAssignment, "id" | "userId" | "userName" | "role">[];
  independent: boolean;
}

export interface ActivityPage {
  items: ActivitySummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  referenceDate: string;
}

/** Contagens facetadas: cada número considera os demais filtros ativos. */
export interface ActivityCentralSummary {
  total: number;
  referenceDate: string;
  assignee: Record<ActivityAssigneeView, number>;
  status: Record<"ALL" | ImplementationWorkStatus, number>;
  situation: Record<"ALL" | ActivitySituation, number>;
}

export interface ActivityCentralCatalog {
  implementations: {
    id: string;
    name: string;
    status: string;
    companyId: string | null;
    unitId: string | null;
  }[];
  companies: { id: string; name: string }[];
  units: { id: string; name: string; companyId: string }[];
  executors: { id: string; name: string; active: boolean }[];
  supervisors: { id: string; name: string; active: boolean }[];
}

export interface ActivityHistoryEvent {
  id: string;
  eventType: string;
  description: string;
  actorName: string;
  reason: string | null;
  previousValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  createdAt: string;
  implementation: { id: string; name: string };
}

export interface ActivityHistoryPage {
  items: ActivityHistoryEvent[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ActivityPlacement {
  id: string;
  fromImplementationName: string | null;
  toImplementationName: string | null;
  fromStageName: string | null;
  toStageName: string | null;
  userName: string;
  reason: string | null;
  explicitConfirmation: boolean;
  createdAt: string;
}

export interface ActivityDetail extends ImplementationActivity, ActivityDerived {
  independent: boolean;
  implementation: { id: string; name: string; status: string } | null;
  stage: { id: string; name: string } | null;
  placements: ActivityPlacement[];
  referenceDate: string;
  /** Autoria da execução (data e hora em startedAt/completedAt). */
  startedBy?: { id: string; name: string } | null;
  completedBy?: { id: string; name: string } | null;
}

export interface AssignableUser {
  id: string;
  name: string | null;
  email: string;
  professionalFunction?: { name: string } | null;
}

export interface CreateActivityRequest {
  name: string;
  description: string | null;
  companyId: string | null;
  unitId: string | null;
  implementationId: string | null;
  stageId: string | null;
}

/** Filtros da Central (todos combináveis). Valores vazios são ignorados. */
export interface ActivityCentralFilters {
  scope?: ActivityScope;
  assignee?: ActivityAssigneeView;
  status?: ImplementationWorkStatus | "";
  situation?: ActivitySituation | "";
  companyId?: string;
  unitId?: string;
  implementationId?: string;
  executorId?: string;
  supervisorId?: string;
  from?: string;
  to?: string;
  search?: string;
}

export interface ListActivitiesQuery extends ActivityCentralFilters {
  page?: number;
  pageSize?: number;
}

export type ActivityResponse = ApiSuccess<ActivityDetail>;
export type ActivitiesResponse = ApiSuccess<ActivityPage>;
export type AssignableUsersResponse = ApiSuccess<AssignableUser[]>;
export type ActivityCentralSummaryResponse = ApiSuccess<ActivityCentralSummary>;
export type ActivityCentralCatalogResponse = ApiSuccess<ActivityCentralCatalog>;
export type ActivityHistoryResponse = ApiSuccess<ActivityHistoryPage>;
export type { AssignmentRole };
