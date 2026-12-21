"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowSquareOut, CaretDown, CaretRight, LinkSimple, LockSimple, Plus, WarningCircle } from "@phosphor-icons/react";
import classNames from "classnames";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import IconButton from "@/components/ui/IconButton/IconButton";
import PageState from "@/components/ui/PageState/PageState";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import {
  ImplementationWorkStatusColor,
  ImplementationWorkStatusLabel,
} from "@/constants/enums/implementations/implementation-work-status.enum";
import { ActivityRequirementTypeLabel } from "@/constants/enums/templates/activity-requirement-type.enum";
import type { ImplementationActivity, ImplementationStage } from "@/services/api/implementations/implementations.types";
import { isActivityLate, pendingPredecessors, shortDate } from "../../utils/activity-schedule";
import StageSummary from "../StageSummary/StageSummary";
import styles from "./ImplementationWorkspace.module.css";

export interface WorkspacePermissions {
  manageStages: boolean;
  createActivity: boolean;
  updateActivity: boolean;
  planActivities: boolean;
  linkActivity: boolean;
}

interface ImplementationWorkspaceProps {
  stages: ImplementationStage[];
  directActivities: ImplementationActivity[];
  today: string;
  /** Atraso só é medido com a implantação em andamento (regra do backend). */
  showDeadlines: boolean;
  can: WorkspacePermissions;
  onAddStage: () => void;
  onEditStage: (stage: ImplementationStage) => void;
  onDeleteStage: (stage: ImplementationStage) => void;
  onAddActivity: (stageId: string | null) => void;
  onEditActivity: (activity: ImplementationActivity) => void;
  onPlanActivity: (activity: ImplementationActivity) => void;
  onLinkActivity: () => void;
  onImportSchedule: () => void;
}

function people(activity: ImplementationActivity, role: "EXECUTOR" | "SUPERVISOR") {
  return activity.assignments.filter((item) => item.role === role).map((item) => item.userName);
}

function requirementSummary(activity: ImplementationActivity) {
  const required = activity.requirements.filter((item) => item.isRequired).length;
  if (!activity.requirements.length) return null;
  const types = [...new Set(activity.requirements.map((item) => ActivityRequirementTypeLabel(item.type)))];
  return `${activity.requirements.length} ${activity.requirements.length === 1 ? "requisito" : "requisitos"}${required ? ` (${required} obrigatório${required === 1 ? "" : "s"})` : ""}: ${types.join(", ")}`;
}

/**
 * Aba "Etapas e atividades": ações de gerenciamento num lugar fixo, etapas
 * expansíveis com o resumo compartilhado (StageSummary) e as atividades de
 * cada etapa em linhas com situação, prazo, responsáveis, dependências e
 * ações. As permissões chegam prontas (permissão do usuário + ciclo de vida
 * calculado pelo backend); nada aqui decide regra de negócio.
 */
