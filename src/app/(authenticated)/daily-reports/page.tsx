"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import DataTable from "@/components/ui/DataTable/DataTable";
import type { DataTableColumn } from "@/components/ui/DataTable/DataTable.types";
import Input from "@/components/ui/Input/Input";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import type { DailyReportListItem, DailyReportQuery, DailyReportStatus } from "@/services/api/daily-reports/daily-reports.types";
import ExportPdfDrawer from "@/features/daily-reports/components/ExportPdfDrawer";
import NewDailyReportDrawer from "@/features/daily-reports/components/NewDailyReportDrawer";
import WeatherConditionsDrawer from "@/features/daily-reports/components/WeatherConditionsDrawer";
import { REPORT_STATUS_COLOR, REPORT_STATUS_LABEL, formatDate } from "@/features/daily-reports/daily-report-rules";
import styles from "@/features/daily-reports/components/DailyReport.module.css";

const PAGE_SIZE = 20;
const COUNTER_ORDER: DailyReportStatus[] = ["DRAFT", "IN_PROGRESS", "IN_REVIEW", "REJECTED", "RECTIFIED", "APPROVED"];

export default function DailyReportsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasPermission } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.DAILY_REPORTS);
  const canEdit = hasPermission(PERMISSIONS.DAILY_REPORTS_EDIT);
  const canManage = hasPermission(PERMISSIONS.DAILY_REPORTS_MANAGE);
  const canApprove = hasPermission(PERMISSIONS.DAILY_REPORTS_APPROVE);

  const [filters, setFilters] = useState<DailyReportQuery>(() => ({
    implementationId: searchParams.get("implementationId") || undefined,
    status: (searchParams.get("status") as DailyReportStatus | null) || undefined,
    createdBy: "ALL",
  }));
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [newOpen, setNewOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);

  const query = useMemo(() => ({ ...filters, search: search || undefined, page, pageSize: PAGE_SIZE }), [filters, search, page]);
  const listQuery = useQuery({
    queryKey: ["daily-reports", query],
    queryFn: async () => (await dailyReportsApi.list(query)).data,
    enabled: canAccess,
  });
  const implementationsQuery = useQuery({
    queryKey: ["daily-report-implementations"],
    queryFn: async () => (await dailyReportsApi.catalogImplementations()).data,
    enabled: canAccess,
  });

  function setFilter(changes: Partial<DailyReportQuery>) {
    setFilters((current) => ({ ...current, ...changes }));
    setPage(1);
  }

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para o Diário de Obra" description="Peça acesso ao módulo Diário de Obra ao administrador." />
      </PageContainer>
    );
  }

  const data = listQuery.data;
  const columns: DataTableColumn<DailyReportListItem>[] = [
    {
      key: "number",
      header: "Diário",
      mobileRole: "title",
      render: (item) => (
        <span>
          <strong>Nº {item.number}</strong> · {formatDate(item.reportDate)} <span className={styles.muted}>({item.weekday})</span>
        </span>
      ),
    },
    { key: "status", header: "Status", mobileRole: "status", render: (item) => <StatusBadge label={item.revision > 0 && item.status === "APPROVED" ? `${item.statusLabel} · rev. ${item.revision}` : item.statusLabel} color={REPORT_STATUS_COLOR[item.status]} /> },
    {
      key: "implementation",
      header: "Obra / cliente",
      render: (item) => (
        <span>
          {item.implementation.name}
          {item.implementation.companyName ? <span className={styles.description} style={{ textTransform: "none" }}>{item.implementation.companyName}</span> : null}
        </span>
      ),
    },
    { key: "createdBy", header: "Criado por", hideOnMobile: true, render: (item) => item.createdBy.name },
    { key: "approvedBy", header: "Aprovado por", hideOnMobile: true, render: (item) => item.approvedBy?.name ?? "—" },
    { key: "summary", header: "Registro", render: (item) => `${item.workers} prof. · ${item.activities} ativ. · ${item.photos} fotos` },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Diário de Obra"
        description="Registro diário da execução: equipe, clima, atividades e fotos, com aprovação e relatório em PDF."
        action={
          <div className={styles.row}>
            {canEdit ? <Button text="Abrir diário" onClick={() => setNewOpen(true)} /> : null}
            <Button variant="outline" text="Gerar PDF" onClick={() => setExportOpen(true)} />
            {canManage ? <Button variant="outline" text="Condições climáticas" onClick={() => setWeatherOpen(true)} /> : null}
          </div>
        }
      />

      <div className={styles.stack}>
        <div className={styles.counters} role="group" aria-label="Filtrar por status">
          {COUNTER_ORDER.map((status) => (
            <button
              key={status}
              type="button"
              className={styles.counter}
              aria-pressed={filters.status === status}
              onClick={() => setFilter({ status: filters.status === status ? undefined : status })}
            >
              <span className={styles.muted}>{REPORT_STATUS_LABEL[status]}</span>
              <strong>{data?.counts[status] ?? "–"}</strong>
            </button>
          ))}
        </div>
        {canApprove && (data?.counts.IN_REVIEW ?? 0) > 0 && filters.status !== "IN_REVIEW" ? (
          <div className={styles.banner}>
            <p>
              Há <strong>{data?.counts.IN_REVIEW}</strong> diário(s) aguardando sua análise.{" "}
              <button type="button" className={styles.chip} onClick={() => setFilter({ status: "IN_REVIEW" })}>
                Ver diários em análise
              </button>
            </p>
          </div>
        ) : null}

        <div className={styles.grid2} style={{ alignItems: "end" }}>
          <Select
            id="filter-implementation"
            label="Obra"
            placeholder={null}
            options={[{ value: "", label: "Todas as obras" }, ...(implementationsQuery.data ?? []).map((item) => ({ value: item.id, label: item.name }))]}
            value={filters.implementationId ?? ""}
            onChange={(event) => setFilter({ implementationId: event.target.value || undefined })}
          />
          <Input id="filter-search" label="Buscar" placeholder="Obra, autor ou número" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
          <Input id="filter-from" label="De" type="date" value={filters.from ?? ""} onChange={(event) => setFilter({ from: event.target.value || undefined })} />
          <Input id="filter-to" label="Até" type="date" value={filters.to ?? ""} onChange={(event) => setFilter({ to: event.target.value || undefined })} />
        </div>
        <label className={styles.toggle}>
          <input type="checkbox" checked={filters.createdBy === "MINE"} onChange={(event) => setFilter({ createdBy: event.target.checked ? "MINE" : "ALL" })} />
          Somente diários abertos por mim
        </label>

        {listQuery.isError ? (
          <PageState type="error" action={{ label: "Tentar novamente", onClick: () => void listQuery.refetch() }} />
        ) : (
          <DataTable<DailyReportListItem>
            columns={columns}
            data={data?.items ?? []}
            getRowKey={(item) => item.id}
            isLoading={listQuery.isLoading}
            pagination={false}
            emptyMessage="Nenhum diário encontrado. Abra o diário do dia para começar o registro."
            onRowClick={(item) => router.push(`/daily-reports/${item.id}`)}
          />
        )}

        {data && data.totalPages > 1 ? (
          <div className={styles.row} style={{ justifyContent: "space-between" }}>
            <span className={styles.muted}>
              {data.total} diários · página {data.page} de {data.totalPages}
            </span>
            <div className={styles.row}>
              <Button variant="outline" text="Anterior" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} />
              <Button variant="outline" text="Próxima" disabled={page >= data.totalPages} onClick={() => setPage((value) => value + 1)} />
            </div>
          </div>
        ) : null}
      </div>

      <NewDailyReportDrawer open={newOpen} onClose={() => setNewOpen(false)} />
      <ExportPdfDrawer open={exportOpen} onClose={() => setExportOpen(false)} implementationId={filters.implementationId} key={filters.implementationId ?? "all"} />
      <WeatherConditionsDrawer open={weatherOpen} onClose={() => setWeatherOpen(false)} />
    </PageContainer>
  );
}
