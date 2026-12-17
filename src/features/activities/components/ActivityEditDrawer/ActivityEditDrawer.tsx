"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import Drawer from "@/components/layout/Drawer/Drawer";
import Button from "@/components/ui/Button/Button";
import FormSection from "@/components/ui/FormSection/FormSection";
import Input from "@/components/ui/Input/Input";
import Textarea from "@/components/ui/Textarea/Textarea";
import { useToast } from "@/contexts/ToastContext";
import { activitiesApi } from "@/services/api/activities/activities.api";
import type { ActivityDetail } from "@/services/api/activities/activities.types";
import { ApiError } from "@/services/api/api-client";
import { getApiErrorMessage } from "@/services/api/error-messages";

import styles from "./ActivityEditDrawer.module.css";

export type ActivityEditMode = "details" | "planning";

interface ActivityEditDrawerProps {
  activity: ActivityDetail;
  mode: ActivityEditMode | null;
  onClose: () => void;
}

const day = (value: string | null | undefined) => (value ? value.slice(0, 10) : "");

function inclusiveDays(start: string, end: string) {
  const diff = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Math.floor(diff / 86_400_000) + 1;
}

function messageFrom(error: unknown, fallback: string) {
  return error instanceof ApiError ? getApiErrorMessage(error.code, error.message) : fallback;
}

/**
 * Edição da atividade a partir do detalhe. Usa os mesmos endpoints da tela da
 * implantação: dados (`PATCH /activities/:id`, ACTIVITIES_UPDATE) e
 * planejamento (`PATCH /activities/:id/planning`, ACTIVITIES_PLAN). As regras
 * (datas em par, conclusão ≥ início, justificativa ao replanejar) são
 * repetidas aqui só para orientar; quem decide é o backend.
 */
export default function ActivityEditDrawer({ activity, mode, onClose }: ActivityEditDrawerProps) {
  if (!mode) return null;
  // `key` reinicia o formulário com os valores atuais a cada abertura.
  return <EditForm key={`${mode}-${activity.id}`} activity={activity} mode={mode} onClose={onClose} />;
}

function EditForm({
  activity,
  mode,
  onClose,
}: {
  activity: ActivityDetail;
  mode: ActivityEditMode;
  onClose: () => void;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [name, setName] = useState(activity.name);
  const [description, setDescription] = useState(activity.description ?? "");

  const [start, setStart] = useState(day(activity.plannedStartAt));
  const [end, setEnd] = useState(day(activity.plannedEndAt));
  const [notes, setNotes] = useState(activity.planningNotes ?? "");
  const [reason, setReason] = useState("");

  const hadDates = Boolean(activity.plannedStartAt || activity.plannedEndAt);
  const datesChanged = start !== day(activity.plannedStartAt) || end !== day(activity.plannedEndAt);
  const reasonRequired = hadDates && datesChanged;

  const errors =
    mode === "details"
      ? { name: name.trim() ? undefined : "Informe o nome da atividade." }
      : {
          pair: Boolean(start) !== Boolean(end) ? "Informe as duas datas ou limpe ambas." : undefined,
          order: start && end && end < start ? "A conclusão não pode ser anterior ao início." : undefined,
          reason: reasonRequired && !reason.trim() ? "Informe a justificativa para alterar as datas planejadas." : undefined,
        };
  const invalid = Object.values(errors).some(Boolean);
  const duration = start && end && end >= start ? inclusiveDays(start, end) : null;

  async function save() {
    setSubmitted(true);
    if (invalid) return;
    try {
      setBusy(true);
      if (mode === "details") {
        await activitiesApi.update(activity.id, {
          name: name.trim(),
          description: description.trim() || null,
        });
      } else {
        await activitiesApi.updatePlanning(activity.id, {
          plannedStartAt: start || null,
          plannedEndAt: end || null,
          planningNotes: notes.trim() || null,
          reason: reason.trim() || null,
        });
      }
      toast.success(mode === "details" ? "Atividade atualizada." : "Planejamento atualizado.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["activity", activity.id] }),
        queryClient.invalidateQueries({ queryKey: ["activity-history", activity.id] }),
        queryClient.invalidateQueries({ queryKey: ["activities"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-catalog"] }),
        queryClient.invalidateQueries({ queryKey: ["implementation"] }),
        queryClient.invalidateQueries({ queryKey: ["implementation-events"] }),
      ]);
      onClose();
    } catch (error) {
      toast.error(messageFrom(error, "Não foi possível salvar as alterações."));
    } finally {
      setBusy(false);
    }
  }

  const show = (message: string | undefined) => (submitted ? message : undefined);

  return (
    <Drawer
      open
      onClose={busy ? () => undefined : onClose}
      title={mode === "details" ? "Editar atividade" : "Editar planejamento"}
      description={
        mode === "planning"
          ? "Datas em dias corridos, incluindo início e conclusão. Alterar datas já definidas exige justificativa, registrada no histórico."
          : activity.implementation
            ? "A alteração fica registrada no histórico da atividade."
            : undefined
      }
      footer={
        <div className={styles.actions}>
          <Button variant="secondary" text="Cancelar" onClick={onClose} disabled={busy} />
          <Button
            text="Salvar"
            loading={busy}
            textLoading="Salvando..."
            disabled={busy || (submitted && invalid)}
            onClick={() => void save()}
          />
        </div>
      }
    >
      {mode === "details" ? (
        <FormSection isContentGrid={false}>
          <Input
            label="Nome da atividade"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={255}
            error={show(errors.name)}
          />
          <Textarea
            label="Descrição"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={5000}
          />
        </FormSection>
      ) : (
        <FormSection isContentGrid={false}>
          <div className={styles.dates}>
            <Input
              label="Início planejado"
              type="date"
              value={start}
              max={end || undefined}
              onChange={(event) => setStart(event.target.value)}
              error={show(errors.pair)}
            />
            <Input
              label="Conclusão planejada"
              type="date"
              value={end}
              min={start || undefined}
              onChange={(event) => setEnd(event.target.value)}
              error={show(errors.order)}
            />
          </div>
          <p className={styles.hint}>
            {duration
              ? `Duração: ${duration} ${duration === 1 ? "dia corrido" : "dias corridos"}.`
              : "Deixe as duas datas em branco para remover o planejamento."}
          </p>
          <Textarea
            label="Observações do planejamento"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={5000}
          />
          {reasonRequired ? (
            <Textarea
              label="Justificativa da alteração de datas"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={2000}
              required
              error={show(errors.reason)}
            />
          ) : null}
        </FormSection>
      )}
    </Drawer>
  );
}
