import type { ApiSuccess } from "../auth/auth.types";
import type { ImplementationStatus } from "@/constants/enums/implementations/implementation-status.enum";
import type { ImplementationWorkStatus } from "@/constants/enums/implementations/implementation-work-status.enum";
import type { ActivityRequirementType } from "@/constants/enums/templates/activity-requirement-type.enum";

export type AssignmentRole = "EXECUTOR" | "SUPERVISOR";

export interface ImplementationProvider {
  id: string;
  name: string | null;
}

export interface ImplementationAddress {
  zipCode: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
}

export interface ActiveConnectivity {
  id: string;
  name: string | null;
  technology: string;
  downloadCapacityMbps: number | null;
  uploadCapacityMbps: number | null;
  responseTimeMs: number | null;
  throughputMbps: number | null;
  rxSignalDbm: number | null;
  publicIp: string | null;
  gatewayIp: string | null;
  localIp: string | null;
  wanIp: string | null;
  networkName: string | null;
  slaPercentage: number | null;
  mttrHours: number | null;
  monitoringEnabled: boolean;
  serviceStartDate: string | null;
  serviceEndDate: string | null;
  observations: string | null;
  provider: { id: string; name: string } | null;
}

export interface ImplementationUnitContext {
  id: string;
  name: string;
  type: string;
  status: string;
  company: {
    id: string;
    tradeName: string;
  };
  address: ImplementationAddress | null;
  activeConnectivity: ActiveConnectivity | null;
}

export interface CatalogCompany {
  id: string;
  tradeName: string;
}

export interface ImplementationResponsibleCandidate { id: string; name: string; professionalFunction?: string | null; }
export type ImplementationResponsibleCandidatesResponse = ApiSuccess<ImplementationResponsibleCandidate[]>;

export interface CatalogTemplate {
  id: string;
  name: string;
  description: string | null;
  stageCount: number;
  activityCount: number;
}

export interface TemplatePreviewActivity {
  id: string;
  name: string;
  description: string | null;
  order: number;
  requirements: { id: string; type: string; isRequired: boolean }[];
}

export interface TemplatePreview {
  id: string;
  name: string;
  description: string | null;
  stages: {
    id: string;
    name: string;
    description: string | null;
    order: number;
    activities: TemplatePreviewActivity[];
  }[];
}

export interface ImplementationSummary {
  id: string;
  name: string;
  status: ImplementationStatus;
  startedAt: string;
  completedAt: string | null;
  unitId: string | null;
  unitName: string | null;
  companyId: string | null;
  companyTradeName: string | null;
  templateId: string | null;
  templateName: string | null;
  initialProvider: ImplementationProvider | null;
  stageCount: number;
  activityCount: number;
  completedActivityCount: number;
  responsible: { id: string; name: string } | null;
  responsibleAssignedAt: string | null;
  receivedAt: string | null;
  originalExpectedCompletionAt: string | null;
  currentExpectedCompletionAt: string | null;
  deadlineStatus: ImplementationDeadlineStatus;
  daysOverdue: number | null;
  /** Presente somente quando a listagem é pedida com includeActivities. */
  activities?: ImplementationSummaryActivity[];
}

/** Situação do prazo calculada pelo backend (mesma regra do painel). */
export type ImplementationDeadlineStatus =
  | "OVERDUE"
  | "ON_TIME"
  | "NO_FORECAST"
  | "AWAITING_HANDOFF"
  | "COMPLETED"
  | "CANCELLED";

/** Valores aceitos pelo filtro de prazo da listagem e do painel. */
export type ImplementationDeadlineFilter = "OVERDUE" | "ON_TIME" | "NO_FORECAST" | "COMPLETED";

export interface ImplementationSummaryActivity {
  id: string;
  name: string;
  status: ImplementationWorkStatus;
  stageName: string | null;
  plannedStartAt: string | null;
  plannedEndAt: string | null;
  completedAt: string | null;
  assignments: { userName: string; role: "EXECUTOR" | "SUPERVISOR" }[];
}

