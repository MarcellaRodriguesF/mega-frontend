import { CalendarBlank, LockSimple, WarningCircle } from "@phosphor-icons/react";
import classNames from "classnames";

import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import {
  ImplementationWorkStatusColor,
  ImplementationWorkStatusLabel,
} from "@/constants/enums/implementations/implementation-work-status.enum";
import type { ImplementationStage } from "@/services/api/implementations/implementations.types";
import { isActivityLate, pendingPredecessors, progressOf, shortDate } from "../../utils/activity-schedule";
import styles from "./StageSummary.module.css";

export interface StageSummaryProps {
  stage: Pick<ImplementationStage, "name" | "status" | "plannedStartAt" | "plannedEndAt" | "activities">;
  /** Posição exibida (1, 2, 3...). */
  position: number;
  /** "Hoje" local; atraso só é sinalizado quando a implantação mede prazo. */
  today: string;
  showDeadlines: boolean;
  /** `compact`: lista da visão geral; `header`: cabeçalho da etapa expansível. */
  variant?: "compact" | "header";
}

/**
 * Resumo de uma etapa: progresso derivado das atividades (mesmo cálculo de
 * antes), situação, datas planejadas e alertas de atraso/bloqueio. Usado na
 * visão geral e no cabeçalho das etapas em "Etapas e atividades".
 */
export default function StageSummary({ stage, position, today, showDeadlines, variant = "compact" }: StageSummaryProps) {
  const total = stage.activities.length;
  const completed = stage.activities.filter((activity) => activity.status === "COMPLETED").length;
  const progress = progressOf(stage.activities);
  const late = showDeadlines ? stage.activities.filter((activity) => isActivityLate(activity, today)).length : 0;
  const blocked = stage.activities.filter((activity) => pendingPredecessors(activity).length > 0).length;
  const hasDates = stage.plannedStartAt || stage.plannedEndAt;

  return (
    <div className={classNames(styles.summary, styles[variant])}>
      <span className={classNames(styles.position, { [styles.positionDone]: total > 0 && completed === total })} aria-hidden="true">
        {position}
      </span>
      <div className={styles.main}>
        <div className={styles.titleRow}>
          <span className={styles.name}>{stage.name}</span>
          <StatusBadge label={ImplementationWorkStatusLabel(stage.status)} color={ImplementationWorkStatusColor(stage.status)} />
        </div>
        <div className={styles.meta}>
          <span>
            {completed} de {total} {total === 1 ? "atividade concluída" : "atividades concluídas"}
          </span>
          {hasDates ? (
            <span className={styles.dates}>
              <CalendarBlank size={14} aria-hidden="true" />
              {shortDate(stage.plannedStartAt)} – {shortDate(stage.plannedEndAt)}
            </span>
          ) : null}
          {late ? (
            <span className={styles.late}>
              <WarningCircle size={14} aria-hidden="true" />
              {late} {late === 1 ? "atrasada" : "atrasadas"}
            </span>
          ) : null}
          {blocked ? (
            <span className={styles.blocked}>
              <LockSimple size={14} aria-hidden="true" />
              {blocked} {blocked === 1 ? "bloqueada" : "bloqueadas"}
            </span>
          ) : null}
        </div>
      </div>
      <div className={styles.progress}>
        <span className={styles.percent}>{progress}%</span>
        <span
          className={styles.track}
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progresso da etapa ${stage.name}`}
        >
          <span className={styles.fill} style={{ width: `${progress}%` }} />
        </span>
      </div>
    </div>
  );
}
