"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import DataTable from "@/components/ui/DataTable/DataTable";
import type { DataTableColumn } from "@/components/ui/DataTable/DataTable.types";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import FilterBar from "@/components/ui/FilterDrawer/FilterBar";
import FilterCards, { type FilterCardTone } from "@/components/ui/FilterCards/FilterCards";
import FilterDrawer, { FilterDrawerGroup } from "@/components/ui/FilterDrawer/FilterDrawer";
import { useFilterDraft } from "@/components/ui/FilterDrawer/useFilterDraft";
import { formatPeriod, type ActiveFilter } from "@/components/ui/ActiveFilterTags/ActiveFilterTags";
import Input from "@/components/ui/Input/Input";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import ContextHelp from "@/features/help/components/ContextHelp";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import { useAuth } from "@/contexts/AuthContext";
import { useDismissableDetails } from "@/hooks/useDismissableDetails";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import type { DailyReportListItem, DailyReportQuery, DailyReportSortKey, DailyReportStatus } from "@/services/api/daily-reports/daily-reports.types";
import ExportPdfDrawer from "@/features/daily-reports/components/ExportPdfDrawer";
import { useDailyReportCatalogs } from "@/features/daily-reports/components/LinkFields";
import NewDailyReportDrawer from "@/features/daily-reports/components/NewDailyReportDrawer";
import WeatherConditionsDrawer from "@/features/daily-reports/components/WeatherConditionsDrawer";
import { REPORT_STATUS_COLOR, REPORT_STATUS_LABEL, formatDate } from "@/features/daily-reports/daily-report-rules";
import styles from "@/features/daily-reports/components/DailyReport.module.css";

const PAGE_SIZE = 20;
const ALL = "ALL";
const STATUS_ORDER: DailyReportStatus[] = ["DRAFT", "IN_PROGRESS", "IN_REVIEW", "REJECTED", "RECTIFIED", "APPROVED"];
const STATUS_TONE: Record<DailyReportStatus, FilterCardTone> = {
  DRAFT: "neutral",
  IN_PROGRESS: "info",
  IN_REVIEW: "alert",
  REJECTED: "danger",
  RECTIFIED: "alert",
  APPROVED: "primary",
};
const SORT_KEYS: DailyReportSortKey[] = ["number", "reportDate", "status", "createdBy"];

/** Filtros editados no drawer (o status fica nos cards totalizadores). */
type DrawerFilters = Pick<DailyReportQuery, "companyId" | "implementationId" | "from" | "to" | "createdBy" | "search">;

