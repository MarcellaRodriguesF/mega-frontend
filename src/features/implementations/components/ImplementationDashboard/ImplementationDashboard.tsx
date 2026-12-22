"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CaretRight } from "@phosphor-icons/react";

import { formatPeriod, type ActiveFilter } from "@/components/ui/ActiveFilterTags/ActiveFilterTags";
import Card from "@/components/ui/Card/Card";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import FilterBar from "@/components/ui/FilterDrawer/FilterBar";
import FilterDrawer, { FilterDrawerGroup } from "@/components/ui/FilterDrawer/FilterDrawer";
import { useFilterDraft } from "@/components/ui/FilterDrawer/useFilterDraft";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import { implementationsApi } from "@/services/api/implementations/implementations.api";
import type { ImplementationDashboardFilters } from "@/services/api/implementations/implementations.types";
import styles from "./ImplementationDashboard.module.css";

const EMPTY_FILTERS = { responsibleId: "", companyId: "", unitId: "", status: "", from: "", to: "", deadline: "" };
const ALL = "all";

const STATUS_OPTIONS = [
  { value: "WAITING_ASSIGNMENT", label: "Aguardando responsável" },
  { value: "WAITING_RECEIPT", label: "Aguardando recebimento" },
  { value: "IN_PROGRESS", label: "Em andamento" },
  { value: "COMPLETED", label: "Concluída" },
  { value: "CANCELLED", label: "Cancelada" },
];

const DEADLINE_OPTIONS = [
  { value: "OVERDUE", label: "Atrasada" },
  { value: "ON_TIME", label: "No prazo" },
  { value: "NO_FORECAST", label: "Sem previsão" },
  { value: "COMPLETED", label: "Concluída" },
];

