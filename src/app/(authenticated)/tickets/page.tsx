"use client";

import { useDialogFocus } from "@/hooks/useDialogFocus";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunnelSimple, UploadSimple, X } from "@phosphor-icons/react";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import DataTable from "@/components/ui/DataTable/DataTable";
import Drawer from "@/components/layout/Drawer/Drawer";
import Input from "@/components/ui/Input/Input";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Tabs from "@/components/ui/Tabs/Tabs";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { ticketsApi } from "@/services/api/tickets/tickets.api";
import type {
  Ticket,
  TicketQuery,
  TicketStats,
  TicketStatus,
} from "@/services/api/tickets/tickets.types";
import styles from "./page.module.css";

const statusOptions = [
  { value: "OPEN", label: "Aberto" },
  { value: "IN_PROGRESS", label: "Em andamento" },
  { value: "CLOSED", label: "Concluído" },
];
const statusLabel: Record<TicketStatus, string> = {
  OPEN: "Aberto",
  IN_PROGRESS: "Em andamento",
  CLOSED: "Concluído",
};
const statusColor: Record<TicketStatus, "blue" | "yellow" | "green"> = {
  OPEN: "blue",
  IN_PROGRESS: "yellow",
  CLOSED: "green",
};
const importMapFields = [
  ["name", "Nome"],
  ["description", "Descrição"],
  ["company", "Cliente"],
  ["unit", "Unidade"],
  ["provider", "Provedor"],
  ["reason", "Motivo"],
  ["status", "Status"],
  ["openedAt", "Data de abertura"],
  ["closedAt", "Data de conclusão"],
] as const;

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

