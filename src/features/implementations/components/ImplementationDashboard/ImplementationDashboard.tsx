"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CaretRight } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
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
  const activeCount = Object.values(filters).filter(Boolean).length;

  function set(key: keyof typeof EMPTY_FILTERS, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function selectProps(key: keyof typeof EMPTY_FILTERS, allLabel: string, options: { value: string; label: string }[]) {
    return {
      value: filters[key] || ALL,
      options: [{ value: ALL, label: allLabel }, ...options],
      onChange: (event: { target: { value: string } }) => set(key, event.target.value === ALL ? "" : event.target.value),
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
      <Card
        title="Filtros do painel"
        description="O período considera a previsão operacional atual."
        display="default"
        actions={
          activeCount ? (
            <Button variant="outline" text={`Limpar filtros (${activeCount})`} onClick={() => setFilters(EMPTY_FILTERS)} />
          ) : undefined
        }
      >
        <div className={styles.filters}>
          <Select
            label="Responsável"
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
          <div className={styles.period}>
            <DatePicker
              label="Previsão a partir de"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(value) => set("from", value)}
            />
            <DatePicker
              label="Previsão até"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(value) => set("to", value)}
            />
          </div>
        </div>
      </Card>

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
