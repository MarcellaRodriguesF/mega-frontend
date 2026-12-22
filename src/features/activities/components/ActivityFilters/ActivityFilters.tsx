"use client";

import type { ActiveFilter } from "@/components/ui/ActiveFilterTags/ActiveFilterTags";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import FilterBar from "@/components/ui/FilterDrawer/FilterBar";
import FilterDrawer, { FilterDrawerGroup } from "@/components/ui/FilterDrawer/FilterDrawer";
import { useFilterDraft } from "@/components/ui/FilterDrawer/useFilterDraft";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import {
  ImplementationWorkStatus,
  ImplementationWorkStatusLabel,
} from "@/constants/enums/implementations/implementation-work-status.enum";
import { isInvalidPeriod } from "@/components/ui/FilterDrawer/filter-draft";
import type {
  ActivityCentralCatalog,
  ActivityCentralSummary,
} from "@/services/api/activities/activities.types";

import { activityDraftChange, type ActivityDrawerFilters } from "./activity-filter-rules";
import styles from "./ActivityFilters.module.css";

export type { ActivityDrawerFilters };

interface ActivityFiltersProps {
  /** Filtros aplicados (lidos da URL). */
  filters: ActivityDrawerFilters;
  catalog: ActivityCentralCatalog | undefined;
  summary: ActivityCentralSummary | undefined;
  /** Tags dos filtros aplicados; montadas pela página, que conhece a URL. */
  activeFilters: ActiveFilter[];
  onApply: (filters: ActivityDrawerFilters) => void;
  onClearAll: () => void;
}

const ALL = "all";
const EMPTY: ActivityDrawerFilters = { scope: "all" };

function withCount(label: string, count: number | undefined) {
  return count === undefined ? label : `${label} (${count})`;
}

export default function ActivityFilters({
  filters,
  catalog,
  summary,
  activeFilters,
  onApply,
  onClearAll,
}: ActivityFiltersProps) {
  const { open, draft, setDraft, patch, openDrawer, close } = useFilterDraft<ActivityDrawerFilters>(filters);

  const units = (catalog?.units ?? []).filter(
    (unit) => !draft.companyId || unit.companyId === draft.companyId,
  );
  const implementations = (catalog?.implementations ?? []).filter(
    (item) =>
      (!draft.companyId || item.companyId === draft.companyId) &&
      (!draft.unitId || item.unitId === draft.unitId),
  );
  const person = (item: { name: string; active: boolean }) =>
    item.active ? item.name : `${item.name} (inativo)`;
  const invalidPeriod = isInvalidPeriod(draft.from, draft.to);

  function select(key: keyof ActivityDrawerFilters) {
    return (event: { target: { value: string } }) => patch(activityDraftChange(key, event.target.value));
  }

  return (
    <>
      <FilterBar activeFilters={activeFilters} onClearAll={onClearAll} onOpen={openDrawer} />

      <FilterDrawer
        open={open}
        onClose={close}
        title="Filtrar atividades"
        applyDisabled={invalidPeriod}
        applyDisabledReason="Corrija o período: a data inicial deve ser anterior à final."
        onClear={() => setDraft(EMPTY)}
        onApply={() => {
          onApply({ ...draft, search: draft.search?.trim() || undefined });
          close();
        }}
      >
        <Input
          label="Buscar"
          placeholder="Atividade ou implantação"
          value={draft.search ?? ""}
          onChange={(event) => patch({ search: event.target.value })}
        />
        <Select
          label="Cliente"
          value={draft.companyId || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todos os clientes" },
            ...(catalog?.companies ?? []).map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={select("companyId")}
        />
        <Select
          label="Unidade"
          value={draft.unitId || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todas as unidades" },
            ...units.map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={select("unitId")}
        />
        <Select
          label="Implantação"
          value={draft.implementationId || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todas as implantações" },
            ...implementations.map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={select("implementationId")}
        />
        <Select
          label="Status"
          value={draft.status || ALL}
          placeholder={null}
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
          value={draft.executorId || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todos os executores" },
            ...(catalog?.executors ?? []).map((item) => ({ value: item.id, label: person(item) })),
          ]}
          onChange={select("executorId")}
        />
        <Select
          label="Supervisor"
          value={draft.supervisorId || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todos os supervisores" },
            ...(catalog?.supervisors ?? []).map((item) => ({ value: item.id, label: person(item) })),
          ]}
          onChange={select("supervisorId")}
        />
        <Select
          label="Vínculo"
          value={draft.scope || ALL}
          placeholder={null}
          options={[
            { value: ALL, label: "Todas" },
            { value: "linked", label: "Vinculadas a implantação" },
            { value: "independent", label: "Independentes" },
          ]}
          onChange={select("scope")}
        />
        <FilterDrawerGroup legend="Período planejado">
          <DatePicker
            label="De"
            value={draft.from ?? ""}
            invalid={invalidPeriod}
            onChange={(value) => patch({ from: value || undefined })}
          />
          <DatePicker
            label="Até"
            value={draft.to ?? ""}
            invalid={invalidPeriod}
            onChange={(value) => patch({ to: value || undefined })}
          />
          <p className={styles.footer}>
            Considera atividades cujo intervalo planejado cruza as datas informadas.
          </p>
        </FilterDrawerGroup>
      </FilterDrawer>
    </>
  );
}