export default function ImplementationWorkspace({
  stages,
  directActivities,
  today,
  showDeadlines,
  can,
  onAddStage,
  onEditStage,
  onDeleteStage,
  onAddActivity,
  onEditActivity,
  onPlanActivity,
  onLinkActivity,
  onImportSchedule,
}: ImplementationWorkspaceProps) {
  // Começa com a primeira etapa ainda não concluída aberta.
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const first = stages.find((stage) => stage.activities.some((activity) => activity.status !== "COMPLETED"));
    return new Set(first ? [first.id] : []);
  });
  // Etapa recém-criada (ou importada) já aparece aberta para receber atividades.
  const stageIds = stages.map((stage) => stage.id).join(",");
  const [knownStageIds, setKnownStageIds] = useState(stageIds);
  if (knownStageIds !== stageIds) {
    const known = new Set(knownStageIds.split(","));
    const added = stages.filter((stage) => !known.has(stage.id)).map((stage) => stage.id);
    setKnownStageIds(stageIds);
    if (added.length) setExpanded((current) => new Set([...current, ...added]));
  }
  const all = [...directActivities, ...stages.flatMap((stage) => stage.activities)];
  const late = showDeadlines ? all.filter((activity) => isActivityLate(activity, today)).length : 0;
  const blocked = all.filter((activity) => pendingPredecessors(activity).length > 0).length;
  const unassigned = all.filter((activity) => activity.status !== "COMPLETED" && !people(activity, "EXECUTOR").length).length;
  const allExpanded = stages.length > 0 && stages.every((stage) => expanded.has(stage.id));

  function toggle(stageId: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(stageId)) next.delete(stageId);
      else next.add(stageId);
      return next;
    });
  }

  function renderActivities(activities: ImplementationActivity[]) {
    return (
      <ul className={styles.activities}>
        {activities.map((activity) => {
          const executors = people(activity, "EXECUTOR");
          const supervisors = people(activity, "SUPERVISOR");
          const pending = pendingPredecessors(activity);
          const isLate = showDeadlines && isActivityLate(activity, today);
          const requirements = requirementSummary(activity);
          return (
            <li key={activity.id} className={classNames(styles.activity, { [styles.activityLate]: isLate })}>
              <div className={styles.cellName}>
                <Link href={`/activities/${activity.id}`} className={styles.activityName}>
                  {activity.name}
                </Link>
                {requirements ? <small className={styles.muted}>{requirements}</small> : null}
              </div>
              <div className={styles.cell} data-label="Situação">
                <span className={styles.badges}>
                  <StatusBadge label={ImplementationWorkStatusLabel(activity.status)} color={ImplementationWorkStatusColor(activity.status)} />
                  {isLate ? <StatusBadge label="Atrasada" color="red" /> : null}
                </span>
              </div>
              <div className={styles.cell} data-label="Prazo">
                {activity.plannedStartAt || activity.plannedEndAt ? (
                  <span className={isLate ? styles.lateText : undefined}>
                    {shortDate(activity.plannedStartAt)} – {shortDate(activity.plannedEndAt)}
                  </span>
                ) : (
                  <span className={styles.muted}>Sem datas</span>
                )}
              </div>
              <div className={styles.cell} data-label="Responsáveis">
                <span className={styles.people}>
                  <span>
                    <small>Executor</small> {executors.length ? executors.join(", ") : <em className={styles.missing}>Não atribuído</em>}
                  </span>
                  <span>
                    <small>Supervisor</small> {supervisors.length ? supervisors.join(", ") : <em className={styles.missing}>Não atribuído</em>}
                  </span>
                </span>
              </div>
              <div className={styles.cell} data-label="Dependências">
                {pending.length ? (
                  <span className={styles.blockedText} title={pending.map((item) => item.name).join(", ")}>
                    <LockSimple size={14} aria-hidden="true" /> Aguarda {pending.map((item) => item.name).join(", ")}
                  </span>
                ) : activity.predecessors.length ? (
                  <span className={styles.muted}>
                    {activity.predecessors.length} {activity.predecessors.length === 1 ? "predecessora concluída" : "predecessoras concluídas"}
                  </span>
                ) : (
                  <span className={styles.muted}>—</span>
                )}
              </div>
              <div className={styles.actions}>
                {can.planActivities ? <Button variant="outline" text="Planejar" onClick={() => onPlanActivity(activity)} /> : null}
                {can.updateActivity ? <IconButton action="edit" size="md" label={`Editar ${activity.name}`} onClick={() => onEditActivity(activity)} /> : null}
                <Link href={`/activities/${activity.id}`} className={styles.openLink} aria-label={`Abrir ${activity.name}`} title="Abrir atividade">
                  <ArrowSquareOut size={18} aria-hidden="true" />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <Card
      title="Etapas e atividades"
      description="Estrutura do processo, responsáveis, prazos e dependências."
      display="default"
      actions={
        <div className={styles.toolbar}>
          {can.planActivities ? (
            <IconButton action="import" size="md" label="Importar cronograma" className={styles.iconAction} onClick={onImportSchedule} />
          ) : null}
          {can.linkActivity ? (
            <Button
              variant="outline"
              text={
                <>
                  <LinkSimple size={16} aria-hidden="true" /> Vincular existente
                </>
              }
              onClick={onLinkActivity}
            />
          ) : null}
          {can.createActivity ? (
            <Button
              variant="outline"
              text={
                <>
                  <Plus size={16} aria-hidden="true" /> Atividade
                </>
              }
              onClick={() => onAddActivity(null)}
            />
          ) : null}
          {can.manageStages ? (
            <Button
              text={
                <>
                  <Plus size={16} aria-hidden="true" /> Etapa
                </>
              }
              onClick={onAddStage}
            />
          ) : null}
        </div>
      }
    >
      <div className={styles.summaryBar}>
        <div className={styles.counters}>
          <span>
            <strong>{stages.length}</strong> {stages.length === 1 ? "etapa" : "etapas"}
          </span>
          <span>
            <strong>{all.length}</strong> {all.length === 1 ? "atividade" : "atividades"}
          </span>
          {late ? (
            <span className={styles.lateText}>
              <WarningCircle size={14} aria-hidden="true" /> <strong>{late}</strong> {late === 1 ? "atrasada" : "atrasadas"}
            </span>
          ) : null}
          {blocked ? (
            <span className={styles.blockedText}>
              <LockSimple size={14} aria-hidden="true" /> <strong>{blocked}</strong> {blocked === 1 ? "bloqueada" : "bloqueadas"}
            </span>
          ) : null}
          {unassigned ? (
            <span>
              <strong>{unassigned}</strong> sem executor
            </span>
          ) : null}
        </div>
        {stages.length > 1 ? (
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => setExpanded(allExpanded ? new Set() : new Set(stages.map((stage) => stage.id)))}
          >
            {allExpanded ? "Recolher todas" : "Expandir todas"}
          </button>
        ) : null}
      </div>

      {stages.length ? (
        <ol className={styles.stages} aria-label="Etapas da implantação">
          {stages.map((stage, index) => {
            const isOpen = expanded.has(stage.id);
            const panelId = `stage-panel-${stage.id}`;
            return (
              <li key={stage.id} className={classNames(styles.stage, { [styles.stageOpen]: isOpen })}>
                <div className={styles.stageHeader}>
                  <button
                    type="button"
                    className={styles.stageToggle}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggle(stage.id)}
                  >
                    <span className={styles.caret} aria-hidden="true">
                      {isOpen ? <CaretDown size={16} /> : <CaretRight size={16} />}
                    </span>
                    <StageSummary stage={stage} position={index + 1} today={today} showDeadlines={showDeadlines} variant="header" />
                  </button>
                  {can.manageStages ? (
                    <div className={styles.stageActions}>
                      <IconButton action="edit" size="md" label={`Editar etapa ${stage.name}`} onClick={() => onEditStage(stage)} />
                      <IconButton action="delete" size="md" label={`Excluir etapa ${stage.name}`} onClick={() => onDeleteStage(stage)} />
                    </div>
                  ) : null}
                </div>
                {isOpen ? (
                  <div id={panelId} className={styles.stageBody}>
                    {stage.description ? <p className={styles.stageDescription}>{stage.description}</p> : null}
                    {stage.activities.length ? (
                      renderActivities(stage.activities)
                    ) : (
                      <p className={styles.empty}>Nenhuma atividade nesta etapa.</p>
                    )}
                    {can.createActivity ? (
                      <button type="button" className={styles.addRow} onClick={() => onAddActivity(stage.id)}>
                        <Plus size={16} aria-hidden="true" /> Adicionar atividade em {stage.name}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <PageState
          type="empty"
          title="Nenhuma etapa cadastrada"
          description="Organize as atividades em etapas, importe um cronograma ou crie atividades diretas."
        />
      )}

      <section className={styles.direct} aria-labelledby="direct-activities-title">
        <header className={styles.directHeader}>
          <div>
            <h3 id="direct-activities-title">Atividades sem etapa</h3>
            <p className={styles.muted}>Vinculadas à implantação, fora de uma etapa.</p>
          </div>
        </header>
        {directActivities.length ? (
          renderActivities(directActivities)
        ) : (
          <p className={styles.empty}>Nenhuma atividade sem etapa.</p>
        )}
      </section>
    </Card>
  );
}
