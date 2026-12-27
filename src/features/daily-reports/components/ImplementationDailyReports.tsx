"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Notebook } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import DataTable from "@/components/ui/DataTable/DataTable";
import PageState from "@/components/ui/PageState/PageState";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import type { ActivityExecution, DailyReportListItem } from "@/services/api/daily-reports/daily-reports.types";
import { REPORT_STATUS_COLOR, formatDate, formatPercent, formatQuantity } from "../daily-report-rules";
import ExportPdfDrawer from "./ExportPdfDrawer";
import { useDailyReportCatalogs } from "./LinkFields";
import NewDailyReportDrawer from "./NewDailyReportDrawer";
import styles from "./DailyReport.module.css";

/** Aba "Diário de Obra" no detalhe da implantação. */
export default function ImplementationDailyReports({ implementationId, canOpen }: { implementationId: string; canOpen: boolean }) {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canEdit = hasPermission(PERMISSIONS.DAILY_REPORTS_EDIT);
  const [newOpen, setNewOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const query = useQuery({
    queryKey: ["daily-reports", { implementationId, page: 1, pageSize: 50 }],
    queryFn: async () => (await dailyReportsApi.list({ implementationId, page: 1, pageSize: 50 })).data,
  });
  const { implementations } = useDailyReportCatalogs(true);
  const companyId = implementations.data?.find((item) => item.id === implementationId)?.companyId ?? null;
  const links = { companyId, implementationId };
  const items = query.data?.items ?? [];

  return (
    <Card
      title="Diário de Obra"
      icon={<Notebook size={20} />}
      description="Registros diários da execução desta implantação."
      display="default"
      actions={
        <div className={styles.row}>
          {canEdit && canOpen ? <Button text="Novo diário" onClick={() => setNewOpen(true)} /> : null}
          {items.length ? <Button variant="outline" text="Gerar PDF" onClick={() => setExportOpen(true)} /> : null}
        </div>
      }
    >
      {query.isError ? (
        <PageState type="error" action={{ label: "Tentar novamente", onClick: () => void query.refetch() }} />
      ) : (
        <DataTable<DailyReportListItem>
          columns={[
            { key: "number", header: "Nº", mobileRole: "title", render: (item) => `Nº ${item.number}` },
            { key: "reportDate", header: "Data", render: (item) => `${formatDate(item.reportDate)} (${item.weekday})` },
            { key: "status", header: "Status", mobileRole: "status", render: (item) => <StatusBadge label={item.statusLabel} color={REPORT_STATUS_COLOR[item.status]} /> },
            { key: "createdBy", header: "Criado por", hideOnMobile: true, render: (item) => item.createdBy.name },
            { key: "summary", header: "Registro", render: (item) => `${item.workers} prof. · ${item.activities} ativ. · ${item.photos} fotos` },
          ]}
          data={items}
          getRowKey={(item) => item.id}
          isLoading={query.isLoading}
          pagination={false}
          emptyMessage={canOpen ? "Nenhum diário registrado ainda." : "Nenhum diário registrado. A implantação precisa estar em andamento (após o recebimento) para vincular diários."}
          onRowClick={(item) => router.push(`/daily-reports/${item.id}`)}
        />
      )}
      {query.data && query.data.total > items.length ? (
        <Link href={`/daily-reports?implementationId=${implementationId}`} className={styles.muted}>
          Ver todos os {query.data.total} diários
        </Link>
      ) : null}
      <NewDailyReportDrawer key={`new-${companyId}`} open={newOpen} onClose={() => setNewOpen(false)} initialLinks={links} />
      <ExportPdfDrawer key={`export-${companyId}`} open={exportOpen} onClose={() => setExportOpen(false)} initialLinks={links} />
    </Card>
  );
}

/** Execuções registradas em diários para uma atividade planejada (Central de Atividades). */
export function ActivityDailyExecutions({ activityId }: { activityId: string }) {
  const query = useQuery({
    queryKey: ["daily-report-executions", activityId],
    queryFn: async () => (await dailyReportsApi.activityExecutions(activityId)).data,
  });
  const items: ActivityExecution[] = query.data ?? [];
  if (query.isLoading || query.isError || !items.length) {
    return query.isLoading ? null : <p className={styles.muted}>{query.isError ? "Não foi possível carregar os registros." : "Nenhuma execução registrada em diários de obra."}</p>;
  }
  const total = items.reduce((sum, item) => sum + (item.executedQuantity ?? 0), 0);
  return (
    <div className={styles.stack}>
      <span className={styles.muted}>
        {items.length} registro(s) · realizado acumulado {formatQuantity(total)}
        {items[0]?.unit ? ` ${items[0].unit}` : ""}
      </span>
      <DataTable<ActivityExecution>
        columns={[
          {
            key: "dailyReport",
            header: "Diário",
            mobileRole: "title",
            render: (item) => <Link href={`/daily-reports/${item.dailyReport.id}`}>Nº {item.dailyReport.number} · {formatDate(item.dailyReport.reportDate)}</Link>,
          },
          { key: "status", header: "Status do diário", mobileRole: "status", render: (item) => <StatusBadge label={item.dailyReport.statusLabel} color={REPORT_STATUS_COLOR[item.dailyReport.status]} /> },
          { key: "name", header: "Registro" },
          {
            key: "quantities",
            header: "Orçada / Realizada",
            align: "center",
            render: (item) => (item.plannedQuantity === null && item.executedQuantity === null ? "—" : `${formatQuantity(item.plannedQuantity)} / ${formatQuantity(item.executedQuantity)}${item.unit ? ` ${item.unit}` : ""}`),
          },
          { key: "progressPercent", header: "Evolução", align: "center", render: (item) => formatPercent(item.progressPercent) },
        ]}
        data={items}
        getRowKey={(item) => item.id}
        pagination={false}
      />
    </div>
  );
}
