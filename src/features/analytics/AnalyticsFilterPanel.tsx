"use client";

import type { ReactNode } from "react";

import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import FilterBar from "@/components/ui/FilterDrawer/FilterBar";
import FilterDrawer, { FilterDrawerGroup } from "@/components/ui/FilterDrawer/FilterDrawer";
import { useFilterDraft } from "@/components/ui/FilterDrawer/useFilterDraft";
import { formatPeriod, type ActiveFilter } from "@/components/ui/ActiveFilterTags/ActiveFilterTags";
import Select from "@/components/ui/Select/Select";
import type { AnalyticsFilterOptions, DashboardView } from "@/services/api/dashboard/dashboard.types";
import type { ReportFilterKey } from "@/services/api/reports/reports.types";

export interface AnalyticsFilterState {
  companyId?: string;
  implementationId?: string;
  responsibleId?: string;
  from?: string;
  to?: string;
  view: DashboardView;
  status?: string;
}

export const EMPTY_ANALYTICS_FILTERS: AnalyticsFilterState = { view: "all" };

interface AnalyticsFilterPanelProps {
  value: AnalyticsFilterState;
  onChange: (next: AnalyticsFilterState) => void;
  /** Filtros oferecidos nesta tela/relatório. */
  available: ReportFilterKey[];
  options: AnalyticsFilterOptions | undefined;
  statusOptions?: { value: string; label: string }[];
  /** O que o período filtra (ex.: "data de abertura"). */
  periodLabel?: string;
  /** Valores restaurados por "Limpar" (o Dashboard mantém a visão padrão do perfil). */
  defaults?: AnalyticsFilterState;
  title?: string;
  /** Controles à esquerda da barra (ex.: seletor de visão). */
  leading?: ReactNode;
  /** Ações ao lado do botão Filtros. */
  children?: ReactNode;
  className?: string;
}

/**
 * Filtros do Dashboard e dos Relatórios no padrão da Central de Chamados:
 * botão "Filtros" + Drawer com rascunho, tags dos filtros aplicados removíveis
 * uma a uma, DatePicker da plataforma. "Cliente" e "Empresa" são o mesmo
 * cadastro; "Obra" é a implantação.
 */
