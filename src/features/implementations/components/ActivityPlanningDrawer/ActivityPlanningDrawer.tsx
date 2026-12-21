"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash } from "@phosphor-icons/react";

import Drawer from "@/components/layout/Drawer/Drawer";
import Button from "@/components/ui/Button/Button";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import FormSection from "@/components/ui/FormSection/FormSection";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Textarea from "@/components/ui/Textarea/Textarea";
import { useToast } from "@/contexts/ToastContext";
import { activitiesApi } from "@/services/api/activities/activities.api";
import { ApiError } from "@/services/api/api-client";
import { getApiErrorMessage } from "@/services/api/error-messages";
import type { ImplementationActivity } from "@/services/api/implementations/implementations.types";
import { inclusiveDays } from "../../utils/activity-schedule";
import styles from "./ActivityPlanningDrawer.module.css";

function apiMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? getApiErrorMessage(error.code, error.message) : fallback;
}

interface ActivityPlanningDrawerProps {
  implementationId: string;
  /** Atividade em planejamento (resolvida a partir dos dados atuais). */
  activity: ImplementationActivity | null;
  /** Todas as atividades da implantação, para escolher predecessoras. */
  activities: ImplementationActivity[];
  onClose: () => void;
}

/**
 * Planejamento de uma atividade em drawer. Mesmo fluxo de antes (datas,
 * observações, justificativa e predecessoras), com as mesmas chamadas de API;
 * o backend valida datas, ciclos de dependência e o estado da implantação.
 */
export default function ActivityPlanningDrawer({ implementationId, activity, activities, onClose }: ActivityPlanningDrawerProps) {
  return (
    <Drawer
      open={activity !== null}
      onClose={onClose}
      title={activity ? `Planejar: ${activity.name}` : "Planejar atividade"}
      description="Datas em dias corridos, incluindo início e término. Alterações ficam no histórico da implantação."
    >
      {activity ? (
        // `key`: reabrir para outra atividade recomeça o formulário com os valores dela.
        <PlanningForm key={activity.id} implementationId={implementationId} activity={activity} activities={activities} onClose={onClose} />
      ) : null}
    </Drawer>
  );
}

