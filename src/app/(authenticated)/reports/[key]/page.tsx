"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "@phosphor-icons/react";

import Drawer from "@/components/layout/Drawer/Drawer";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import DataTable from "@/components/ui/DataTable/DataTable";
import type { DataTableColumn } from "@/components/ui/DataTable/DataTable.types";
import MetricCards from "@/components/ui/MetricCards/MetricCards";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import ReportChart from "@/components/ui/ReportChart/ReportChart";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import AnalyticsFilterPanel, { EMPTY_ANALYTICS_FILTERS, type AnalyticsFilterState } from "@/features/analytics/AnalyticsFilterPanel";
import { formatReportValue } from "@/features/analytics/format";
import { reportsApi } from "@/services/api/reports/reports.api";
import type { CellValue, ReportColumn, ReportQuery } from "@/services/api/reports/reports.types";
import styles from "../reports.module.css";

const PAGE_SIZE = 25;
type Row = Record<string, CellValue> & { __index: number };

function day(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

export default function ReportPage() {
  const { key } = useParams<{ key: string }>();
  const router = useRouter();
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.REPORTS);
  const [filters, setFilters] = useState<AnalyticsFilterState>(EMPTY_ANALYTICS_FILTERS);
  const [page, setPage] = useState(1);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [draftHidden, setDraftHidden] = useState<string[]>([]);
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null);

  const catalog = useQuery({
    queryKey: ["reports-catalog"],
    queryFn: async () => (await reportsApi.catalog()).data,
    enabled: canAccess,
  });
  const optionsQuery = useQuery({
    queryKey: ["reports-filter-options"],
    queryFn: async () => (await reportsApi.filterOptions()).data,
    enabled: canAccess,
    staleTime: 5 * 60_000,
  });
  const summary = catalog.data?.find((item) => item.key === key);

  // Colunas: o backend devolve todas; o personalizado envia só as escolhidas.
  const optionalColumns = useQuery({
    queryKey: ["report-columns", key],
    queryFn: async () => (await reportsApi.run(key, { pageSize: 1 })).data.columns.filter((column) => column.optional),
    enabled: canAccess && Boolean(summary?.customizable),
    staleTime: Infinity,
  });
  const chosenColumns = summary?.customizable && hiddenColumns.length
    ? (optionalColumns.data ?? []).filter((column) => !hiddenColumns.includes(column.key)).map((column) => column.key).join(",") || "__none__"
    : undefined;

  const reportQuery: ReportQuery = { ...filters, columns: chosenColumns, page, pageSize: PAGE_SIZE };
  const query = useQuery({
    queryKey: ["report", key, reportQuery],
    queryFn: async () => (await reportsApi.run(key, reportQuery)).data,
    enabled: canAccess && Boolean(summary),
    placeholderData: (previous) => (previous?.report.key === key ? previous : undefined),
  });

  async function exportReport(format: "pdf" | "xlsx") {
    setExporting(format);
    try {
      const exportQuery = { ...filters, columns: chosenColumns };
      if (format === "pdf") await reportsApi.downloadPdf(key, exportQuery);
      else await reportsApi.downloadXlsx(key, exportQuery);
    } catch {
      toast.error("Não foi possível gerar o arquivo. Tente novamente.");
    } finally {
      setExporting(null);
    }
  }

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para Relatórios" description="Peça acesso ao módulo de Relatórios ao administrador." />
      </PageContainer>
    );
  }
  if (catalog.isLoading) {
    return (
      <PageContainer>
        <PageState type="loading" title="Carregando relatório" />
      </PageContainer>
    );
  }
  if (!summary) {
    return (
      <PageContainer>
        <PageState
          type="not-found"
          title="Relatório não disponível"
          description="O relatório não existe ou o seu perfil não tem acesso ao módulo de origem."
          action={{ label: "Voltar aos relatórios", onClick: () => router.push("/reports") }}
        />
      </PageContainer>
    );
  }

  const data = query.data;
  const defaultPeriodText =
    summary.periodMode === "default" && !filters.from && !filters.to && data?.period
      ? `Sem período escolhido: considerando os últimos ${summary.defaultDays} dias (${day(data.period.from)} a ${day(data.period.to)}).`
      : summary.periodMode === "none"
        ? "Retrato atual: este relatório não usa período."
        : null;

  const columns: DataTableColumn<Row>[] = (data?.columns ?? []).map((column: ReportColumn, index) => {
    const numeric = ["number", "percent", "hours", "days"].includes(column.format ?? "text");
    return {
      key: column.key,
      header: column.label,
      align: numeric ? "right" : "left",
      mobileRole: index === 0 ? "title" : "default",
      render: (row: Row) => {
        const text = formatReportValue(row[column.key] ?? null, column.format);
        const href = column.linkKey ? row[column.linkKey] : null;
        return typeof href === "string" && href ? (
          <Link href={href} className={styles.cellLink} onClick={(event) => event.stopPropagation()}>
            {text}
          </Link>
        ) : (
          <span className={numeric ? styles.numeric : undefined}>{text}</span>
        );
      },
    };
  });
  const rows: Row[] = (data?.rows ?? []).map((row, index) => ({ ...row, __index: index }));

  return (
    <PageContainer>
      <Link href="/reports" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" /> Relatórios
      </Link>
      <PageHeader title={summary.title} description={`${summary.categoryLabel} · ${summary.description}`} />

      <AnalyticsFilterPanel
        value={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        available={summary.filters}
        options={optionsQuery.data}
        statusOptions={summary.statusOptions}
        periodLabel={summary.periodField ?? "data"}
        title="Filtrar relatório"
      >
        {summary.customizable ? (
          <Button
            variant="outline"
            text={hiddenColumns.length ? `Colunas (${(optionalColumns.data?.length ?? 0) - hiddenColumns.length})` : "Colunas"}
            onClick={() => {
              setDraftHidden(hiddenColumns);
              setColumnsOpen(true);
            }}
          />
        ) : null}
        <Button variant="outline" text={exporting === "xlsx" ? "Gerando Excel…" : "Exportar Excel"} disabled={exporting !== null || !data} onClick={() => void exportReport("xlsx")} />
        <Button text={exporting === "pdf" ? "Gerando PDF…" : "Exportar PDF"} disabled={exporting !== null || !data} onClick={() => void exportReport("pdf")} />
      </AnalyticsFilterPanel>

      {query.isLoading ? (
        <PageState type="loading" title="Gerando relatório" />
      ) : query.isError || !data ? (
        <PageState type="error" title="Não foi possível gerar o relatório" action={{ label: "Tentar novamente", onClick: () => void query.refetch() }} />
      ) : (
        <div className={styles.stack} aria-busy={query.isFetching}>
          {defaultPeriodText ? <p className={styles.muted}>{defaultPeriodText}</p> : null}

          {data.kpis.length ? (
            <MetricCards
              label="Indicadores do relatório"
              columns={Math.min(Math.max(data.kpis.length, 3), 5) as 3 | 4 | 5}
              items={data.kpis.map((kpi) => ({
                label: kpi.label,
                value: formatReportValue(kpi.value, kpi.format),
                hint: kpi.hint,
              }))}
            />
          ) : null}

          {data.chart ? (
            <Card display="default">
              <ReportChart chart={data.chart} />
            </Card>
          ) : null}

          <Card title="Dados" description={`${data.total} ${data.total === 1 ? "registro" : "registros"}. Os mesmos dados vão para o PDF e o Excel.`} display="default">
            <DataTable<Row>
              columns={columns}
              data={rows}
              getRowKey={(row) => `${data.page}-${row.__index}`}
              pagination={false}
              emptyMessage="Nenhum registro para os filtros aplicados."
              onRowClick={(row) => {
                const link = data.columns.find((column) => column.linkKey)?.linkKey;
                const href = link ? row[link] : null;
                if (typeof href === "string" && href) router.push(href);
              }}
            />
            {data.totalPages > 1 ? (
              <div className={styles.pager}>
                <span>
                  Página {data.page} de {data.totalPages} · {data.total} registros
                </span>
                <div className={styles.row}>
                  <Button variant="outline" text="Anterior" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} />
                  <Button variant="outline" text="Próxima" disabled={page >= data.totalPages} onClick={() => setPage((value) => value + 1)} />
                </div>
              </div>
            ) : null}
          </Card>

          {data.notes.length ? (
            <ul className={styles.notes}>
              {data.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}
        </div>
      )}

      {summary.customizable ? (
        <Drawer
          open={columnsOpen}
          onClose={() => setColumnsOpen(false)}
          title="Colunas do relatório"
          description="Escolha os dados exibidos na tela e exportados em PDF e Excel. A identificação sempre aparece."
          footer={
            <>
              <Button variant="outline" text="Mostrar todas" onClick={() => setDraftHidden([])} />
              <Button
                text="Aplicar"
                onClick={() => {
                  setHiddenColumns(draftHidden);
                  setPage(1);
                  setColumnsOpen(false);
                }}
              />
            </>
          }
        >
          <div className={styles.columnsList}>
            {(optionalColumns.data ?? []).map((column) => (
              <CheckBoxInput
                key={column.key}
                id={`column-${column.key}`}
                label={column.label}
                checked={!draftHidden.includes(column.key)}
                onChange={(event) =>
                  setDraftHidden((current) => (event.target.checked ? current.filter((item) => item !== column.key) : [...current, column.key]))
                }
              />
            ))}
          </div>
        </Drawer>
      ) : null}
    </PageContainer>
  );
}
