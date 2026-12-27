export type DashboardView = "all" | "mine";

export interface AnalyticsFilters {
  companyId?: string;
  implementationId?: string;
  responsibleId?: string;
  from?: string;
  to?: string;
  view?: DashboardView;
}

export interface Comparison {
  current: number;
  previous: number;
  variation: number | null;
}

export interface DashboardPeriod {
  from: string;
  to: string;
}

export interface DashboardImplementationItem {
  id: string;
  name: string;
  status: string;
  clientName: string | null;
  responsible: string | null;
  currentExpectedCompletionAt: string | null;
  deadlineStatus: string;
  daysOverdue: number | null;
  activityCount: number;
  completedActivityCount: number;
  progress: number;
}

export interface DashboardActivityItem {
  id: string;
  name: string;
  status: string;
  plannedEndAt: string | null;
  completedAt: string | null;
  deadlineStatus: string;
  daysOverdue: number | null;
  implementation: { id: string; name: string } | null;
  responsible: string | null;
}

export interface DashboardTicketItem {
  id: string;
  number: number;
  name: string;
  status: "OPEN" | "IN_PROGRESS" | "CLOSED";
  openedAt: string;
  closedAt: string | null;
  clientName: string;
  responsible: string | null;
}

export interface DashboardDailyReportItem {
  id: string;
  number: number;
  reportDate: string;
  status: string;
  workLabel: string | null;
  clientName: string | null;
  createdByName: string;
  approvedByName: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
}

export interface DashboardAttentionItem {
  key: string;
  label: string;
  description: string;
  count: number;
  tone: "red" | "yellow" | "blue";
  href: string;
}

export interface DashboardData {
  period: DashboardPeriod;
  previousPeriod: DashboardPeriod;
  view: DashboardView;
  parameters: { dueSoonDays: number; staleDailyReportDays: number };
  implementations: {
    counts: { total: number; inProgress: number; overdue: number; completed: number; awaitingAssignment: number; awaitingReceipt: number };
    started: Comparison;
    completedInPeriod: Comparison;
    watchlist: DashboardImplementationItem[];
  } | null;
  activities: {
    counts: { notStarted: number; inProgress: number; overdue: number; dueSoon: number };
    completedInPeriod: Comparison;
    overdue: DashboardActivityItem[];
    dueSoon: DashboardActivityItem[];
    recentlyCompleted: DashboardActivityItem[];
  } | null;
  tickets: {
    counts: { open: number; inProgress: number; unassigned: number };
    opened: Comparison;
    closed: Comparison;
    averageResolutionHours: number | null;
    implementationFilterIgnored: boolean;
    oldestOpen: DashboardTicketItem[];
    recentlyClosed: DashboardTicketItem[];
  } | null;
  dailyReports: {
    counts: { inReview: number; open: number; inPeriod: number; interruptedActivities: number; staleWorks: number };
    approved: Comparison;
    latest: DashboardDailyReportItem[];
    reviewQueue: DashboardDailyReportItem[];
    recentlyApproved: DashboardDailyReportItem[];
    staleWorks: { implementationId: string; name: string; lastReportDate: string; daysWithoutReport: number }[];
  } | null;
  attention: DashboardAttentionItem[];
}

export interface AnalyticsFilterOptions {
  companies: { id: string; name: string }[];
  implementations: { id: string; name: string; companyId: string | null; status: string }[];
  responsibles: { id: string; name: string }[];
}