export default function DailyReportsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasPermission } = useAuth();
  const menuRef = useDismissableDetails();
  const canAccess = hasPermission(PERMISSIONS.DAILY_REPORTS);
  const canEdit = hasPermission(PERMISSIONS.DAILY_REPORTS_EDIT);
  const canManage = hasPermission(PERMISSIONS.DAILY_REPORTS_MANAGE);

  const [filters, setFilters] = useState<DrawerFilters>(() => ({
    implementationId: searchParams.get("implementationId") || undefined,
    companyId: searchParams.get("companyId") || undefined,
    createdBy: "ALL",
  }));
  const [status, setStatus] = useState<DailyReportStatus | undefined>(() => (searchParams.get("status") as DailyReportStatus | null) || undefined);
  const [sort, setSort] = useState<{ sortBy: DailyReportSortKey; sortDirection: "asc" | "desc" }>({ sortBy: "reportDate", sortDirection: "desc" });
  const [page, setPage] = useState(1);
  const drawer = useFilterDraft<DrawerFilters>(filters);
  const [newOpen, setNewOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);

  const query = useMemo(() => ({ ...filters, ...sort, status, page, pageSize: PAGE_SIZE }), [filters, sort, status, page]);
  const listQuery = useQuery({
    queryKey: ["daily-reports", query],
    queryFn: async () => (await dailyReportsApi.list(query)).data,
    enabled: canAccess,
  });
  const { companies, implementations } = useDailyReportCatalogs(canAccess);
  const companyName = (id?: string) => companies.data?.find((item) => item.id === id)?.tradeName;
  const implementationName = (id?: string) => implementations.data?.find((item) => item.id === id)?.name;
  const draftImplementations = (implementations.data ?? []).filter((item) => !drawer.draft.companyId || item.companyId === drawer.draft.companyId);
  // "Novo diário" parte dos filtros aplicados, mas só com implantação que aceita diários.
  const openableImplementationId = implementations.data?.find((item) => item.id === filters.implementationId && item.canOpenDailyReport)?.id ?? null;
  const invertedDraftPeriod = Boolean(drawer.draft.from && drawer.draft.to && drawer.draft.from > drawer.draft.to);

  function applyFilters(next: DrawerFilters) {
    setFilters(next);
    setPage(1);
  }

  const activeFilters: ActiveFilter[] = [
    filters.search && { key: "search", label: "Busca", value: filters.search, onRemove: () => applyFilters({ ...filters, search: undefined }) },
    // Implantação depende do cliente: remover o cliente remove a implantação (como no drawer).
    filters.companyId && {
      key: "companyId",
      label: "Cliente",
      value: companyName(filters.companyId) ?? "Cliente selecionado",
      onRemove: () => applyFilters({ ...filters, companyId: undefined, implementationId: undefined }),
    },
    filters.implementationId && {
      key: "implementationId",
      label: "Implantação",
      value: implementationName(filters.implementationId) ?? "Implantação selecionada",
      onRemove: () => applyFilters({ ...filters, implementationId: undefined }),
    },
    (filters.from || filters.to) && {
      key: "period",
      label: "Período",
      value: formatPeriod(filters.from, filters.to),
      onRemove: () => applyFilters({ ...filters, from: undefined, to: undefined }),
    },
    filters.createdBy === "MINE" && { key: "createdBy", label: "Autoria", value: "Abertos por mim", onRemove: () => applyFilters({ ...filters, createdBy: "ALL" }) },
  ].filter((item): item is ActiveFilter => Boolean(item));

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para o Diário de Obra" description="Peça acesso ao módulo Diário de Obra ao administrador." />
      </PageContainer>
    );
  }

  const data = listQuery.data;
  const totalAll = data ? STATUS_ORDER.reduce((sum, key) => sum + data.counts[key], 0) : undefined;
  const columns: DataTableColumn<DailyReportListItem>[] = [
    { key: "number", header: "Nº", sortable: true, mobileRole: "title", render: (item) => `Nº ${item.number}` },
    { key: "reportDate", header: "Data", sortable: true, render: (item) => `${formatDate(item.reportDate)} (${item.weekday})` },
    {
      key: "status",
      header: "Status",
      sortable: true,
      mobileRole: "status",
      render: (item) => (
        <StatusBadge label={item.revision > 0 && item.status === "APPROVED" ? `${item.statusLabel} · rev. ${item.revision}` : item.statusLabel} color={REPORT_STATUS_COLOR[item.status]} />
      ),
    },
    { key: "work", header: "Obra / serviço", render: (item) => item.workLabel ?? "—" },
    { key: "company", header: "Cliente", hideOnMobile: true, render: (item) => item.company?.name ?? "—" },
    { key: "createdBy", header: "Criado por", sortable: true, hideOnMobile: true, render: (item) => item.createdBy.name },
    { key: "approvedBy", header: "Aprovado por", hideOnMobile: true, render: (item) => item.approvedBy?.name ?? "—" },
    { key: "summary", header: "Registro", render: (item) => `${item.workers} prof. · ${item.activities} ativ. · ${item.photos} fotos` },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Diário de Obra"
        help={<ContextHelp context="daily-reports" />}
        description="Registro diário da execução: equipe, clima, atividades e fotos, com aprovação e relatório em PDF."
        action={
          <div className={styles.headerActions}>
            {canEdit ? <Button text="Novo diário" onClick={() => setNewOpen(true)} /> : null}
            {/* Ações secundárias no mesmo menu "⋯" da Central de Chamados. */}
            <details ref={menuRef} className={styles.menu}>
              <summary aria-label="Mais ações do Diário de Obra">⋯</summary>
              <div className={styles.menuItems}>
                <button type="button" onClick={() => setExportOpen(true)}>
                  Gerar relatório em PDF
                </button>
                {canManage ? (
                  <button type="button" onClick={() => setWeatherOpen(true)}>
                    Condições climáticas
                  </button>
                ) : null}
              </div>
            </details>
          </div>
        }
      />

      <FilterCards
        label="Status dos diários"
        value={status ?? ALL}
        onChange={(value) => {
          // Clicar no card ativo volta para todos os status.
          setStatus(value === ALL || value === status ? undefined : (value as DailyReportStatus));
          setPage(1);
        }}
        items={[
          { value: ALL, label: "Todos", count: totalAll, tone: "neutral" },
          ...STATUS_ORDER.map((key) => ({ value: key, label: REPORT_STATUS_LABEL[key], count: data?.counts[key], tone: STATUS_TONE[key] })),
        ]}
      />

      <FilterBar activeFilters={activeFilters} onClearAll={() => applyFilters({ createdBy: "ALL" })} onOpen={drawer.openDrawer} />

      {listQuery.isError ? (
        <PageState type="error" title="Não foi possível carregar os diários" action={{ label: "Tentar novamente", onClick: () => void listQuery.refetch() }} />
      ) : (
        <Card title="Diários" display="default">
          <DataTable<DailyReportListItem>
            columns={columns}
            data={data?.items ?? []}
            getRowKey={(item) => item.id}
            isLoading={listQuery.isLoading}
            pagination={false}
            emptyMessage={activeFilters.length || status ? "Nenhum diário encontrado para os filtros aplicados." : "Nenhum diário registrado. Abra o diário do dia para começar."}
            onRowClick={(item) => router.push(`/daily-reports/${item.id}`)}
            sortKey={sort.sortBy}
            sortDirection={sort.sortDirection}
            onSortChange={(key, direction) => {
              if (!SORT_KEYS.includes(key as DailyReportSortKey)) return;
              setSort({ sortBy: key as DailyReportSortKey, sortDirection: direction });
              setPage(1);
            }}
          />
          <div className={styles.pager}>
            <span>
              Página {data?.page ?? page} de {Math.max(data?.totalPages ?? 1, 1)} · {data?.total ?? 0} diários
            </span>
            <div className={styles.row}>
              <Button variant="outline" text="Anterior" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} />
              <Button variant="outline" text="Próxima" disabled={page >= (data?.totalPages ?? 0)} onClick={() => setPage((value) => value + 1)} />
            </div>
          </div>
        </Card>
      )}

      <FilterDrawer
        open={drawer.open}
        onClose={drawer.close}
        title="Filtrar diários"
        applyDisabled={invertedDraftPeriod}
        applyDisabledReason="Corrija o período: a data inicial deve ser anterior à final."
        onClear={() => drawer.setDraft({ createdBy: "ALL" })}
        onApply={() => {
          applyFilters({ ...drawer.draft, search: drawer.draft.search?.trim() || undefined });
          drawer.close();
        }}
      >
        <Input
          id="filter-search"
          label="Buscar por obra, cliente, autor ou número"
          placeholder="Digite um termo de busca"
          value={drawer.draft.search ?? ""}
          onChange={(event) => drawer.patch({ search: event.target.value })}
        />
        <Select
          id="filter-company"
          label="Cliente"
          placeholder={null}
          options={[{ value: "", label: "Todos" }, ...(companies.data ?? []).map((item) => ({ value: item.id, label: item.tradeName }))]}
          value={drawer.draft.companyId ?? ""}
          onChange={(event) => drawer.patch({ companyId: event.target.value || undefined, implementationId: undefined })}
        />
        <Select
          id="filter-implementation"
          label="Implantação"
          placeholder={null}
          options={[{ value: "", label: "Todas" }, ...draftImplementations.map((item) => ({ value: item.id, label: item.name }))]}
          value={drawer.draft.implementationId ?? ""}
          onChange={(event) => drawer.patch({ implementationId: event.target.value || undefined })}
        />
        <FilterDrawerGroup legend="Data do diário">
          <DatePicker
            label="De"
            value={drawer.draft.from ?? ""}
            error={invertedDraftPeriod ? "Data inicial posterior à final." : undefined}
            onChange={(value) => drawer.patch({ from: value || undefined })}
          />
          <DatePicker
            label="Até"
            value={drawer.draft.to ?? ""}
            error={invertedDraftPeriod ? "Data final anterior à inicial." : undefined}
            onChange={(value) => drawer.patch({ to: value || undefined })}
          />
        </FilterDrawerGroup>
        <CheckBoxInput
          id="filter-mine"
          label="Somente diários abertos por mim"
          checked={drawer.draft.createdBy === "MINE"}
          onChange={(event) => drawer.patch({ createdBy: event.target.checked ? "MINE" : "ALL" })}
        />
      </FilterDrawer>

      <NewDailyReportDrawer
        key={`new-${filters.companyId ?? ""}-${openableImplementationId ?? ""}`}
        open={newOpen}
        onClose={() => setNewOpen(false)}
        initialLinks={{ companyId: filters.companyId ?? null, implementationId: openableImplementationId }}
      />
      <ExportPdfDrawer
        key={`export-${filters.companyId ?? ""}-${filters.implementationId ?? ""}-${filters.from ?? ""}-${filters.to ?? ""}`}
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        initialLinks={{ companyId: filters.companyId ?? null, implementationId: filters.implementationId ?? null }}
        initialPeriod={{ from: filters.from, to: filters.to }}
      />
      <WeatherConditionsDrawer open={weatherOpen} onClose={() => setWeatherOpen(false)} />
    </PageContainer>
  );
}