export interface ImplementationPage {
  items: ImplementationSummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ImplementationAssignment {
  id: string;
  userId: string;
  userName: string;
  role: AssignmentRole;
  createdAt: string;
}

export interface ImplementationRequirement {
  id: string;
  sourceRequirementId: string | null;
  type: ActivityRequirementType;
  isRequired: boolean;
  order: number;
  configuration: unknown;
  formSnapshotId: string | null;
  formSnapshot: {
    id: string;
    name: string;
    sourceFormTemplateId: string | null;
  } | null;
  evidenceTypes: { id: string; type: string }[];
}

export interface ImplementationFormField {
  id: string;
  key: string;
  label: string;
  description: string | null;
  type: string;
  placeholder: string | null;
  isRequired: boolean;
  order: number;
  options: unknown;
  isSensitive: boolean;
  connectivityFieldTarget: string | null;
  sourceFormFieldId: string | null;
}

export interface ImplementationFormSnapshot {
  id: string;
  name: string;
  description: string | null;
  status: string;
  sourceFormTemplateId: string | null;
  fields: ImplementationFormField[];
}

export interface ImplementationActivity {
  id: string;
  implementationId: string | null;
  stageId: string | null;
  sourceActivityId: string | null;
  name: string;
  description: string | null;
  order: number;
  status: ImplementationWorkStatus;
  startedAt: string | null;
  completedAt: string | null;
  plannedStartAt: string | null;
  plannedEndAt: string | null;
  plannedDurationDays: number | null;
  planningNotes: string | null;
  predecessors: { dependencyId: string; id: string; name: string; status: string }[];
  successors: { dependencyId: string; id: string; name: string; status: string }[];
  companyId: string | null;
  unitId: string | null;
  unitName: string | null;
  companyTradeName: string | null;
  assignments: ImplementationAssignment[];
  requirements: ImplementationRequirement[];
  formSnapshots: ImplementationFormSnapshot[];
}

export interface ImplementationStage {
  id: string;
  sourceStageId: string | null;
  name: string;
  description: string | null;
  order: number;
  status: ImplementationWorkStatus;
  startedAt: string | null;
  completedAt: string | null;
  plannedStartAt: string | null;
  plannedEndAt: string | null;
  /** Progresso derivado das atividades (a etapa não é concluída automaticamente). */
  activityProgress?: { total: number; completed: number };
  activities: ImplementationActivity[];
}

/** Operação permitida (ou não) pelo estado atual da implantação, calculada no backend. */
export interface ImplementationLifecycleOperation {
  allowed: boolean;
  reason: string | null;
  reasonCode: string | null;
}

export type ImplementationLifecycleOperationName =
  | "EDIT_DATA"
  | "ASSIGN_RESPONSIBLE"
  | "REVISE_FORECAST"
  | "PLANNING"
  | "DAILY_REPORT"
  | "DOCUMENT_UPLOAD"
  | "DOCUMENT_DELETE"
  | "CANCEL"
  | "COMPLETE";

export interface ImplementationLifecycle {
  terminal: boolean;
  totalActivities: number;
  pendingActivities: number;
  operations: Record<ImplementationLifecycleOperationName, ImplementationLifecycleOperation>;
}

export interface CapturedContext {
  companyId: string | null;
  companyTradeName: string | null;
  unitId: string | null;
  unitName: string | null;
  address: ImplementationAddress;
  initialProvider: ImplementationProvider | null;
}

export interface ImplementationDetail {
  id: string;
  name: string;
  description: string | null;
  originalExpectedCompletionAt: string | null;
  currentExpectedCompletionAt: string | null;
  commercialNotes: string | null;
  responsible: { id: string; name: string } | null;
  responsibleAssignedAt: string | null;
  receivedAt: string | null;
  receivedBy: { id: string; name: string | null } | null;
  status: ImplementationStatus;
  startedAt: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  template: {
    id: string | null;
    name: string | null;
    description: string | null;
  } | null;
  captured: CapturedContext;
  unit: ImplementationUnitContext | null;
  directActivities: ImplementationActivity[];
  stages: ImplementationStage[];
  connectivityEditable: false;
  lifecycle: ImplementationLifecycle;
}

export type ImplementationDocumentCategory = "PROPOSAL" | "CONTRACT" | "REFERENCE_SCHEDULE" | "OTHER";

export interface ImplementationDocument {
  id: string;
  implementationId: string;
  category: ImplementationDocumentCategory;
  name: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string;
  uploaderName: string;
  createdAt: string;
  updatedAt: string;
}

export type ImplementationDocumentsResponse = ApiSuccess<ImplementationDocument[]>;
export type ImplementationDocumentResponse = ApiSuccess<ImplementationDocument>;
export interface ImplementationEvent { id: string; actorName: string; eventType: string; description: string; entityType: string | null; entityId: string | null; previousValues: unknown; newValues: unknown; reason: string | null; createdAt: string; }
export interface ImplementationEventsPage { items: ImplementationEvent[]; total: number; page: number; pageSize: number; totalPages: number; }
export type ImplementationEventsResponse = ApiSuccess<ImplementationEventsPage>;

export interface CreateImplementationRequest {
  name: string;
  description: string | null;
  templateId: string | null;
  companyId: string | null;
  unitId: string | null;
  originalExpectedCompletionAt?: string | null;
  commercialNotes?: string | null;
  /** Exige IMPLEMENTATIONS_ASSIGN_RESPONSIBLE; mesmas regras da atribuição avulsa. */
  responsibleUserId?: string | null;
}

export interface ListImplementationsQuery {
  page?: number;
  pageSize?: number;
  unitId?: string;
  companyId?: string;
  status?: ImplementationStatus | "";
  responsibleId?: string;
  deadline?: ImplementationDeadlineFilter | "";
  includeActivities?: boolean;
}

export type ImplementationResponse = ApiSuccess<ImplementationDetail>;
export type ImplementationsResponse = ApiSuccess<ImplementationPage>;
export interface ImplementationDashboard {
  counts: { total?: number; active: number; overdue: number; onTime: number; awaitingAssignment: number; awaitingReceipt: number; completed: number; cancelled?: number };
  /** Indicadores de atividades (null sem ACTIVITIES_ACCESS). Critérios em TECHNICAL.md. */
  activities?: { total: number; notStarted: number; inProgress: number; completed: number; overdue: number; blocked: number; withoutExecutor: number } | null;
  attention: { id: string; name: string; status: string; companyName: string | null; unitName: string | null; responsible: string | null; originalExpectedCompletionAt: string | null; currentExpectedCompletionAt: string | null; daysLate: number; progress: number }[];
  riskCriteria: null;
  filterOptions: { responsibles: { id: string; name: string }[]; companies: { id: string; name: string }[]; units: { id: string; name: string }[] };
}
export interface ImplementationDashboardFilters { responsibleId?: string; companyId?: string; unitId?: string; status?: string; from?: string; to?: string; deadline?: string; }
export type ImplementationDashboardResponse = ApiSuccess<ImplementationDashboard>;
export interface ScheduleImportRow { key: string; name: string; description: string | null; stageName: string | null; stageStartAt?: string | null; stageEndAt?: string | null; startAt: string | null; endAt: string | null; predecessors: string[]; executorEmails: string[]; supervisorEmail?: string | null; }
export interface ScheduleImportPreview { valid: boolean; rowsChecked: number; issues: { row: number; field: string; message: string }[]; }
export type CatalogTemplatesResponse = ApiSuccess<CatalogTemplate[]>;
export type CatalogTemplateResponse = ApiSuccess<TemplatePreview>;
export type CatalogUnitsResponse = ApiSuccess<ImplementationUnitContext[]>;
export type CatalogCompaniesResponse = ApiSuccess<CatalogCompany[]>;
export type StageResponse = ApiSuccess<ImplementationStage>;
