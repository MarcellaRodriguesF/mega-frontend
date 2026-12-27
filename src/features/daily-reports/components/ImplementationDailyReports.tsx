"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Notebook } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import PageState from "@/components/ui/PageState/PageState";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import type { ActivityExecution } from "@/services/api/daily-reports/daily-reports.types";
import { REPORT_STATUS_COLOR, formatDate, formatPercent, formatQuantity } from "../daily-report-rules";
import ExportPdfDrawer from "./ExportPdfDrawer";
import NewDailyReportDrawer from "./NewDailyReportDrawer";
import styles from "./DailyReport.module.css";

/** Aba "Diário de Obra" no detalhe da implantação (obra). */
export default function ImplementationDailyReports({ implementationId, canOpen }: { implementationId: string; canOpen: boolean }) {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission(PERMISSIONS.DAILY_REPORTS_EDIT);
  const [newOpen, setNewOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const query = useQuery({
    queryKey: ["daily-reports", { implementationId, page: 1, pageSize: 50 }],
    queryFn: async () => (await dailyReportsApi.list({ implementationId, page: 1, pageSize: 50 })).data,
  });
  const items = query.data?.items ?? [];

  return (
    <Card
      title="Diário de Obra"
      icon={<Notebook size={20} />}
      description="Registros diários da execução desta obra."
      display="default"
      actions={
        <div className={styles.row}>
          {canEdit && canOpen ? <Button text="Abrir diário" onClick={() => setNewOpen(true)} /> : null}
          {items.length ? <Button variant="outline" text="Gerar PDF" onClick={() => setExportOpen(true)} /> : null}
        </div>
      }
    >
      {query.isLoading ? <PageState type="loading" title="Carregando diários" /> : null}
      {query.isError ? <PageState type="error" action={{ label: "Tentar novamente", onClick: () => void query.refetch() }} /> : null}
      {!query.isLoading && !items.length ? (
        <p className={styles.muted}>{canOpen ? "Nenhum diário registrado ainda." : "Nenhum diário registrado. A obra precisa estar em andamento (após o recebimento) para abrir diários."}</p>
      ) : null}
      <div className={styles.listCards}>
        {items.map((item) => (
          <Link key={item.id} href={`/daily-reports/${item.id}`} className={styles.listCard}>
            <div className={styles.row} style={{ justifyContent: "space-between" }}>
              <strong>
                Nº {item.number} · {formatDate(item.reportDate)} <span className={styles.muted}>({item.weekday})</span>
              </strong>
              <StatusBadge label={item.statusLabel} color={REPORT_STATUS_COLOR[item.status]} />
            </div>
            <span className={styles.muted}>
              {item.createdBy.name} · {item.workers} prof. · {item.activities} ativ. · {item.photos} fotos
              {item.approvedBy ? ` · aprovado por ${item.approvedBy.name}` : ""}
            </span>
          </Link>
        ))}
      </div>
      {query.data && query.data.total > items.length ? (
        <Link href={`/daily-reports?implementationId=${implementationId}`} className={styles.muted}>
          Ver todos os {query.data.total} diários
        </Link>
      ) : null}
      <NewDailyReportDrawer open={newOpen} onClose={() => setNewOpen(false)} implementationId={implementationId} />
      <ExportPdfDrawer open={exportOpen} onClose={() => setExportOpen(false)} implementationId={implementationId} />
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
      <div className={styles.listCards}>
        {items.map((item) => (
          <Link key={item.id} href={`/daily-reports/${item.dailyReport.id}`} className={styles.listCard}>
            <div className={styles.row} style={{ justifyContent: "space-between" }}>
              <strong>
                Diário nº {item.dailyReport.number} · {formatDate(item.dailyReport.reportDate)}
              </strong>
              <StatusBadge label={item.dailyReport.statusLabel} color={REPORT_STATUS_COLOR[item.dailyReport.status]} />
            </div>
            <span className={styles.muted}>
              {item.name}
              {item.plannedQuantity !== null || item.executedQuantity !== null ? ` · ${formatQuantity(item.plannedQuantity)} / ${formatQuantity(item.executedQuantity)}${item.unit ? ` ${item.unit}` : ""}` : ""} · evolução {formatPercent(item.progressPercent)}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
