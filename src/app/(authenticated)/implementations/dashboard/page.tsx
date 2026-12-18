"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import Card from "@/components/ui/Card/Card";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import Input from "@/components/ui/Input/Input";
import Button from "@/components/ui/Button/Button";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { implementationsApi } from "@/services/api/implementations/implementations.api";
import type { ImplementationDashboardFilters } from "@/services/api/implementations/implementations.types";
import styles from "./page.module.css";

function dateLabel(value: string | null) {
  return value ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`)) : "Não informada";
}

export default function ImplementationDashboardPage() {
  const { hasPermission } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.IMPLEMENTATIONS);
  const [filters, setFilters] = useState({ responsibleId: "", companyId: "", unitId: "", status: "", from: "", to: "", deadline: "" });
  const appliedFilters = Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) as ImplementationDashboardFilters;
  const query = useQuery({ queryKey: ["implementation-dashboard", appliedFilters], queryFn: () => implementationsApi.dashboard(appliedFilters), enabled: canAccess });
  const data = query.data?.data;
  const metrics = data ? [
    ["Ativas", data.counts.active], ["Atrasadas", data.counts.overdue], ["No prazo", data.counts.onTime],
    ["Aguardando responsável", data.counts.awaitingAssignment], ["Aguardando recebimento", data.counts.awaitingReceipt], ["Concluídas", data.counts.completed],
  ] as const : [];

  return <PageContainer>
    <PageHeader title="Painel de implantações" description="Indicadores calculados a partir das implantações e atividades persistidas." action={<Link href="/implementations">Voltar às implantações</Link>} />
    {!canAccess ? <PageState type="forbidden" title="Sem permissão para implantações" /> : query.isLoading ? <PageState type="loading" title="Carregando painel" /> : query.isError ? <PageState type="error" title="Não foi possível carregar o painel" action={{ label: "Tentar novamente", onClick: () => void query.refetch() }} /> : data ? <>
      <Card title="Filtros do painel" description="O período considera a previsão operacional atual.">
        <div className={styles.filters}>
          <Select label="Responsável" value={filters.responsibleId} options={data.filterOptions.responsibles.map((item) => ({ value: item.id, label: item.name }))} onChange={(event) => setFilters((current) => ({ ...current, responsibleId: event.target.value }))} />
          <Select label="Cliente" value={filters.companyId} options={data.filterOptions.companies.map((item) => ({ value: item.id, label: item.name }))} onChange={(event) => setFilters((current) => ({ ...current, companyId: event.target.value }))} />
          <Select label="Unidade" value={filters.unitId} options={data.filterOptions.units.map((item) => ({ value: item.id, label: item.name }))} onChange={(event) => setFilters((current) => ({ ...current, unitId: event.target.value }))} />
          <Select label="Status" value={filters.status} options={[{ value: "WAITING_ASSIGNMENT", label: "Aguardando responsável" }, { value: "WAITING_RECEIPT", label: "Aguardando recebimento" }, { value: "IN_PROGRESS", label: "Em andamento" }, { value: "COMPLETED", label: "Concluída" }, { value: "CANCELLED", label: "Cancelada" }]} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))} />
          <Input label="Previsão a partir de" type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} />
          <Input label="Previsão até" type="date" min={filters.from || undefined} value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} />
          <Select label="Situação do prazo" value={filters.deadline} options={[{ value: "OVERDUE", label: "Atrasada" }, { value: "ON_TIME", label: "No prazo" }, { value: "NO_FORECAST", label: "Sem previsão" }, { value: "COMPLETED", label: "Concluída" }]} onChange={(event) => setFilters((current) => ({ ...current, deadline: event.target.value }))} />
          <Button variant="outline" text="Limpar filtros" onClick={() => setFilters({ responsibleId: "", companyId: "", unitId: "", status: "", from: "", to: "", deadline: "" })} />
        </div>
      </Card>
      <div className={styles.metrics}>{metrics.map(([label, value]) => <Card title={label} key={label}><strong className={styles.value}>{value}</strong></Card>)}</div>
      <Card title="Implantações que precisam de atenção" description="Inclui implantações ativas cuja previsão operacional atual foi ultrapassada. A classificação de risco segue pendente de critério validado pela MEGA.">
        {data.attention.length ? <div className={styles.rows}>{data.attention.map((item) => <Link href={`/implementations/${item.id}`} className={styles.row} key={item.id}>
          <div><strong>{item.name}</strong><small>{[item.companyName, item.unitName, item.responsible].filter(Boolean).join(" · ") || "Cliente, unidade ou responsável não informados"}</small></div>
          <div><small>Original: {dateLabel(item.originalExpectedCompletionAt)}</small><small>Atual: {dateLabel(item.currentExpectedCompletionAt)}</small></div>
          <div><strong>{item.daysLate} dias de atraso</strong><small>{item.progress}% concluído</small></div>
        </Link>)}</div> : <PageState type="empty" title="Nenhuma implantação atrasada" description="Implantações sem previsão operacional não são classificadas como atrasadas." />}
      </Card>
    </> : null}
  </PageContainer>;
}
