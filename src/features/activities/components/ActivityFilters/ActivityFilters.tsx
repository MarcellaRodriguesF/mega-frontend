"use client";

import FilterPanel from "@/components/ui/FilterPanel/FilterPanel";

import Button from "@/components/ui/Button/Button";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import {
  ImplementationWorkStatus,
  ImplementationWorkStatusLabel,
} from "@/constants/enums/implementations/implementation-work-status.enum";
import type {
  ActivityCentralCatalog,
  ActivityCentralFilters,
  ActivityCentralSummary,
} from "@/services/api/activities/activities.types";

import styles from "./ActivityFilters.module.css";

export type ActivityFilterKey = Exclude<keyof ActivityCentralFilters, "assignee" | "situation">;

interface ActivityFiltersProps {
  filters: ActivityCentralFilters;
  searchDraft: string;
  catalog: ActivityCentralCatalog | undefined;
  summary: ActivityCentralSummary | undefined;
  hasActiveFilters: boolean;
  onChange: (key: ActivityFilterKey, value: string) => void;
  onSearchDraftChange: (value: string) => void;
  onClear: () => void;
}

const ALL = "all";

function withCount(label: string, count: number | undefined) {
  return count === undefined ? label : `${label} (${count})`;
}

export default function ActivityFilters({
  filters,
  searchDraft,
  catalog,
  summary,
  hasActiveFilters,
  onChange,
  onSearchDraftChange,
  onClear,
}: ActivityFiltersProps) {
  const units = (catalog?.units ?? []).filter(
    (unit) => !filters.companyId || unit.companyId === filters.companyId,
  );
  const implementations = (catalog?.implementations ?? []).filter(
    (item) =>
      (!filters.companyId || item.companyId === filters.companyId) &&
      (!filters.unitId || item.unitId === filters.unitId),
  );
  const person = (item: { name: string; active: boolean }) =>
    item.active ? item.name : `${item.name} (inativo)`;

  function select(key: ActivityFilterKey) {
    return (event: { target: { value: string } }) =>
      onChange(key, event.target.value === ALL ? "" : event.target.value);
  }

  return (
    <FilterPanel activeCount={[filters.implementationId, filters.companyId, filters.unitId, filters.status, filters.executorId, filters.supervisorId, filters.from, filters.to, filters.search, filters.scope && filters.scope !== "all" ? filters.scope : ""].filter(Boolean).length}>
    <div className={styles.wrapper}>
      <div className={styles.filters}>
        <Input
          label="Buscar"
          placeholder="Atividade ou implantação"
          value={searchDraft}
          onChange={(event) => onSearchDraftChange(event.target.value)}
        />
        <Select
          label="Implantação"
          value={filters.implementationId || ALL}
          options={[
            { value: ALL, label: "Todas as implantações" },
            ...implementations.map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={select("implementationId")}
        />
        <Select
          label="Cliente"
          value={filters.companyId || ALL}
          options={[
            { value: ALL, label: "Todos os clientes" },
            ...(catalog?.companies ?? []).map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={select("companyId")}
        />
        <Select
          label="Unidade"
          value={filters.unitId || ALL}
          options={[
            { value: ALL, label: "Todas as unidades" },
            ...units.map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={select("unitId")}
        />
        <Select
          label="Status"
          value={filters.status || ALL}
          options={[
            { value: ALL, label: withCount("Todos os status", summary?.status.ALL) },
            ...Object.values(ImplementationWorkStatus).map((value) => ({
              value,
              label: withCount(ImplementationWorkStatusLabel(value), summary?.status[value]),
            })),
          ]}
          onChange={select("status")}
        />
        <Select
          label="Executor"
          value={filters.executorId || ALL}
          options={[
            { value: ALL, label: "Todos os executores" },
            ...(catalog?.executors ?? []).map((item) => ({ value: item.id, label: person(item) })),
          ]}
          onChange={select("executorId")}
        />
        <Select
          label="Supervisor"
          value={filters.supervisorId || ALL}
          options={[
            { value: ALL, label: "Todos os supervisores" },
            ...(catalog?.supervisors ?? []).map((item) => ({ value: item.id, label: person(item) })),
          ]}
          onChange={select("supervisorId")}
        />
        <DatePicker
          label="Período: de"
          value={filters.from ?? ""}
          max={filters.to || undefined}
          onChange={(value) => onChange("from", value)}
        />
        <DatePicker
          label="Período: até"
          value={filters.to ?? ""}
          min={filters.from || undefined}
          onChange={(value) => onChange("to", value)}
        />
        <Select
          label="Vínculo"
          value={filters.scope || ALL}
          options={[
            { value: ALL, label: "Todas" },
            { value: "linked", label: "Vinculadas a implantação" },
            { value: "independent", label: "Independentes" },
          ]}
          onChange={select("scope")}
        />
      </div>
      <div className={styles.footer}>
        <span>
          O período considera atividades cujo intervalo planejado cruza as datas informadas.
        </span>
        {hasActiveFilters ? (
          <Button variant="outline" text="Limpar filtros" onClick={onClear} />
        ) : null}
      </div>
    </div>
    </FilterPanel>
  );
}
