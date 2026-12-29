"use client";

import { withProfessionalFunction } from "@/features/users/professional-function-label";
import Link from "next/link";

import DataTable from "@/components/ui/DataTable/DataTable";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import {
  ActivityDeadlineColor,
  ActivityDeadlineLabel,
} from "@/constants/enums/activities/activity-deadline-status.enum";
import {
  ImplementationStatusColor,
  ImplementationStatusLabel,
} from "@/constants/enums/implementations/implementation-status.enum";
import {
  ImplementationWorkStatusColor,
  ImplementationWorkStatusLabel,
} from "@/constants/enums/implementations/implementation-work-status.enum";
import ActivityExecutionActions from "@/features/activities/components/ActivityExecutionActions/ActivityExecutionActions";
import { formatPlannedPeriod, summarize } from "@/features/activities/activity-format";
import type { ActivitySummary } from "@/services/api/activities/activities.types";

import styles from "./ActivityCentralList.module.css";

interface ActivityCentralListProps {
  items: ActivitySummary[];
  isLoading: boolean;
  isFetching: boolean;
  page: number;
  total: number;
  totalPages: number;
  emptyMessage: string;
  /** Query string atual da Central, para o detalhe voltar com os mesmos filtros. */
  returnQuery: string;
  onPageChange: (page: number) => void;
  onOpen: (item: ActivitySummary) => void;
}

function withReturn(href: string, returnQuery: string) {
  return returnQuery ? `${href}?back=${encodeURIComponent(returnQuery)}` : href;
}

function DependencyCell({ item, returnQuery }: { item: ActivitySummary; returnQuery: string }) {
  const { dependencies } = item;
  if (dependencies.total === 0) return <span className={styles.muted}>Sem predecessoras</span>;
  if (dependencies.blocked) {
    return (
      <div className={styles.stack}>
        <StatusBadge label={`Bloqueada · ${dependencies.pending.length} pendente${dependencies.pending.length === 1 ? "" : "s"}`} color="red" />
        <span className={styles.muted}>
          Aguarda:{" "}
          {dependencies.pending.map((predecessor, index) => (
            <span key={predecessor.dependencyId}>
              {index > 0 ? ", " : ""}
              <Link
                href={withReturn(`/activities/${predecessor.id}`, returnQuery)}
                onClick={(event) => event.stopPropagation()}
              >
                {predecessor.name}
              </Link>
            </span>
          ))}
        </span>
      </div>
    );
  }
  return (
    <StatusBadge
      label={`${dependencies.satisfied.length} de ${dependencies.total} satisfeita${dependencies.total === 1 ? "" : "s"}`}
      color="green"
    />
  );
}

export default function ActivityCentralList({
  items,
  isLoading,
  isFetching,
  page,
  total,
  totalPages,
  emptyMessage,
  returnQuery,
  onPageChange,
  onOpen,
}: ActivityCentralListProps) {
  return (
    <div className={styles.wrapper} aria-busy={isFetching}>
      <DataTable<ActivitySummary>
        columns={[
          {
            key: "name",
            width: "22%",
            header: "Atividade",
            mobileRole: "title",
            render: (item) => (
              <div className={styles.stack}>
                <strong>{item.name}</strong>
                {item.description ? (
                  <span className={styles.muted} title={item.description}>
                    {summarize(item.description)}
                  </span>
                ) : null}
                <span className={styles.muted}>
                  Etapa: {item.stage?.name ?? (item.implementation ? "atividade direta" : "—")}
                </span>
              </div>
            ),
          },
          {
            key: "implementation",
            width: "19%",
            header: "Implantação",
            render: (item) => (
              <div className={styles.stack}>
                {item.implementation ? (
                  <Link
                    href={`/implementations/${item.implementation.id}`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {item.implementation.name}
                  </Link>
                ) : (
                  <span>Independente</span>
                )}
                {item.implementation && item.implementation.status !== "IN_PROGRESS" ? (
                  <StatusBadge
                    label={ImplementationStatusLabel(item.implementation.status)}
                    color={ImplementationStatusColor(item.implementation.status)}
                  />
                ) : null}
                <span className={styles.muted}>
                  {[item.company?.name, item.unit?.name].filter(Boolean).join(" · ") || "Sem cliente/unidade"}
                </span>
              </div>
            ),
          },
          {
            key: "people",
            width: "15%",
            header: "Responsáveis",
            hideOnMobile: true,
            render: (item) => (
              <div className={styles.stack}>
                <span>
                  {item.executors.length
                    ? item.executors.map((person) => withProfessionalFunction(person.userName, person.professionalFunction)).join(", ")
                    : "Sem executor"}
                </span>
                <span className={styles.muted}>
                  Supervisor: {item.supervisor ? withProfessionalFunction(item.supervisor.userName, item.supervisor.professionalFunction) : "não atribuído"}
                </span>
              </div>
            ),
          },
          {
            key: "period",
            width: "11%",
            header: "Planejamento",
            render: (item) =>
              formatPlannedPeriod(item.plannedStartAt, item.plannedEndAt, item.plannedDurationDays),
          },
          {
            key: "status",
            width: "13%",
            header: "Status",
            mobileRole: "status",
            render: (item) => (
              <div className={styles.stack}>
                <StatusBadge
                  label={ImplementationWorkStatusLabel(item.status)}
                  color={ImplementationWorkStatusColor(item.status)}
                />
                {item.deadline.status !== "COMPLETED" ? (
                  <StatusBadge
                    label={ActivityDeadlineLabel(item.deadline.status, item.deadline.daysOverdue)}
                    color={ActivityDeadlineColor(item.deadline.status)}
                  />
                ) : null}
              </div>
            ),
          },
          {
            key: "dependencies",
            width: "12%",
            header: "Dependências",
            render: (item) => <DependencyCell item={item} returnQuery={returnQuery} />,
          },
        ]}
        data={items}
        getRowKey={(item) => item.id}
        isLoading={isLoading}
        pagination={false}
        emptyMessage={emptyMessage}
        onRowClick={onOpen}
        actions={(item) => <ActivityExecutionActions activity={item} compact />}
      />

      {totalPages > 1 ? (
        <div className={styles.pager}>
          <span>
            Página {page} de {totalPages} · {total} {total === 1 ? "atividade" : "atividades"}
          </span>
          <div className={styles.pagerActions}>
            <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
              Anterior
            </button>
            <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages}>
              Próxima
            </button>
          </div>
        </div>
      ) : total > 0 ? (
        <div className={styles.pager}>
          <span>
            {total} {total === 1 ? "atividade" : "atividades"}
          </span>
        </div>
      ) : null}
    </div>
  );
}
