import type { ApiSuccess } from "../auth/auth.types";
import type { ActivityDeadlineStatus, ActivitySituation } from "../activities/activities.types";
import type { ImplementationDeadlineStatus } from "../implementations/implementations.types";

export type MapLocationIssue = "NO_UNIT" | "UNIT_WITHOUT_COORDINATES";

/** Posição herdada da unidade vinculada; `issue` explica a ausência. */
export type MapRecordLocation =
  | { unitId: string; latitude: number; longitude: number; issue: null }
  | { unitId: string | null; latitude: null; longitude: null; issue: MapLocationIssue };

export interface MapUnit {
  id: string;
  name: string;
  status: string;
  companyName: string;
  address: string | null;
  latitude: number;
  longitude: number;
  /** `null` quando o usuário não tem acesso ao módulo correspondente. */
  openImplementations: number | null;
  pendingActivities: number | null;
}

export interface MapImplementation {
  id: string;
  name: string;
  status: string;
  deadlineStatus: ImplementationDeadlineStatus;
  daysOverdue: number | null;
  companyName: string | null;
  unitName: string | null;
  responsible: { id: string; name: string } | null;
  originalExpectedCompletionAt: string | null;
  currentExpectedCompletionAt: string | null;
  pendingActivities: number;
  overdueActivities: number;
  location: MapRecordLocation;
}

export interface MapActivity {
  id: string;
  name: string;
  status: string;
  deadlineStatus: ActivityDeadlineStatus;
  daysOverdue: number | null;
  plannedStartAt: string | null;
  plannedEndAt: string | null;
  implementation: { id: string; name: string } | null;
  companyName: string | null;
  unitName: string | null;
  executors: string[];
  supervisor: string | null;
  blocked: boolean;
  pendingPredecessors: string[];
  location: MapRecordLocation;
}

export interface MapOption {
  id: string;
  name: string;
}

export interface OperationalMapData {
  referenceDate: string;
  layers: { units: boolean; implementations: boolean; activities: boolean };
  truncated: { implementations: boolean; activities: boolean };
  units: MapUnit[];
  implementations: MapImplementation[];
  activities: MapActivity[];
  options: {
    companies: MapOption[];
    units: (MapOption & { companyId: string })[];
    responsibles: MapOption[];
    executors: MapOption[];
  };
}

export type MapImplementationSituation = "WAITING_ASSIGNMENT" | "WAITING_RECEIPT" | "IN_PROGRESS" | "OVERDUE";
export type MapActivityStatus = "NOT_STARTED" | "IN_PROGRESS";

export interface OperationalMapFilters {
  companyId?: string;
  unitId?: string;
  implementationSituation?: MapImplementationSituation;
  activityStatus?: MapActivityStatus;
  activitySituation?: ActivitySituation;
  responsibleId?: string;
  executorId?: string;
}

export type OperationalMapResponse = ApiSuccess<OperationalMapData>;