function dateLabel(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`))
    : "Não informada";
}

/**
 * Painel de implantações (aba "Painel" da listagem). Mesma consulta e mesmos
 * filtros da antiga página /implementations/dashboard; só a apresentação mudou.
 */
export default function ImplementationDashboard() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const appliedFilters = Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) as ImplementationDashboardFilters;
  const query = useQuery({
    queryKey: ["implementation-dashboard", appliedFilters],
    queryFn: () => implementationsApi.dashboard(appliedFilters),
  });
  const data = query.data?.data;
  const { open, draft, setDraft, patch, openDrawer, close } = useFilterDraft(filters);
  const invalidPeriod = Boolean(draft.from && draft.to && draft.from > draft.to);

  // Remover uma tag aplica na hora (só aquele filtro).
  function set(key: keyof typeof EMPTY_FILTERS, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  // Campos do drawer editam só o rascunho.
  function selectProps(key: keyof typeof EMPTY_FILTERS, allLabel: string, options: { value: string; label: string }[]) {
    return {
      value: draft[key] || ALL,
      placeholder: null,
      options: [{ value: ALL, label: allLabel }, ...options],
      onChange: (event: { target: { value: string } }) => patch({ [key]: event.target.value === ALL ? "" : event.target.value }),
    };
  }

  if (query.isLoading) return <PageState type="loading" title="Carregando painel" />;
  if (query.isError || !data) {
    return (
      <PageState
        type="error"
        title="Não foi possível carregar o painel"
        action={{ label: "Tentar novamente", onClick: () => void query.refetch() }}
      />
    );
  }

  // Tags dos filtros aplicados (nunca o rascunho do drawer).
  const optionLabel = (options: { id: string; name: string }[], id: string) =>
    options.find((item) => item.id === id)?.name;
  const activeFilters: ActiveFilter[] = [
    filters.responsibleId && { key: "responsibleId", label: "Responsável geral", value: optionLabel(data.filterOptions.responsibles, filters.responsibleId) ?? "Responsável selecionado", onRemove: () => set("responsibleId", "") },
    filters.companyId && { key: "companyId", label: "Cliente", value: optionLabel(data.filterOptions.companies, filters.companyId) ?? "Cliente selecionado", onRemove: () => set("companyId", "") },
    filters.unitId && { key: "unitId", label: "Unidade", value: optionLabel(data.filterOptions.units, filters.unitId) ?? "Unidade selecionada", onRemove: () => set("unitId", "") },
    filters.status && { key: "status", label: "Status", value: STATUS_OPTIONS.find((option) => option.value === filters.status)?.label ?? filters.status, onRemove: () => set("status", "") },
    filters.deadline && { key: "deadline", label: "Situação do prazo", value: DEADLINE_OPTIONS.find((option) => option.value === filters.deadline)?.label ?? filters.deadline, onRemove: () => set("deadline", "") },
    (filters.from || filters.to) && { key: "period", label: "Previsão", value: formatPeriod(filters.from, filters.to), onRemove: () => setFilters((current) => ({ ...current, from: "", to: "" })) },
  ].filter((item): item is ActiveFilter => Boolean(item));

  const metrics = [
    { label: "Ativas", value: data.counts.active, tone: "neutral" },
    { label: "Atrasadas", value: data.counts.overdue, tone: "danger" },
    { label: "No prazo", value: data.counts.onTime, tone: "primary" },
    { label: "Aguardando responsável", value: data.counts.awaitingAssignment, tone: "alert" },
    { label: "Aguardando recebimento", value: data.counts.awaitingReceipt, tone: "alert" },
    { label: "Concluídas", value: data.counts.completed, tone: "neutral" },
  ] as const;

  return (
    <div className={styles.root}>
      <FilterBar
        className={styles.filterBar}
        activeFilters={activeFilters}
        onClearAll={() => setFilters(EMPTY_FILTERS)}
        onOpen={openDrawer}
      />

      <FilterDrawer
        open={open}
        onClose={close}
        title="Filtrar painel"
        applyDisabled={invalidPeriod}
        applyDisabledReason="Corrija o período: a data inicial deve ser anterior à final."
        onClear={() => setDraft(EMPTY_FILTERS)}
        onApply={() => {
          setFilters(draft);
          close();
        }}
      >
        <Select
          label="Responsável geral"
          {...selectProps(
            "responsibleId",
            "Todos os responsáveis",
            data.filterOptions.responsibles.map((item) => ({ value: item.id, label: item.name })),
          )}
        />
        <Select
          label="Cliente"
          {...selectProps(
            "companyId",
            "Todos os clientes",
            data.filterOptions.companies.map((item) => ({ value: item.id, label: item.name })),
          )}
        />
        <Select
          label="Unidade"
          {...selectProps(
            "unitId",
            "Todas as unidades",
            data.filterOptions.units.map((item) => ({ value: item.id, label: item.name })),
          )}
        />
        <Select label="Status" {...selectProps("status", "Todos os status", STATUS_OPTIONS)} />
        <Select label="Situação do prazo" {...selectProps("deadline", "Qualquer situação", DEADLINE_OPTIONS)} />
        <FilterDrawerGroup legend="Previsão operacional atual">
          <DatePicker
            label="A partir de"
            value={draft.from}
            invalid={invalidPeriod}
            onChange={(value) => patch({ from: value })}
          />
          <DatePicker
            label="Até"
            value={draft.to}
            invalid={invalidPeriod}
            onChange={(value) => patch({ to: value })}
          />
        </FilterDrawerGroup>
      </FilterDrawer>

      <div className={styles.metrics} aria-label="Indicadores das implantações filtradas">
        {metrics.map((metric) => (
          <div key={metric.label} className={`${styles.metric} ${styles[metric.tone]}`}>
            <span className={styles.metricLabel}>{metric.label}</span>
            <strong className={styles.metricValue}>{metric.value}</strong>
          </div>
        ))}
      </div>

      <Card
        title="Implantações que precisam de atenção"
        description="Implantações ativas cuja previsão operacional atual foi ultrapassada. A classificação de risco segue pendente de critério validado pela MEGA."
        display="default"
      >
        {data.attention.length ? (
          <ul className={styles.rows}>
            {data.attention.map((item) => (
              <li key={item.id}>
                <Link href={`/implementations/${item.id}`} className={styles.row}>
                  <span className={styles.rowMain}>
                    <strong>{item.name}</strong>
                    <small>
                      {[item.companyName, item.unitName, item.responsible].filter(Boolean).join(" · ") ||
                        "Cliente, unidade ou responsável não informados"}
                    </small>
                  </span>
                  <span className={styles.rowDates}>
                    <small>Original: {dateLabel(item.originalExpectedCompletionAt)}</small>
                    <small>Atual: {dateLabel(item.currentExpectedCompletionAt)}</small>
                  </span>
                  <span className={styles.rowStatus}>
                    <strong>
                      {item.daysLate} {item.daysLate === 1 ? "dia" : "dias"} de atraso
                    </strong>
                    <span className={styles.progress} aria-label={`${item.progress}% concluído`}>
                      <span style={{ width: `${item.progress}%` }} />
                    </span>
                    <small>{item.progress}% concluído</small>
                  </span>
                  <CaretRight size={16} aria-hidden="true" className={styles.chevron} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <PageState
            type="empty"
            title="Nenhuma implantação atrasada"
            description="Implantações sem previsão operacional não são classificadas como atrasadas."
          />
        )}
      </Card>
    </div>
  );
}