function PlanningForm({
  implementationId,
  activity,
  activities,
  onClose,
}: {
  implementationId: string;
  activity: ImplementationActivity;
  activities: ImplementationActivity[];
  onClose: () => void;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [start, setStart] = useState(activity.plannedStartAt?.slice(0, 10) ?? "");
  const [end, setEnd] = useState(activity.plannedEndAt?.slice(0, 10) ?? "");
  const [notes, setNotes] = useState(activity.planningNotes ?? "");
  const [reason, setReason] = useState("");
  const [predecessorId, setPredecessorId] = useState("");
  const [busy, setBusy] = useState(false);

  const original = {
    start: activity.plannedStartAt?.slice(0, 10) ?? "",
    end: activity.plannedEndAt?.slice(0, 10) ?? "",
    notes: activity.planningNotes ?? "",
  };
  const datesChanged = start !== original.start || end !== original.end;
  const dirty = datesChanged || notes.trim() !== original.notes.trim();
  const incompleteRange = Boolean(start) !== Boolean(end);
  const predecessorOptions = activities
    .filter((item) => item.id !== activity.id && !activity.predecessors.some((predecessor) => predecessor.id === item.id))
    .map((item) => ({ value: item.id, label: item.name }));

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["implementation", implementationId] });
    await queryClient.invalidateQueries({ queryKey: ["implementation-events", implementationId] });
    await queryClient.invalidateQueries({ queryKey: ["activities"] });
  }

  async function savePlanning() {
    try {
      setBusy(true);
      await activitiesApi.updatePlanning(activity.id, {
        plannedStartAt: start || null,
        plannedEndAt: end || null,
        plannedDurationDays: start && end ? Number(inclusiveDays(start, end)) : null,
        planningNotes: notes.trim() || null,
        reason: reason.trim() || null,
      });
      toast.success("Planejamento da atividade atualizado.");
      await refresh();
      onClose();
    } catch (error) {
      toast.error(apiMessage(error, "Não foi possível atualizar o planejamento."));
    } finally {
      setBusy(false);
    }
  }

  async function addDependency() {
    if (!predecessorId) return;
    try {
      setBusy(true);
      await activitiesApi.addDependency(activity.id, predecessorId);
      setPredecessorId("");
      toast.success("Dependência adicionada.");
      await refresh();
    } catch (error) {
      toast.error(apiMessage(error, "Não foi possível adicionar a dependência."));
    } finally {
      setBusy(false);
    }
  }

  async function removeDependency(dependencyId: string) {
    try {
      setBusy(true);
      await activitiesApi.removeDependency(activity.id, dependencyId);
      toast.success("Dependência removida.");
      await refresh();
    } catch (error) {
      toast.error(apiMessage(error, "Não foi possível remover a dependência."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.form}>
      <FormSection title="Datas planejadas" isContentGrid={false}>
        <div className={styles.dates}>
          <DatePicker
            label="Início previsto"
            value={start}
            disabled={busy}
            max={end || undefined}
            onChange={(value) => {
              setStart(value);
              if (end && value && value > end) setEnd("");
            }}
          />
          <DatePicker
            label="Término previsto"
            value={end}
            disabled={busy}
            min={start || undefined}
            onChange={setEnd}
          />
          <Input label="Duração (dias corridos)" value={inclusiveDays(start, end)} readOnly placeholder="—" />
        </div>
        {incompleteRange ? (
          <p className={styles.warning} role="status">
            Informe início e término juntos, ou deixe os dois vazios.
          </p>
        ) : null}
        <Textarea
          label="Observações de planejamento"
          value={notes}
          disabled={busy}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={5000}
        />
        {datesChanged && (original.start || original.end) ? (
          <>
            <Textarea
              label="Justificativa da alteração de datas"
              value={reason}
              disabled={busy}
              onChange={(event) => setReason(event.target.value)}
              maxLength={2000}
            />
            <p className={styles.hint}>Registrada no histórico junto com as datas anteriores e as novas.</p>
          </>
        ) : null}
        <div className={styles.saveRow}>
          <Button
            text="Salvar planejamento"
            loading={busy}
            disabled={busy || incompleteRange || !dirty}
            onClick={() => void savePlanning()}
          />
        </div>
      </FormSection>

      <FormSection title="Predecessoras" isContentGrid={false}>
        <p className={styles.hint}>A atividade só pode ser iniciada quando todas as predecessoras estiverem concluídas.</p>
        {activity.predecessors.length ? (
          <ul className={styles.dependencies}>
            {activity.predecessors.map((item) => (
              <li key={item.dependencyId} className={styles.dependency}>
                <span>
                  <strong>{item.name}</strong>
                  <small className={item.status === "COMPLETED" ? styles.done : styles.blocking}>
                    {item.status === "COMPLETED" ? "Concluída" : "Bloqueia o início"}
                  </small>
                </span>
                <Button
                  variant="outline"
                  text={
                    <>
                      <Trash size={16} aria-hidden="true" /> Remover
                    </>
                  }
                  disabled={busy}
                  onClick={() => void removeDependency(item.dependencyId)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.hint}>Nenhuma predecessora.</p>
        )}
        {predecessorOptions.length ? (
          <div className={styles.addDependency}>
            <Select
              label="Adicionar predecessora"
              placeholder="Selecione uma atividade"
              value={predecessorId}
              options={predecessorOptions}
              disabled={busy}
              onChange={(event) => setPredecessorId(event.target.value)}
            />
            <Button variant="outline" text="Adicionar" disabled={busy || !predecessorId} onClick={() => void addDependency()} />
          </div>
        ) : null}
      </FormSection>
    </div>
  );
}