function downloadIssues(
  issues: { line: number; field: string; message: string }[],
) {
  const escape = (value: string) => {
    const safe = /^[\s]*[=+@\-\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [
    ["Linha", "Campo", "Erro"],
    ...issues.map((issue) => [String(issue.line), issue.field, issue.message]),
  ]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "erros-importacao-chamados.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

function filterCount(filters: TicketQuery, search: string) {
  return [
    search.trim(),
    filters.companyId,
    filters.unitId,
    filters.providerId,
    filters.reasonId,
    filters.status,
    filters.openedFrom,
    filters.openedTo,
    filters.closedFrom,
    filters.closedTo,
  ].filter(Boolean).length;
}

function DistributionList({ items }: { items: TicketStats["byProvider"] }) {
  if (!items.length) {
    return <p className={styles.muted}>Sem chamados no período selecionado.</p>;
  }

  const maximum = Math.max(...items.map((item) => item.count), 1);
  return (
    <div className={styles.barList}>
      {items.slice(0, 5).map((item) => (
        <div className={styles.barRow} key={item.id}>
          <div className={styles.barLabel}>
            <span>{item.name}</span>
            <strong>{item.count}</strong>
          </div>
          <div
            className={styles.barTrack}
            role="img"
            aria-label={`${item.name}: ${item.count} chamados`}
          >
            <span
              style={{ width: `${Math.max((item.count / maximum) * 100, 3)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function TicketsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.OCCURRENCES);
  const canCreate = hasPermission(PERMISSIONS.TICKETS_CREATE);
  const canImport = hasPermission(PERMISSIONS.TICKETS_IMPORT);
  const canExport = hasPermission(PERMISSIONS.TICKETS_EXPORT);
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("list");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<TicketQuery>(() => ({
    companyId: searchParams.get("companyId") || undefined,
    providerId: searchParams.get("providerId") || undefined,
    sortBy: "openedAt",
    sortDirection: "asc",
  }));
  const [draftFilters, setDraftFilters] = useState<TicketQuery>(filters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dashboardRange, setDashboardRange] = useState({
    openedFrom: "",
    openedTo: "",
  });
  const [importOpen, setImportOpen] = useState(false);
  const importDialogRef = useDialogFocus<HTMLElement>(importOpen, () =>
    setImportOpen(false),
  );
  const [importFile, setImportFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<
    Awaited<ReturnType<typeof ticketsApi.previewImport>>["data"] | null
  >(null);
  const [importResult, setImportResult] = useState<{
    imported: number;
    ignored: number;
    invalid: number;
    possibleDuplicates: number;
    issues: { line: number; field: string; message: string }[];
  } | null>(null);
  const [mapping, setMapping] = useState<Record<string, string | undefined>>(
    {},
  );
  const [mappingChanged, setMappingChanged] = useState(false);
  const [validRowsOnly, setValidRowsOnly] = useState(false);
  const queryParams = useMemo(
    () => ({ ...filters, search: search || undefined, page, pageSize: 20 }),
    [filters, page, search],
  );
  const ticketsQuery = useQuery({
    queryKey: ["tickets", queryParams],
    queryFn: () => ticketsApi.list(queryParams),
    enabled: canAccess && tab === "list",
  });
  const statsQuery = useQuery({
    queryKey: ["tickets-stats", filters, search],
    queryFn: () =>
      ticketsApi.stats({ ...filters, search: search || undefined }),
    enabled: canAccess && tab === "list",
  });
  const dashboardStatsQuery = useQuery({
    queryKey: ["tickets-dashboard-stats", dashboardRange],
    queryFn: () =>
      ticketsApi.stats({
        openedFrom: dashboardRange.openedFrom || undefined,
        openedTo: dashboardRange.openedTo || undefined,
      }),
    enabled:
      canAccess &&
      tab === "dashboard" &&
      !(
        dashboardRange.openedFrom &&
        dashboardRange.openedTo &&
        dashboardRange.openedFrom > dashboardRange.openedTo
      ),
  });
  const catalogsQuery = useQuery({
    queryKey: ["tickets-catalogs"],
    queryFn: () => ticketsApi.catalogs(),
    enabled: canAccess,
  });
  const reasonsQuery = useQuery({
    queryKey: ["ticket-reasons", false],
    queryFn: () => ticketsApi.reasons(),
    enabled: canAccess,
  });
  const companies = catalogsQuery.data?.data.companies ?? [];
  const providers = catalogsQuery.data?.data.providers ?? [];
  const reasons = reasonsQuery.data?.data ?? [];
  const unitsQuery = useQuery({
    queryKey: ["ticket-units", draftFilters.companyId],
    queryFn: () => ticketsApi.units(draftFilters.companyId!),
    enabled: canAccess && Boolean(draftFilters.companyId),
  });
  const units = unitsQuery.data?.data ?? [];

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["tickets"] }),
      queryClient.invalidateQueries({ queryKey: ["tickets-stats"] }),
      queryClient.invalidateQueries({ queryKey: ["tickets-dashboard-stats"] }),
    ]);
  };

  const previewMutation = useMutation({
    mutationFn: () => ticketsApi.previewImport(importFile!, mapping),
    onSuccess: (response) => {
      setPreview(response.data);
      setMapping(response.data.mapping ?? {});
      setMappingChanged(false);
    },
    onError: (error) =>
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível validar o arquivo.",
      ),
  });
  const importMutation = useMutation({
    mutationFn: () =>
      ticketsApi.importFile(importFile!, {
        mapping,
        importValidRowsOnly: validRowsOnly,
      }),
    onSuccess: async (response) => {
      setImportResult(response.data);
      toast.success(
        `${response.data.imported} chamado(s) importado(s); ${response.data.ignored} ignorado(s).`,
      );
      setImportFile(null);
      setPreview(null);
      setValidRowsOnly(false);
      await refresh();
      if (response.data.ignored === 0) setImportOpen(false);
    },
    onError: (error) =>
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível importar os chamados.",
      ),
  });

  if (!canAccess)
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Acesso não permitido"
          description="Você não possui permissão para acessar chamados."
        />
      </PageContainer>
    );

  const items = ticketsQuery.data?.data.items ?? [];
  const totals = statsQuery.data?.data.byStatus;
  const dashboardTotals = dashboardStatsQuery.data?.data.byStatus;
  const invalidDashboardRange = Boolean(
    dashboardRange.openedFrom &&
    dashboardRange.openedTo &&
    dashboardRange.openedFrom > dashboardRange.openedTo,
  );
  const invalidFilterRanges = Boolean(
    (draftFilters.openedFrom &&
      draftFilters.openedTo &&
      draftFilters.openedFrom > draftFilters.openedTo) ||
    (draftFilters.closedFrom &&
      draftFilters.closedTo &&
      draftFilters.closedFrom > draftFilters.closedTo),
  );
  const tableColumns = [
    {
      key: "number",
      header: "Número",
      sortable: true,
      mobileRole: "title" as const,
      render: (ticket: Ticket) => <strong>#{ticket.number}</strong>,
    },
    {
      key: "name",
      header: "Nome",
      width: "22%",
      sortable: true,
      mobileRole: "title" as const,
      render: (ticket: Ticket) => <strong>{ticket.name}</strong>,
    },
    {
      key: "company",
      header: "Cliente",
      sortable: true,
      render: (ticket: Ticket) => ticket.company.tradeName,
    },
    {
      key: "unit",
      header: "Unidade",
      sortable: true,
      render: (ticket: Ticket) => ticket.unit?.name ?? "—",
    },
    {
      key: "provider",
      header: "Provedor",
      sortable: true,
      render: (ticket: Ticket) => ticket.provider.name,
    },
    {
      key: "reason",
      header: "Motivo",
      sortable: true,
      render: (ticket: Ticket) => ticket.reason.name,
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      mobileRole: "status" as const,
      render: (ticket: Ticket) => (
        <StatusBadge
          label={statusLabel[ticket.status]}
          color={statusColor[ticket.status]}
        />
      ),
    },
    {
      key: "openedAt",
      header: "Abertura",
      sortable: true,
      render: (ticket: Ticket) => formatDate(ticket.openedAt),
    },
    {
      key: "closedAt",
      header: "Conclusão",
      sortable: true,
      render: (ticket: Ticket) => formatDate(ticket.closedAt),
    },
    {
      key: "durationLabel",
      header: "Duração",
      render: (ticket: Ticket) => ticket.durationLabel,
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Chamados"
        description="Registre ocorrências, acompanhe o andamento e consulte o histórico."
        action={
          <div className={styles.actions}>
            {canCreate ? (
              <Button
                text="Novo chamado"
                onClick={() => router.push("/tickets/new")}
              />
            ) : null}
            {canImport || canExport ? (
              <details className={styles.menu}>
                <summary aria-label="Mais ações de chamados">⋯</summary>
                <div className={styles.menuItems}>
                  {canImport ? (
                    <button
                      type="button"
                      onClick={() => {
                        setImportOpen(true);
                        setImportFile(null);
                        setPreview(null);
                        setImportResult(null);
                        setMappingChanged(false);
                      }}
                    >
                      <UploadSimple size={17} /> Importar
                    </button>
                  ) : null}
                  {canExport ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void ticketsApi
                            .export(queryParams, "csv")
                            .catch(() =>
                              toast.error("Não foi possível exportar CSV."),
                            )
                        }
                      >
                        Exportar CSV
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void ticketsApi
                            .export(queryParams, "xlsx")
                            .catch(() =>
                              toast.error("Não foi possível exportar XLSX."),
                            )
                        }
                      >
                        Exportar XLSX
                      </button>
                    </>
                  ) : null}
                </div>
              </details>
            ) : null}
          </div>
        }
      />

      <Tabs
        items={[
          { value: "list", label: "Lista" },
          { value: "dashboard", label: "Painel" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "dashboard" ? (
        <section
          role="tabpanel"
          id="panel-dashboard"
          className={styles.tabPanel}
        >
          <div className={styles.dashboardToolbar}>
            <p>Indicadores do período</p>
            <fieldset className={styles.dateGroup}>
              <legend>Data de abertura</legend>
              <Input
                label="De"
                type="date"
                value={dashboardRange.openedFrom}
                error={
                  invalidDashboardRange
                    ? "A data inicial deve anteceder a data final."
                    : undefined
                }
                onChange={(event) =>
                  setDashboardRange((range) => ({
                    ...range,
                    openedFrom: event.target.value,
                  }))
                }
              />
              <Input
                label="Até"
                type="date"
                value={dashboardRange.openedTo}
                error={
                  invalidDashboardRange
                    ? "A data final deve suceder a data inicial."
                    : undefined
                }
                onChange={(event) =>
                  setDashboardRange((range) => ({
                    ...range,
                    openedTo: event.target.value,
                  }))
                }
              />
            </fieldset>
          </div>
          {invalidDashboardRange ? (
            <PageState
              type="error"
              title="Corrija o intervalo de abertura para atualizar o painel."
            />
          ) : dashboardStatsQuery.isLoading ? (
            <PageState type="loading" title="Carregando indicadores" />
          ) : dashboardStatsQuery.isError ? (
            <PageState
              type="error"
              title="Não foi possível calcular os indicadores"
              action={{
                label: "Tentar novamente",
                onClick: () => void dashboardStatsQuery.refetch(),
              }}
            />
          ) : (
            <>
              <section
                className={styles.metrics}
                aria-label="Indicadores de chamados"
              >
                <Card title="Total" display="default">
                  <strong>{dashboardStatsQuery.data?.data.total ?? "—"}</strong>
                </Card>
                <Card title="Abertos" display="default">
                  <strong>{dashboardTotals?.OPEN ?? "—"}</strong>
                </Card>
                <Card title="Em andamento" display="default">
                  <strong>{dashboardTotals?.IN_PROGRESS ?? "—"}</strong>
                </Card>
                <Card title="Concluídos" display="default">
                  <strong>{dashboardTotals?.CLOSED ?? "—"}</strong>
                </Card>
              </section>
              {catalogsQuery.isError || reasonsQuery.isError ? (
                <PageState
                  type="error"
                  title="Não foi possível carregar todos os filtros"
                  action={{
                    label: "Tentar novamente",
                    onClick: () => {
                      void catalogsQuery.refetch();
                      void reasonsQuery.refetch();
                    },
                  }}
                />
              ) : null}
              <section
                className={styles.breakdowns}
                aria-label="Distribuição dos chamados"
              >
                <Card title="Por provedor" display="default">
                  <DistributionList
                    items={dashboardStatsQuery.data?.data.byProvider ?? []}
                  />
                </Card>
                <Card title="Por cliente" display="default">
                  <DistributionList
                    items={dashboardStatsQuery.data?.data.byCompany ?? []}
                  />
                </Card>
                <Card title="Por motivo" display="default">
                  <DistributionList
                    items={dashboardStatsQuery.data?.data.byReason ?? []}
                  />
                </Card>
              </section>
              {dashboardStatsQuery.data?.data.total === 0 ? (
                <PageState
                  type="empty"
                  title="Nenhum chamado no período selecionado"
                />
              ) : null}
            </>
          )}
        </section>
      ) : (
        <section role="tabpanel" id="panel-list" className={styles.tabPanel}>
          <div className={styles.searchBar}>
            <p className={styles.muted}>
              {search
                ? `Busca aplicada: “${search}”`
                : "Consulte e filtre os chamados registrados."}
            </p>
            <Button
              variant="outline"
              text={
                <>
                  <FunnelSimple size={18} /> Filtros
                  {filterCount(filters, search)
                    ? ` (${filterCount(filters, search)})`
                    : ""}
                </>
              }
              onClick={() => {
                setDraftFilters(filters);
                setSearchDraft(search);
                setFiltersOpen(true);
              }}
            />
          </div>

          <section
            className={styles.metrics}
            aria-label="Indicadores dos filtros aplicados"
          >
            <Card title="Total" display="default">
              <strong>{statsQuery.data?.data.total ?? "—"}</strong>
            </Card>
            <Card title="Abertos" display="default">
              <strong>{totals?.OPEN ?? "—"}</strong>
            </Card>
            <Card title="Em andamento" display="default">
              <strong>{totals?.IN_PROGRESS ?? "—"}</strong>
            </Card>
            <Card title="Concluídos" display="default">
              <strong>{totals?.CLOSED ?? "—"}</strong>
            </Card>
          </section>
          {statsQuery.isLoading ? (
            <PageState type="loading" title="Atualizando indicadores" />
          ) : null}
          {statsQuery.isError ? (
            <PageState
              type="error"
              title="Não foi possível calcular os indicadores"
              action={{
                label: "Tentar novamente",
                onClick: () => void statsQuery.refetch(),
              }}
            />
          ) : null}

          {ticketsQuery.isError ? (
            <PageState
              type="error"
              title="Não foi possível carregar chamados"
              action={{
                label: "Tentar novamente",
                onClick: () => void ticketsQuery.refetch(),
              }}
            />
          ) : (
            <Card title="Chamados" display="default">
              <DataTable<Ticket>
                columns={tableColumns}
                data={items}
                getRowKey={(ticket) => ticket.id}
                isLoading={ticketsQuery.isLoading}
                pagination={false}
                emptyMessage="Nenhum chamado encontrado para os filtros aplicados."
                onRowClick={(ticket) => router.push(`/tickets/${ticket.id}`)}
                sortKey={filters.sortBy ?? "openedAt"}
                sortDirection={filters.sortDirection ?? "asc"}
                onSortChange={(key, direction) => {
                  if (
                    [
                      "openedAt",
                      "closedAt",
                      "name",
                      "number",
                      "status",
                      "createdAt",
                      "company",
                      "unit",
                      "provider",
                      "reason",
                    ].includes(key)
                  ) {
                    setPage(1);
                    setFilters((current) => ({
                      ...current,
                      sortBy: key as TicketQuery["sortBy"],
                      sortDirection: direction,
                    }));
                  }
                }}
              />
              <div className={styles.pager}>
                <span>
                  Página {page} de {ticketsQuery.data?.data.totalPages ?? 0} ·{" "}
                  {ticketsQuery.data?.data.total ?? 0} chamados
                </span>
                <div>
                  <Button
                    variant="outline"
                    text="Anterior"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  />
                  <Button
                    variant="outline"
                    text="Próxima"
                    disabled={page >= (ticketsQuery.data?.data.totalPages ?? 0)}
                    onClick={() => setPage((value) => value + 1)}
                  />
                </div>
              </div>
            </Card>
          )}
        </section>
      )}

      <Drawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filtrar chamados"
        description="Os filtros só serão aplicados após confirmar."
        footer={
          <div className={styles.dialogActions}>
            <Button
              variant="outline"
              text="Limpar filtros"
              onClick={() => {
                const clean: TicketQuery = {
                  sortBy: filters.sortBy ?? "openedAt",
                  sortDirection: filters.sortDirection ?? "asc",
                };
                setDraftFilters(clean);
                setFilters(clean);
                setSearch("");
                setSearchDraft("");
                setPage(1);
              }}
            />
            <Button
              variant="outline"
              text="Cancelar"
              onClick={() => setFiltersOpen(false)}
            />
            <Button
              text="Aplicar filtros"
              disabled={invalidFilterRanges}
              onClick={() => {
                setFilters(draftFilters);
                setSearch(searchDraft.trim());
                setPage(1);
                setFiltersOpen(false);
              }}
            />
          </div>
        }
      >
        <div className={styles.filters}>
          <Input
            label="Buscar por nome ou descrição"
            value={searchDraft}
            placeholder="Digite um termo de busca"
            onChange={(event) => setSearchDraft(event.target.value)}
          />
          <Select
            label="Cliente"
            value={draftFilters.companyId ?? ""}
            options={companies.map((item) => ({
              value: item.id,
              label: item.tradeName,
            }))}
            placeholder="Todos"
            onChange={(event) =>
              setDraftFilters((current) => ({
                ...current,
                companyId: event.target.value || undefined,
                unitId: undefined,
              }))
            }
          />
          <Select
            label="Unidade"
            value={draftFilters.unitId ?? ""}
            options={units.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            placeholder={draftFilters.companyId ? "Todas" : "Selecione cliente"}
            disabled={!draftFilters.companyId}
            onChange={(event) =>
              setDraftFilters((current) => ({
                ...current,
                unitId: event.target.value || undefined,
              }))
            }
          />
          <Select
            label="Provedor"
            value={draftFilters.providerId ?? ""}
            options={providers.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            placeholder="Todos"
            onChange={(event) =>
              setDraftFilters((current) => ({
                ...current,
                providerId: event.target.value || undefined,
              }))
            }
          />
          <Select
            label="Motivo"
            value={draftFilters.reasonId ?? ""}
            options={reasons
              .filter((item) => item.isActive)
              .map((item) => ({ value: item.id, label: item.name }))}
            placeholder="Todos"
            onChange={(event) =>
              setDraftFilters((current) => ({
                ...current,
                reasonId: event.target.value || undefined,
              }))
            }
          />
          <Select
            label="Status"
            value={draftFilters.status ?? ""}
            options={statusOptions}
            placeholder="Todos"
            onChange={(event) =>
              setDraftFilters((current) => ({
                ...current,
                status: (event.target.value || undefined) as
                  | TicketStatus
                  | undefined,
              }))
            }
          />
          <fieldset className={styles.dateGroup}>
            <legend>Período de abertura</legend>
            <Input
              label="De"
              type="date"
              value={draftFilters.openedFrom ?? ""}
              error={
                draftFilters.openedFrom &&
                draftFilters.openedTo &&
                draftFilters.openedFrom > draftFilters.openedTo
                  ? "Data inicial posterior à final."
                  : undefined
              }
              onChange={(event) =>
                setDraftFilters((current) => ({
                  ...current,
                  openedFrom: event.target.value || undefined,
                }))
              }
            />
            <Input
              label="Até"
              type="date"
              value={draftFilters.openedTo ?? ""}
              error={
                draftFilters.openedFrom &&
                draftFilters.openedTo &&
                draftFilters.openedFrom > draftFilters.openedTo
                  ? "Data final anterior à inicial."
                  : undefined
              }
              onChange={(event) =>
                setDraftFilters((current) => ({
                  ...current,
                  openedTo: event.target.value || undefined,
                }))
              }
            />
          </fieldset>
          <fieldset className={styles.dateGroup}>
            <legend>Período de conclusão</legend>
            <Input
              label="De"
              type="date"
              value={draftFilters.closedFrom ?? ""}
              error={
                draftFilters.closedFrom &&
                draftFilters.closedTo &&
                draftFilters.closedFrom > draftFilters.closedTo
                  ? "Data inicial posterior à final."
                  : undefined
              }
              onChange={(event) =>
                setDraftFilters((current) => ({
                  ...current,
                  closedFrom: event.target.value || undefined,
                }))
              }
            />
            <Input
              label="Até"
              type="date"
              value={draftFilters.closedTo ?? ""}
              error={
                draftFilters.closedFrom &&
                draftFilters.closedTo &&
                draftFilters.closedFrom > draftFilters.closedTo
                  ? "Data final anterior à inicial."
                  : undefined
              }
              onChange={(event) =>
                setDraftFilters((current) => ({
                  ...current,
                  closedTo: event.target.value || undefined,
                }))
              }
            />
          </fieldset>
        </div>
      </Drawer>

      {importOpen ? (
        <div className={styles.overlay} role="presentation">
          <section
            ref={importDialogRef}
            tabIndex={-1}
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
          >
            <div className={styles.dialogHeader}>
              <div>
                <h2 id="import-title">Importar chamados</h2>
                <p>
                  CSV/XLSX, máximo 5 MB e 500 linhas. Não criamos cadastros
                  relacionados automaticamente. O número do chamado é gerado
                  pela plataforma e não é importado do arquivo.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar importação"
                onClick={() => setImportOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.importTools}>
              <Button
                variant="outline"
                text="Modelo CSV"
                onClick={() =>
                  void ticketsApi
                    .downloadTemplate("csv")
                    .catch(() =>
                      toast.error("Não foi possível baixar o modelo CSV."),
                    )
                }
              />
              <Button
                variant="outline"
                text="Modelo XLSX"
                onClick={() =>
                  void ticketsApi
                    .downloadTemplate("xlsx")
                    .catch(() =>
                      toast.error("Não foi possível baixar o modelo XLSX."),
                    )
                }
              />
            </div>
            <label className={styles.fileLabel}>
              Arquivo CSV ou XLSX
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={(event) => {
                  setImportFile(event.target.files?.[0] ?? null);
                  setPreview(null);
                  setImportResult(null);
                }}
              />
            </label>
            {importResult && importResult.issues.length ? (
              <>
                <div className={styles.previewSummary}>
                  <span>{importResult.imported} importados</span>
                  <span>{importResult.ignored} ignorados</span>
                  <Button
                    variant="outline"
                    text="Baixar inconsistências CSV"
                    onClick={() => downloadIssues(importResult.issues)}
                  />
                </div>
                <div className={styles.invalidLine}>
                  {importResult.issues.slice(0, 20).map((issue, index) => (
                    <small key={`${issue.line}-${issue.field}-${index}`}>
                      Linha {issue.line} · {issue.field}: {issue.message}
                    </small>
                  ))}
                </div>
              </>
            ) : null}
            {preview ? (
              <>
                <div className={styles.previewSummary}>
                  <span>{preview.totalRows} linhas</span>
                  <span>{preview.validRows} válidas</span>
                  <span>{preview.invalidRows} inválidas</span>
                  <span>{preview.possibleDuplicates} possíveis duplicadas</span>
                  <Button
                    variant="outline"
                    text="Revalidar prévia"
                    disabled={previewMutation.isPending}
                    onClick={() => previewMutation.mutate()}
                  />
                </div>
                <div className={styles.mappingGrid}>
                  {importMapFields.map(([key, label]) => (
                    <Select
                      key={key}
                      label={`Coluna: ${label}`}
                      value={mapping[key] ?? ""}
                      options={preview.headers.map((header) => ({
                        value: header,
                        label: header,
                      }))}
                      placeholder="Não mapeada"
                      onChange={(event) => {
                        setMappingChanged(true);
                        setMapping((current) => ({
                          ...current,
                          [key]: event.target.value || undefined,
                        }));
                      }}
                    />
                  ))}
                </div>
                {mappingChanged ? (
                  <p className={styles.invalidLine} role="status">
                    O mapeamento foi alterado. Valide a prévia novamente antes
                    de importar.
                  </p>
                ) : null}
                {preview.rows.slice(0, 10).map((row) => (
                  <div
                    key={row.line}
                    className={
                      row.valid && !row.possibleDuplicate
                        ? styles.validLine
                        : styles.invalidLine
                    }
                  >
                    <strong>Linha {row.line}</strong> ·{" "}
                    {row.values.name ?? "(sem nome)"}
                    {row.possibleDuplicate ? " · Possível duplicidade" : ""}
                    {row.errors.map((error) => (
                      <small key={`${error.field}-${error.message}`}>
                        {error.field}: {error.message}
                      </small>
                    ))}
                  </div>
                ))}
                {preview.invalidRows > 0 ? (
                  <label className={styles.confirmValid}>
                    <input
                      type="checkbox"
                      checked={validRowsOnly}
                      onChange={(event) =>
                        setValidRowsOnly(event.target.checked)
                      }
                    />{" "}
                    Importar somente linhas válidas e ignorar inválidas
                  </label>
                ) : null}
              </>
            ) : null}
            <div className={styles.dialogActions}>
              <Button
                variant="outline"
                text="Fechar"
                onClick={() => setImportOpen(false)}
              />
              {preview ? (
                <Button
                  text={
                    importMutation.isPending
                      ? "Importando..."
                      : "Confirmar importação"
                  }
                  disabled={
                    importMutation.isPending ||
                    mappingChanged ||
                    preview.validRows === 0 ||
                    preview.possibleDuplicates > 0 ||
                    (preview.invalidRows > 0 && !validRowsOnly)
                  }
                  onClick={() => importMutation.mutate()}
                />
              ) : (
                <Button
                  text={
                    previewMutation.isPending
                      ? "Validando..."
                      : "Validar prévia"
                  }
                  disabled={!importFile || previewMutation.isPending}
                  onClick={() => previewMutation.mutate()}
                />
              )}
            </div>
          </section>
        </div>
      ) : null}
    </PageContainer>
  );
}
