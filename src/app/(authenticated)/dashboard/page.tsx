"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CaretRight } from "@phosphor-icons/react";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import DataTable from "@/components/ui/DataTable/DataTable";
import type { DataTableColumn } from "@/components/ui/DataTable/DataTable.types";
import MetricCards, { type MetricItem } from "@/components/ui/MetricCards/MetricCards";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import ContextHelp from "@/features/help/components/ContextHelp";
import PageState from "@/components/ui/PageState/PageState";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Tabs from "@/components/ui/Tabs/Tabs";
import { ActivityDeadlineColor, ActivityDeadlineLabel } from "@/constants/enums/activities/activity-deadline-status.enum";
import {
  ImplementationDeadlineColor,
  ImplementationDeadlineLabel,
} from "@/constants/enums/implementations/implementation-deadline-status.enum";
import { ImplementationStatusColor, ImplementationStatusLabel } from "@/constants/enums/implementations/implementation-status.enum";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useAuth } from "@/contexts/AuthContext";
import AnalyticsFilterPanel, { type AnalyticsFilterState } from "@/features/analytics/AnalyticsFilterPanel";
import { REPORT_STATUS_COLOR, REPORT_STATUS_LABEL } from "@/features/daily-reports/daily-report-rules";
import { dashboardApi } from "@/services/api/dashboard/dashboard.api";
import type {
  Comparison,
  DashboardActivityItem,
  DashboardDailyReportItem,
  DashboardData,
  DashboardImplementationItem,
  DashboardTicketItem,
} from "@/services/api/dashboard/dashboard.types";
import type { ActivityDeadlineStatus } from "@/services/api/activities/activities.types";
import type { ImplementationDeadlineStatus } from "@/services/api/implementations/implementations.types";
import type { DailyReportStatus } from "@/services/api/daily-reports/daily-reports.types";
import styles from "./dashboard.module.css";

const TICKET_STATUS: Record<DashboardTicketItem["status"], { label: string; color: "blue" | "yellow" | "green" }> = {
  OPEN: { label: "Aberto", color: "blue" },
  IN_PROGRESS: { label: "Em andamento", color: "yellow" },
  CLOSED: { label: "Concluído", color: "green" },
};

const ATTENTION_COLOR = { red: "red", yellow: "yellow", blue: "blue" } as const;

