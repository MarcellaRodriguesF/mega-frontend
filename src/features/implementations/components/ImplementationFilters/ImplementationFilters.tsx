"use client";

import FilterPanel from "@/components/ui/FilterPanel/FilterPanel";

import Select from "@/components/ui/Select/Select";
import {
  ImplementationStatus,
  ImplementationStatusLabel,
} from "@/constants/enums/implementations/implementation-status.enum";

import type { ImplementationDeadlineFilter } from "@/services/api/implementations/implementations.types";

import styles from "./ImplementationFilters.module.css";

/** Prazo é medido só em implantações em andamento, pela previsão operacional atual. */
export const DEADLINE_FILTER_OPTIONS: { value: ImplementationDeadlineFilter; label: string }[] = [
  { value: "OVERDUE", label: "Atrasadas" },
  { value: "ON_TIME", label: "No prazo" },
  { value: "NO_FORECAST", label: "Em andamento sem previsão" },
  { value: "COMPLETED", label: "Concluídas" },
];

interface Option {
  id: string;
  label: string;
}

interface ImplementationFiltersProps {
  companyId: string;
  unitId: string;
  status: string;
  responsibleId: string;
  deadline: string;
  companies: Option[];
  units: Option[];
  responsibles: Option[];
  onCompanyChange: (value: string) => void;
  onUnitChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onResponsibleChange: (value: string) => void;
  onDeadlineChange: (value: string) => void;
}

export default function ImplementationFilters({
  companyId,
  unitId,
  status,
  responsibleId,
  deadline,
  companies,
  units,
  responsibles,
  onCompanyChange,
  onUnitChange,
  onStatusChange,
  onResponsibleChange,
  onDeadlineChange,
}: ImplementationFiltersProps) {
  const companyValue = companyId || "all";
  const unitValue = unitId || "all";
  const statusValue = status || "all";

  return (
    <FilterPanel activeCount={[companyId, unitId, status, responsibleId, deadline].filter(Boolean).length}>
    <div className={styles.filters}>
      <Select
        label="Cliente"
        value={companyValue}
        options={[
          { value: "all", label: "Todos os clientes" },
          ...companies.map((company) => ({
            value: company.id,
            label: company.label,
          })),
        ]}
        onChange={(event) =>
          onCompanyChange(event.target.value === "all" ? "" : event.target.value)
        }
      />
      <Select
        label="Unidade"
        value={unitValue}
        options={[
          { value: "all", label: "Todas as unidades" },
          ...units.map((unit) => ({
            value: unit.id,
            label: unit.label,
          })),
        ]}
        onChange={(event) =>
          onUnitChange(event.target.value === "all" ? "" : event.target.value)
        }
      />
      <Select
        label="Status"
        value={statusValue}
        options={[
          { value: "all", label: "Todos os status" },
          ...Object.values(ImplementationStatus).map((value) => ({
            value,
            label: ImplementationStatusLabel(value),
          })),
        ]}
        onChange={(event) =>
          onStatusChange(event.target.value === "all" ? "" : event.target.value)
        }
      />
      <Select
        label="Responsável geral"
        value={responsibleId || "all"}
        options={[
          { value: "all", label: "Todos os responsáveis" },
          ...responsibles.map((responsible) => ({
            value: responsible.id,
            label: responsible.label,
          })),
        ]}
        onChange={(event) =>
          onResponsibleChange(event.target.value === "all" ? "" : event.target.value)
        }
      />
      <Select
        label="Situação do prazo"
        value={deadline || "all"}
        options={[
          { value: "all", label: "Qualquer situação" },
          ...DEADLINE_FILTER_OPTIONS,
        ]}
        onChange={(event) =>
          onDeadlineChange(event.target.value === "all" ? "" : event.target.value)
        }
      />
    </div>
    </FilterPanel>
  );
}
