/** Contratos do módulo Diário de Obra (espelham src/modules/daily-reports no backend). */

export type DailyReportStatus = "DRAFT" | "IN_PROGRESS" | "IN_REVIEW" | "APPROVED" | "REJECTED" | "RECTIFIED";
export type DailyReportActivityStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "SUSPENDED" | "NOT_EXECUTED";
export type DailyReportAction = "edit" | "submit" | "approve" | "reject" | "rectify" | "delete" | "addPhoto" | "adjustProgress";

export interface ActionState {
  allowed: boolean;
  reason: string | null;
  code: string | null;
}

export interface WeatherCondition {
  id: string;
  name: string;
  workable: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface WeatherPeriod {
  conditionId: string;
  name: string;
  workable: boolean;
}

export interface DailyReportLabor {
  id?: string;
  role: string;
  quantity: number;
  userId: string | null;
  providerId: string | null;
  professionalName: string | null;
  companyName: string | null;
  notes: string | null;
}

export interface DailyReportActivity {
  id: string;
  parentId: string | null;
  code: string;
  activityId: string | null;
  activityName: string | null;
  plannedActivity: { id: string; name: string; status: string; stageName: string | null } | null;
  name: string;
  description: string | null;
  status: DailyReportActivityStatus;
  statusLabel: string;
  plannedQuantity: number | null;
  executedQuantity: number | null;
  unit: string | null;
  progressPercent: number;
  progressManual: boolean;
  computedProgress: number | null;
  notes: string | null;
}

export interface DailyReportPhoto {
  id: string;
  dailyReportActivityId: string | null;
  locationLabel: string | null;
  caption: string | null;
  takenAt: string | null;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sortOrder: number;
  uploadedById: string | null;
  uploaderName: string;
  createdAt: string;
}

export interface DailyReportDetail {
  id: string;
  number: number;
  reportDate: string;
  reportDateLong: string;
  weekday: string;
  status: DailyReportStatus;
  statusLabel: string;
  revision: number;
  version: number;
  /** Obra/serviço em texto livre (opcional). */
  workName: string | null;
  /** Identificação exibida: obra/serviço ou nome da implantação. */
  workLabel: string | null;
  /** Vínculos opcionais: o diário pode existir sem cliente e sem implantação. */
  implementation: { id: string; name: string; status: string; unitName: string | null } | null;
  company: { id: string | null; name: string; tradeName: string } | null;
  weather: { morning: WeatherPeriod | null; afternoon: WeatherPeriod | null; notes: string | null };
  notes: string | null;
  createdBy: { id: string | null; name: string };
  createdAt: string;
  submittedAt: string | null;
  approvedBy: { id: string | null; name: string } | null;
  approvedAt: string | null;
  rejectedReason: string | null;
  labor: DailyReportLabor[];
  activities: DailyReportActivity[];
  photos: DailyReportPhoto[];
  photoGroups: { key: string; title: string; photoIds: string[] }[];
  totals: { workers: number; activities: number; photos: number };
  updatedAt: string;
  actions: Record<DailyReportAction, ActionState>;
  submitIssues: string[];
}

export interface DailyReportListItem {
  id: string;
  number: number;
  reportDate: string;
  weekday: string;
  status: DailyReportStatus;
  statusLabel: string;
  revision: number;
  workName: string | null;
  workLabel: string | null;
  implementation: { id: string; name: string } | null;
  company: { id: string | null; name: string } | null;
  createdBy: { id: string | null; name: string };
  approvedBy: { id: string | null; name: string } | null;
  morningConditionName: string | null;
  afternoonConditionName: string | null;
  workers: number;
  activities: number;
  photos: number;
  updatedAt: string;
}

export interface DailyReportPage {
  items: DailyReportListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  counts: Record<DailyReportStatus, number>;
}

export interface DailyReportQuery {
  implementationId?: string;
  companyId?: string;
  status?: DailyReportStatus;
  from?: string;
  to?: string;
  createdBy?: "ALL" | "MINE";
  search?: string;
  sortBy?: DailyReportSortKey;
  sortDirection?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export type DailyReportSortKey = "number" | "reportDate" | "status" | "createdBy";

export interface DailyReportCompanyOption {
  id: string;
  tradeName: string;
}

/** Último diário da mesma obra com mão de obra (opção de copiar na abertura). */
export interface PreviousLabor {
  id: string;
  number: number;
  reportDate: string;
  rows: number;
  workers: number;
}

export interface DailyReportLinks {
  companyId: string | null;
  implementationId: string | null;
  workName: string | null;
}

export interface CreateDailyReportInput extends DailyReportLinks {
  reportDate: string;
  copyLaborFromPrevious: boolean;
}

export interface ExportPdfParams {
  implementationId?: string;
  companyId?: string;
  from?: string;
  to?: string;
  scope: "approved" | "all";
  title?: string;
}

export interface DailyReportImplementationOption {
  id: string;
  name: string;
  status: string;
  companyId: string | null;
  companyName: string | null;
  unitName: string | null;
  dailyReportCount: number;
  canOpenDailyReport: boolean;
}

export interface LaborSuggestions {
  users: { id: string; name: string; professionalFunction?: string | null }[];
  providers: { id: string; name: string }[];
  recent: { role: string; professionalName: string | null; companyName: string | null; userId: string | null; providerId: string | null }[];
  roles: string[];
}

export interface PlannedActivityOption {
  id: string;
  name: string;
  description: string | null;
  status: string;
  plannedStartAt: string | null;
  plannedEndAt: string | null;
  stage: { id: string; name: string } | null;
  execution: { executedTotal: number; lastPlannedQuantity: number | null; unit: string | null; lastReportDate: string | null; entries: number };
}

export interface ActivityExecution {
  id: string;
  name: string;
  description: string | null;
  status: DailyReportActivityStatus;
  plannedQuantity: number | null;
  executedQuantity: number | null;
  unit: string | null;
  progressPercent: number;
  dailyReport: { id: string; number: number; reportDate: string; status: DailyReportStatus; statusLabel: string };
}

export interface DailyReportEvent {
  id: string;
  actorName: string;
  eventType: string;
  description: string;
  previousValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  reason: string | null;
  createdAt: string;
}

export interface DailyReportEventsPage {
  items: DailyReportEvent[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Conteúdo editável enviado no salvamento progressivo. */
export interface DailyReportContentInput extends DailyReportLinks {
  version: number;
  morningConditionId: string | null;
  afternoonConditionId: string | null;
  weatherNotes: string | null;
  notes: string | null;
  labor: Omit<DailyReportLabor, "id">[];
  activities: {
    id: string;
    parentId: string | null;
    activityId: string | null;
    name: string;
    description: string | null;
    status: DailyReportActivityStatus;
    plannedQuantity: number | null;
    executedQuantity: number | null;
    unit: string | null;
    progressPercent: number | null;
    progressManual: boolean;
    notes: string | null;
  }[];
}

export interface PhotoUploadInput {
  file: Blob;
  fileName: string;
  caption?: string | null;
  locationLabel?: string | null;
  dailyReportActivityId?: string | null;
  takenAt?: string | null;
  clientRequestId: string;
  width?: number | null;
  height?: number | null;
}
