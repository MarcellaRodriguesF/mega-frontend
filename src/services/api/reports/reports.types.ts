import type { AnalyticsFilters } from "../dashboard/dashboard.types";

export type ValueFormat = "text" | "number" | "percent" | "date" | "datetime" | "hours" | "days";
export type ReportCategory = "implementations" | "activities" | "tickets" | "daily-reports" | "units";
export type ReportFilterKey = "period" | "company" | "implementation" | "responsible" | "status" | "view";
export type CellValue = string | number | null;

export interface ReportSummary {
  key: string;
  category: ReportCategory;
  categoryLabel: string;
  title: string;
  description: string;
  filters: ReportFilterKey[];
  periodMode: "none" | "optional" | "default";
  defaultDays: number | null;
  periodField: string | null;
  statusOptions: { value: string; label: string }[];
  customizable: boolean;
}

export interface ReportColumn {
  key: string;
  label: string;
  format?: ValueFormat;
  optional?: boolean;
  linkKey?: string;
}

export interface ReportKpi {
  label: string;
  value: number | null;
  format: ValueFormat;
  hint?: string;
}

export interface ReportChart {
  type: "bar" | "column";
  title: string;
  format: ValueFormat;
  series: { key: string; label: string }[];
  points: { label: string; values: Record<string, number> }[];
}

export interface ReportData {
  report: ReportSummary;
  period: { from: string; to: string } | null;
  appliedFilters: { label: string; value: string }[];
  generatedAt: string;
  kpis: ReportKpi[];
  chart: ReportChart | null;
  columns: ReportColumn[];
  rows: Record<string, CellValue>[];
  notes: string[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ReportQuery extends AnalyticsFilters {
  status?: string;
  columns?: string;
  page?: number;
  pageSize?: number;
}