function day(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`));
}

function dateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function since(value: string) {
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000);
  return days <= 0 ? "hoje" : `há ${days} ${days === 1 ? "dia" : "dias"}`;
}

/** "Período anterior: 4 (+25%)" — só quando há base de comparação. */
function comparisonHint(comparison: Comparison) {
  const variation =
    comparison.variation === null ? "" : ` (${comparison.variation > 0 ? "+" : ""}${comparison.variation.toLocaleString("pt-BR")}%)`;
  return `Período anterior: ${comparison.previous}${variation}`;
}

/** Visão padrão: gestores começam na visão geral; os demais, nos próprios registros. */
function isManager(hasPermission: (code: string) => boolean) {
  return (
    hasPermission(PERMISSIONS.ACTIVITIES_MANAGE) ||
    hasPermission(PERMISSIONS.IMPLEMENTATIONS_ASSIGN_RESPONSIBLE) ||
    hasPermission(PERMISSIONS.DAILY_REPORTS_APPROVE)
  );
}

export default function DashboardPage() {
  const { hasPermission } = useAuth();
  const router = useRouter();
  const canAccess = hasPermission(PERMISSIONS.DASHBOARD);
  const defaultView = isManager(hasPermission) ? "all" : "mine";
  const defaults: AnalyticsFilterState = { view: defaultView };
  const [filters, setFilters] = useState<AnalyticsFilterState>(defaults);

  const query = useQuery({
    queryKey: ["dashboard", filters],
    queryFn: async () => (await dashboardApi.load(filters)).data,
    enabled: canAccess,
    placeholderData: (previous) => previous,
  });
  const optionsQuery = useQuery({
    queryKey: ["dashboard-filter-options"],
    queryFn: async () => (await dashboardApi.filterOptions()).data,
    enabled: canAccess,
    staleTime: 5 * 60_000,
  });

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para o Dashboard" description="Peça acesso ao Dashboard ao administrador." />
      </PageContainer>
    );
  }

  const data = query.data;
  const periodText = data ? `${day(data.period.from)} a ${day(data.period.to)}` : "";

  return (
    <PageContainer>
      <PageHeader title="Visão geral" help={<ContextHelp context="dashboard" />} description="Situação da operação da MEGA: implantações, atividades, chamados e diários de obra." />

      <AnalyticsFilterPanel
        value={filters}
        onChange={setFilters}
        defaults={defaults}
        available={["period", "company", "implementation", "responsible"]}
        options={optionsQuery.data}
        periodLabel="indicadores do período"
        title="Filtrar dashboard"
        leading={
          <Tabs
            className={styles.viewTabs}
            items={[
              { value: "all", label: "Toda a operação" },
              { value: "mine", label: "Minha visão" },
            ]}
            value={filters.view}
            onChange={(view) => setFilters({ ...filters, view: view as AnalyticsFilterState["view"], responsibleId: undefined })}
          />
        }
      />

      {query.isLoading ? (
        <PageState type="loading" title="Carregando dashboard" />
      ) : query.isError || !data ? (
        <PageState type="error" title="Não foi possível carregar o dashboard" action={{ label: "Tentar novamente", onClick: () => void query.refetch() }} />
      ) : (
        <div className={styles.stack} aria-busy={query.isFetching}>
          <p className={styles.periodNote}>
            {filters.view === "mine" ? "Somente registros em que você é responsável ou está atribuído. " : ""}
            Números atuais; indicadores de período comparam {periodText} com os {periodDays(data)} dias anteriores.
          </p>

          <AttentionCard data={data} />

          <MetricCards label="Indicadores principais" columns={6} items={mainMetrics(data)} />

          {data.implementations ? <ImplementationsSection data={data} onOpen={(id) => router.push(`/implementations/${id}`)} /> : null}
          {data.activities ? <ActivitiesSection data={data} onOpen={(id) => router.push(`/activities/${id}`)} /> : null}
          {data.tickets ? <TicketsSection data={data} onOpen={(id) => router.push(`/tickets/${id}`)} /> : null}
          {data.dailyReports ? <DailyReportsSection data={data} onOpen={(id) => router.push(`/daily-reports/${id}`)} /> : null}

          {!data.implementations && !data.activities && !data.tickets && !data.dailyReports ? (
            <PageState
              type="empty"
              title="Nenhum módulo liberado para o seu perfil"
              description="O Dashboard mostra as áreas às quais você tem acesso (implantações, atividades, chamados e diário de obra)."
            />
          ) : null}
        </div>
      )}
    </PageContainer>
  );
}

function periodDays(data: DashboardData) {
  return Math.round((Date.parse(data.period.to) - Date.parse(data.period.from)) / 86_400_000) + 1;
}

function mainMetrics(data: DashboardData): MetricItem[] {
  const items: MetricItem[] = [];
  if (data.implementations) {
    const { counts } = data.implementations;
    items.push(
      { label: "Implantações", value: counts.total, href: "/implementations" },
      { label: "Implantações em andamento", value: counts.inProgress, tone: "primary", href: "/implementations" },
      { label: "Implantações atrasadas", value: counts.overdue, tone: counts.overdue ? "danger" : "neutral", href: "/implementations?deadline=OVERDUE" },
      { label: "Implantações concluídas", value: counts.completed, hint: `No período: ${data.implementations.completedInPeriod.current} · ${comparisonHint(data.implementations.completedInPeriod)}`, href: "/implementations?deadline=COMPLETED" },
    );
  }
  if (data.activities) {
    const { counts } = data.activities;
    items.push(
      { label: "Atividades pendentes", value: counts.notStarted, hint: "Não iniciadas", href: "/activities?status=NOT_STARTED" },
      { label: "Atividades em andamento", value: counts.inProgress, tone: "primary", href: "/activities?status=IN_PROGRESS" },
      { label: "Atividades atrasadas", value: counts.overdue, tone: counts.overdue ? "danger" : "neutral", href: "/activities?situation=OVERDUE" },
    );
  }
  if (data.tickets) {
    const { counts } = data.tickets;
    items.push(
      { label: "Chamados abertos", value: counts.open, tone: counts.open ? "alert" : "neutral", href: "/tickets" },
      { label: "Chamados em andamento", value: counts.inProgress, tone: "primary", href: "/tickets" },
      { label: "Chamados concluídos no período", value: data.tickets.closed.current, hint: comparisonHint(data.tickets.closed), href: "/tickets" },
    );
  }
  if (data.dailyReports) {
    const { counts } = data.dailyReports;
    items.push(
      { label: "Diários aguardando aprovação", value: counts.inReview, tone: counts.inReview ? "info" : "neutral", href: "/daily-reports?status=IN_REVIEW" },
      {
        label: "Atividades suspensas ou não executadas",
        value: counts.interruptedActivities,
        tone: counts.interruptedActivities ? "alert" : "neutral",
        hint: "Registradas nos diários do período",
        href: "/reports/daily-reports-activities",
      },
    );
  }
  return items;
}

function AttentionCard({ data }: { data: DashboardData }) {
  return (
    <Card title="Precisa de atenção" description="Somente sinais com dado real e contagem maior que zero." display="default">
      {data.attention.length ? (
        <ul className={styles.attention}>
          {data.attention.map((item) => (
            <li key={item.key}>
              <Link href={item.href} className={styles.attentionRow}>
                <StatusBadge label={String(item.count)} color={ATTENTION_COLOR[item.tone]} />
                <span className={styles.attentionText}>
                  <strong>{item.label}</strong>
                  <small>{item.description}</small>
                </span>
                <CaretRight size={16} aria-hidden="true" className={styles.chevron} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>Nada exige atenção imediata para os filtros aplicados.</p>
      )}
    </Card>
  );
}

function SeeAll({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  return <Button variant="outline" text={label} onClick={() => router.push(href)} />;
}

function ImplementationsSection({ data, onOpen }: { data: DashboardData; onOpen: (id: string) => void }) {
  const section = data.implementations!;
  const columns: DataTableColumn<DashboardImplementationItem>[] = [
    {
      key: "name",
      header: "Implantação",
      mobileRole: "title",
      render: (item) => (
        <span className={styles.nameCell}>
          <strong>{item.name}</strong>
          <small>{item.clientName ?? "Sem cliente"}</small>
        </span>
      ),
    },
    { key: "responsible", header: "Responsável", render: (item) => item.responsible ?? "Não atribuído" },
    {
      key: "progress",
      header: "Progresso",
      render: (item) => (
        <span className={styles.progressCell}>
          <progress value={item.progress} max={100} aria-label={`${item.progress}% concluído`} />
          <small>
            {item.progress}% · {item.completedActivityCount}/{item.activityCount}
          </small>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      mobileRole: "status",
      render: (item) => <StatusBadge label={ImplementationStatusLabel(item.status)} color={ImplementationStatusColor(item.status)} />,
    },
    { key: "forecast", header: "Previsão", render: (item) => day(item.currentExpectedCompletionAt) },
    {
      key: "deadline",
      header: "Cronograma",
      render: (item) => (
        <StatusBadge
          label={ImplementationDeadlineLabel(item.deadlineStatus as ImplementationDeadlineStatus, item.daysOverdue)}
          color={ImplementationDeadlineColor(item.deadlineStatus as ImplementationDeadlineStatus)}
        />
      ),
    },
  ];
  return (
    <Card
      title="Implantações"
      description="Abertas que mais precisam de atenção: atrasadas primeiro, depois aguardando passagem e as de previsão mais próxima."
      display="default"
      actions={<SeeAll href="/implementations" label="Ver todas" />}
    >
      <MetricCards
        label="Situação das implantações"
        columns={4}
        items={[
          { label: "Aguardando responsável", value: section.counts.awaitingAssignment, tone: section.counts.awaitingAssignment ? "alert" : "neutral" },
          { label: "Aguardando recebimento", value: section.counts.awaitingReceipt, tone: section.counts.awaitingReceipt ? "alert" : "neutral" },
          { label: "Iniciadas no período", value: section.started.current, hint: comparisonHint(section.started) },
          { label: "Concluídas no período", value: section.completedInPeriod.current, hint: comparisonHint(section.completedInPeriod) },
        ]}
      />
      <DataTable
        columns={columns}
        data={section.watchlist}
        getRowKey={(item) => item.id}
        pagination={false}
        emptyMessage="Nenhuma implantação aberta para os filtros aplicados."
        onRowClick={(item) => onOpen(item.id)}
      />
    </Card>
  );
}

function activityColumns(kind: "open" | "done"): DataTableColumn<DashboardActivityItem>[] {
  return [
    {
      key: "name",
      header: "Atividade",
      mobileRole: "title",
      render: (item) => (
        <span className={styles.nameCell}>
          <strong>{item.name}</strong>
          <small>{item.implementation?.name ?? "Atividade independente"}</small>
        </span>
      ),
    },
    { key: "responsible", header: "Responsável", render: (item) => item.responsible ?? "Sem executor" },
    kind === "open"
      ? { key: "plannedEndAt", header: "Prazo", render: (item) => day(item.plannedEndAt) }
      : { key: "completedAt", header: "Concluída em", render: (item) => dateTime(item.completedAt) },
    {
      key: "deadline",
      header: "Situação",
      mobileRole: "status",
      render: (item) => (
        <StatusBadge
          label={ActivityDeadlineLabel(item.deadlineStatus as ActivityDeadlineStatus, item.daysOverdue)}
          color={ActivityDeadlineColor(item.deadlineStatus as ActivityDeadlineStatus)}
        />
      ),
    },
  ];
}

function ActivitiesSection({ data, onOpen }: { data: DashboardData; onOpen: (id: string) => void }) {
  const section = data.activities!;
  const [tab, setTab] = useState(section.overdue.length ? "overdue" : "dueSoon");
  const rows = tab === "overdue" ? section.overdue : tab === "dueSoon" ? section.dueSoon : section.recentlyCompleted;
  return (
    <Card
      title="Atividades"
      description={`Vencidas, com término nos próximos ${data.parameters.dueSoonDays} dias e concluídas recentemente.`}
      display="default"
      actions={<SeeAll href="/activities" label="Abrir Central" />}
    >
      <Tabs
        items={[
          { value: "overdue", label: `Vencidas (${section.counts.overdue})` },
          { value: "dueSoon", label: `Vencem em ${data.parameters.dueSoonDays} dias (${section.counts.dueSoon})` },
          { value: "done", label: `Concluídas no período (${section.completedInPeriod.current})` },
        ]}
        value={tab}
        onChange={setTab}
      />
      <DataTable
        columns={activityColumns(tab === "done" ? "done" : "open")}
        data={rows}
        getRowKey={(item) => item.id}
        pagination={false}
        emptyMessage={tab === "overdue" ? "Nenhuma atividade vencida." : tab === "dueSoon" ? "Nenhuma atividade vence nos próximos dias." : "Nenhuma atividade concluída recentemente."}
        onRowClick={(item) => onOpen(item.id)}
      />
      {rows.length ? <p className={styles.muted}>Mostrando até 6 atividades. A lista completa está na Central de Atividades.</p> : null}
    </Card>
  );
}

function TicketsSection({ data, onOpen }: { data: DashboardData; onOpen: (id: string) => void }) {
  const section = data.tickets!;
  const [tab, setTab] = useState("open");
  const rows = tab === "open" ? section.oldestOpen : section.recentlyClosed;
  const columns: DataTableColumn<DashboardTicketItem>[] = [
    {
      key: "name",
      header: "Chamado",
      mobileRole: "title",
      render: (item) => (
        <span className={styles.nameCell}>
          <strong>
            #{item.number} · {item.name}
          </strong>
          <small>{item.clientName}</small>
        </span>
      ),
    },
    { key: "responsible", header: "Responsável", hideOnMobile: true, render: (item) => item.responsible ?? "Sem responsável" },
    {
      key: "date",
      header: tab === "open" ? "Aberto" : "Concluído",
      render: (item) => (tab === "open" ? since(item.openedAt) : dateTime(item.closedAt)),
    },
    { key: "status", header: "Status", mobileRole: "status", render: (item) => <StatusBadge label={TICKET_STATUS[item.status].label} color={TICKET_STATUS[item.status].color} /> },
  ];
  return (
    <Card title="Chamados" description="Situação atual e resolvidos no período." display="default" actions={<SeeAll href="/tickets" label="Ver chamados" />}>
      <MetricCards
        label="Resumo dos chamados"
        columns={3}
        items={[
          { label: "Sem responsável", value: section.counts.unassigned, tone: section.counts.unassigned ? "alert" : "neutral" },
          { label: "Abertos no período", value: section.opened.current, hint: comparisonHint(section.opened) },
          {
            label: "Tempo médio até concluir",
            value: section.averageResolutionHours === null ? "—" : `${section.averageResolutionHours.toLocaleString("pt-BR")} h`,
            hint: "Concluídos no período",
          },
        ]}
      />
      {section.implementationFilterIgnored ? (
        <p className={styles.muted}>Chamados não têm vínculo com implantação: o filtro de implantação não se aplica a eles.</p>
      ) : null}
      <Tabs
        items={[
          { value: "open", label: "Abertos há mais tempo" },
          { value: "closed", label: "Resolvidos recentemente" },
        ]}
        value={tab}
        onChange={setTab}
      />
      <DataTable
        columns={columns}
        data={rows}
        getRowKey={(item) => item.id}
        pagination={false}
        emptyMessage={tab === "open" ? "Nenhum chamado aberto." : "Nenhum chamado concluído."}
        onRowClick={(item) => onOpen(item.id)}
      />
    </Card>
  );
}

function DailyReportsSection({ data, onOpen }: { data: DashboardData; onOpen: (id: string) => void }) {
  const section = data.dailyReports!;
  const [tab, setTab] = useState(section.reviewQueue.length ? "review" : "latest");
  const router = useRouter();
  const rows = tab === "review" ? section.reviewQueue : tab === "approved" ? section.recentlyApproved : section.latest;
  const columns: DataTableColumn<DashboardDailyReportItem>[] = [
    {
      key: "work",
      header: "Diário",
      mobileRole: "title",
      render: (item) => (
        <span className={styles.nameCell}>
          <strong>
            Nº {item.number} · {day(item.reportDate)}
          </strong>
          <small>{item.workLabel ?? item.clientName ?? "Sem obra informada"}</small>
        </span>
      ),
    },
    {
      key: "who",
      header: tab === "approved" ? "Aprovado por" : "Criado por",
      hideOnMobile: true,
      render: (item) => (tab === "approved" ? item.approvedByName : item.createdByName) ?? "—",
    },
    {
      key: "status",
      header: "Status",
      mobileRole: "status",
      render: (item) => <StatusBadge label={REPORT_STATUS_LABEL[item.status as DailyReportStatus]} color={REPORT_STATUS_COLOR[item.status as DailyReportStatus]} />,
    },
  ];
  return (
    <Card title="Diário de Obra" description="Aprovações pendentes, últimos registros e obras sem diário recente." display="default" actions={<SeeAll href="/daily-reports" label="Ver diários" />}>
      <MetricCards
        label="Resumo dos diários"
        columns={3}
        items={[
          { label: "Em aberto", value: section.counts.open, hint: "Rascunho, em preenchimento, reprovado ou retificado" },
          { label: "Registrados no período", value: section.counts.inPeriod },
          { label: "Aprovados no período", value: section.approved.current, hint: comparisonHint(section.approved) },
        ]}
      />
      <Tabs
        items={[
          { value: "review", label: `Aguardando aprovação (${section.counts.inReview})` },
          { value: "latest", label: "Últimos registros" },
          { value: "approved", label: "Aprovados recentemente" },
          ...(section.staleWorks.length ? [{ value: "stale", label: `Sem diário recente (${section.counts.staleWorks})` }] : []),
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "stale" ? (
        <ul className={styles.attention}>
          {section.staleWorks.map((work) => (
            <li key={work.implementationId}>
              <Link href={`/implementations/${work.implementationId}?tab=dailyReports`} className={styles.attentionRow}>
                <StatusBadge label={`${work.daysWithoutReport} dias`} color="yellow" />
                <span className={styles.attentionText}>
                  <strong>{work.name}</strong>
                  <small>Último diário em {day(work.lastReportDate)}</small>
                </span>
                <CaretRight size={16} aria-hidden="true" className={styles.chevron} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          getRowKey={(item) => item.id}
          pagination={false}
          emptyMessage={tab === "review" ? "Nenhum diário aguardando aprovação." : "Nenhum diário registrado."}
          onRowClick={(item) => onOpen(item.id)}
        />
      )}
      {tab === "review" && section.counts.inReview > section.reviewQueue.length ? (
        <Button variant="outline" text="Ver todos em análise" onClick={() => router.push("/daily-reports?status=IN_REVIEW")} />
      ) : null}
    </Card>
  );
}