export default function AnalyticsFilterPanel({
  value,
  onChange,
  available,
  options,
  statusOptions = [],
  periodLabel = "data",
  defaults = EMPTY_ANALYTICS_FILTERS,
  title = "Filtrar",
  leading,
  children,
  className,
}: AnalyticsFilterPanelProps) {
  const drawer = useFilterDraft<AnalyticsFilterState>(value);
  const has = (key: ReportFilterKey) => available.includes(key);
  const invalidPeriod = Boolean(drawer.draft.from && drawer.draft.to && drawer.draft.from > drawer.draft.to);
  const companyName = (id?: string) => options?.companies.find((item) => item.id === id)?.name;
  const implementationName = (id?: string) => options?.implementations.find((item) => item.id === id)?.name;
  const responsibleName = (id?: string) => options?.responsibles.find((item) => item.id === id)?.name;
  const draftImplementations = (options?.implementations ?? []).filter(
    (item) => !drawer.draft.companyId || item.companyId === drawer.draft.companyId,
  );

  const activeFilters: ActiveFilter[] = [
    has("period") && (value.from || value.to) && {
      key: "period",
      label: `Período (${periodLabel})`,
      value: formatPeriod(value.from, value.to),
      onRemove: () => onChange({ ...value, from: undefined, to: undefined }),
    },
    // Implantação depende do cliente: remover o cliente remove a implantação (como no drawer).
    has("company") && value.companyId && {
      key: "companyId",
      label: "Cliente",
      value: companyName(value.companyId) ?? "Cliente selecionado",
      onRemove: () => onChange({ ...value, companyId: undefined, implementationId: undefined }),
    },
    has("implementation") && value.implementationId && {
      key: "implementationId",
      label: "Implantação / obra",
      value: implementationName(value.implementationId) ?? "Implantação selecionada",
      onRemove: () => onChange({ ...value, implementationId: undefined }),
    },
    has("responsible") && value.view !== "mine" && value.responsibleId && {
      key: "responsibleId",
      label: "Responsável",
      value: responsibleName(value.responsibleId) ?? "Responsável selecionado",
      onRemove: () => onChange({ ...value, responsibleId: undefined }),
    },
    has("status") && value.status && {
      key: "status",
      label: "Status",
      value: statusOptions.find((option) => option.value === value.status)?.label ?? value.status,
      onRemove: () => onChange({ ...value, status: undefined }),
    },
    has("view") && value.view === "mine" && defaults.view !== "mine" && {
      key: "view",
      label: "Visão",
      value: "Somente meus registros",
      onRemove: () => onChange({ ...value, view: "all" }),
    },
  ].filter((item): item is ActiveFilter => Boolean(item));

  return (
    <>
      <FilterBar
        className={className}
        activeFilters={activeFilters}
        onClearAll={() => onChange(defaults)}
        onOpen={drawer.openDrawer}
        leading={leading}
      >
        {children}
      </FilterBar>

      <FilterDrawer
        open={drawer.open}
        onClose={drawer.close}
        title={title}
        applyDisabled={invalidPeriod}
        applyDisabledReason="Corrija o período: a data inicial deve ser anterior à final."
        onClear={() => drawer.setDraft(defaults)}
        onApply={() => {
          onChange(drawer.draft);
          drawer.close();
        }}
      >
        {has("period") ? (
          <FilterDrawerGroup legend={`Período (${periodLabel})`}>
            <DatePicker
              label="De"
              value={drawer.draft.from ?? ""}
              error={invalidPeriod ? "Data inicial posterior à final." : undefined}
              onChange={(next) => drawer.patch({ from: next || undefined })}
            />
            <DatePicker
              label="Até"
              value={drawer.draft.to ?? ""}
              error={invalidPeriod ? "Data final anterior à inicial." : undefined}
              onChange={(next) => drawer.patch({ to: next || undefined })}
            />
          </FilterDrawerGroup>
        ) : null}
        {has("company") ? (
          <Select
            id="analytics-company"
            label="Cliente"
            placeholder={null}
            options={[{ value: "", label: "Todos os clientes" }, ...(options?.companies ?? []).map((item) => ({ value: item.id, label: item.name }))]}
            value={drawer.draft.companyId ?? ""}
            onChange={(event) => drawer.patch({ companyId: event.target.value || undefined, implementationId: undefined })}
          />
        ) : null}
        {has("implementation") ? (
          <Select
            id="analytics-implementation"
            label="Implantação / obra"
            placeholder={null}
            options={[{ value: "", label: "Todas as implantações" }, ...draftImplementations.map((item) => ({ value: item.id, label: item.name }))]}
            value={drawer.draft.implementationId ?? ""}
            onChange={(event) => drawer.patch({ implementationId: event.target.value || undefined })}
          />
        ) : null}
        {has("responsible") ? (
          <Select
            id="analytics-responsible"
            label="Responsável"
            placeholder={null}
            disabled={drawer.draft.view === "mine"}
            options={[{ value: "", label: "Todos os responsáveis" }, ...(options?.responsibles ?? []).map((item) => ({ value: item.id, label: item.name }))]}
            value={drawer.draft.view === "mine" ? "" : (drawer.draft.responsibleId ?? "")}
            onChange={(event) => drawer.patch({ responsibleId: event.target.value || undefined })}
          />
        ) : null}
        {has("status") && statusOptions.length ? (
          <Select
            id="analytics-status"
            label="Status"
            placeholder={null}
            options={[{ value: "", label: "Todos os status" }, ...statusOptions]}
            value={drawer.draft.status ?? ""}
            onChange={(event) => drawer.patch({ status: event.target.value || undefined })}
          />
        ) : null}
        {has("view") ? (
          <CheckBoxInput
            id="analytics-mine"
            label="Somente meus registros (sou responsável ou estou atribuído)"
            checked={drawer.draft.view === "mine"}
            onChange={(event) => drawer.patch({ view: event.target.checked ? "mine" : "all", responsibleId: undefined })}
          />
        ) : null}
      </FilterDrawer>
    </>
  );
}
