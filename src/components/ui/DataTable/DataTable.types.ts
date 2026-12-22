import type { ReactNode } from "react";

/** Filtro de lista: editado no FilterDrawer do DataTable e exibido como tag quando aplicado. */
export interface TableFilterOption {
  value: string;
  label: string;
}

export interface TableFilterGroup {
  id: string;
  label: string;
  value: string;
  options: TableFilterOption[];
  onChange: (value: string) => void;
}

export interface DataTableColumn<T> {
  key: keyof T | string;
  header: string;
  render?: (item: T) => ReactNode;
  align?: "left" | "center" | "right";
  width?: string;
  hideOnMobile?: boolean;
  sortable?: boolean;
  mobileRole?: "title" | "status" | "full" | "default";
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  getRowKey: (item: T) => string;

  title?: string;
  description?: string;

  isLoading?: boolean;
  emptyMessage?: string;

  actions?: (item: T) => ReactNode;
  onRowClick?: (item: T) => void;

  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;

  filters?: TableFilterGroup[];
  toolbar?: ReactNode;

  pagination?: boolean;
  pageSizeOptions?: number[];
  sortKey?: string;
  sortDirection?: "asc" | "desc";
  onSortChange?: (key: string, direction: "asc" | "desc") => void;
}
