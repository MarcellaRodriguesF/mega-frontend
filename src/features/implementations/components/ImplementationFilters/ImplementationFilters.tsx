"use client";

import type { ActiveFilter } from "@/components/ui/ActiveFilterTags/ActiveFilterTags";
import FilterBar from "@/components/ui/FilterDrawer/FilterBar";
import FilterDrawer from "@/components/ui/FilterDrawer/FilterDrawer";
import { useFilterDraft } from "@/components/ui/FilterDrawer/useFilterDraft";
import Select from "@/components/ui/Select/Select";
import {
  ImplementationStatus,
  ImplementationStatusLabel,
} from "@/constants/enums/implementations/implementation-status.enum";

import type { ImplementationDeadlineFilter } from "@/services/api/implementations/implementations.types";

/** Prazo é medido só em implantações em andamento, pela previsão operacional atual. */
export const DEADLINE_FILTER_OPTIONS: { value: ImplementationDeadlineFilter; label: string }[] = [
  { value: "OVERDUE", label: "Atrasadas" },
  { value: "ON_TIME", label: "No prazo" },
  { value: "NO_FORECAST", label: "Em andamento sem previsão" },
  { value: "COMPLETED", label: "Concluídas" },
];

export interface ImplementationListFilters {
  companyId: string;
  unitId: string;
  status: "" | ImplementationStatus;
  responsibleId: string;
  deadline: "" | ImplementationDeadlineFilter;
}

export const EMPTY_IMPLEMENTATION_FILTERS: ImplementationListFilters = {
  companyId: "",
  unitId: "",
  status: "",
  responsibleId: "",
  deadline: "",
};

interface Option {
  id: string;
  label: string;
}

interface UnitOption {
  id: string;
  name: string;
  companyId: string;
  companyName: string;
}

interface ImplementationFiltersProps {
  /** Filtros aplicados. */
  filters: ImplementationListFilters;
  companies: Option[];
  units: UnitOption[];
  responsibles: Option[];
  onApply: (filters: ImplementationListFilters) => void;
}

const ALL = "all";

export default function ImplementationFilters({
  filters,
  companies,
  units,
  responsibles,
  onApply,
}: ImplementationFiltersProps) {
  const { open, draft, setDraft, patch, openDrawer, close } = useFilterDraft(filters);

  const unitLabel = (unit: UnitOption, companyId: string) =>
    companyId ? unit.name : `${unit.companyName} · ${unit.name}`;
  const draftUnits = units.filter((unit) => !draft.companyId || unit.companyId === draft.companyId);

  // Tags só do que está aplicado. Remover o cliente remove também a unidade.
  const labelOf = (items: Option[], id: string) => items.find((item) => item.id === id)?.label;
  const appliedUnit = units.find((unit) => unit.id === filters.unitId);
  const remove = (changes: Partial<ImplementationListFilters>) => onApply({ ...filters, ...changes });
  const activeFilters: ActiveFilter[] = [
    filters.companyId && { key: "companyId", label: "Cliente", value: labelOf(companies, filters.companyId) ?? "Cliente selecionado", onRemove: () => remove({ companyId: "", unitId: "" }) },
    filters.unitId && { key: "unitId", label: "Unidade", value: appliedUnit ? unitLabel(appliedUnit, filters.companyId) : "Unidade selecionada", onRemove: () => remove({ unitId: "" }) },
    filters.status && { key: "status", label: "Status", value: ImplementationStatusLabel(filters.status), onRemove: () => remove({ status: "" }) },
    filters.responsibleId && { key: "responsibleId", label: "Responsável geral", value: labelOf(responsibles, filters.responsibleId) ?? "Responsável selecionado", onRemove: () => remove({ responsibleId: "" }) },
    filters.deadline && { key: "deadline", label: "Situação do prazo", value: DEADLINE_FILTER_OPTIONS.find((option) => option.value === filters.deadline)?.label ?? filters.deadline, onRemove: () => remove({ deadline: "" }) },
  ].filter((item): item is ActiveFilter => Boolean(item));

  const value = (event: { target: { value: string } }) => (event.target.value === ALL ? "" : event.target.value);

  return (
    <>
      <FilterBar
        activeFilters={activeFilters}
        onClearAll={() => onApply(EMPTY_IMPLEMENTATION_FILTERS)}
        onOpen={openDrawer}
      />

      <FilterDrawer
        open={open}
        onClose={close}
        title="Filtrar implantações"
        onClear={() => setDraft(EMPTY_IMPLEMENTATION_FILTERS)}
        onApply={() => {
          onApply(draft);
          close();
        }}
      >
        <Select
          label="Cliente"
          value={draft.companyId || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todos os clientes" },
            ...companies.map((company) => ({ value: company.id, label: company.label })),
          ]}
          // A unidade depende do cliente.
          onChange={(event) => patch({ companyId: value(event), unitId: "" })}
        />
        <Select
          label="Unidade"
          value={draft.unitId || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todas as unidades" },
            ...draftUnits.map((unit) => ({ value: unit.id, label: unitLabel(unit, draft.companyId) })),
          ]}
          onChange={(event) => patch({ unitId: value(event) })}
        />
        <Select
          label="Status"
          value={draft.status || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todos os status" },
            ...Object.values(ImplementationStatus).map((status) => ({
              value: status,
              label: ImplementationStatusLabel(status),
            })),
          ]}
          onChange={(event) => patch({ status: value(event) as ImplementationListFilters["status"] })}
        />
        <Select
          label="Responsável geral"
          value={draft.responsibleId || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todos os responsáveis" },
            ...responsibles.map((responsible) => ({ value: responsible.id, label: responsible.label })),
          ]}
          onChange={(event) => patch({ responsibleId: value(event) })}
        />
        <Select
          label="Situação do prazo"
          value={draft.deadline || ALL}
          placeholder={null}
          options={[{ value: ALL, label: "Qualquer situação" }, ...DEADLINE_FILTER_OPTIONS]}
          onChange={(event) => patch({ deadline: value(event) as ImplementationListFilters["deadline"] })}
        />
      </FilterDrawer>
    </>
  );
}
