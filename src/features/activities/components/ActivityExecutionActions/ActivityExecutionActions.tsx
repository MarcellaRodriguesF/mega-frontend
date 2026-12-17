"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import { useToast } from "@/contexts/ToastContext";
import { activitiesApi } from "@/services/api/activities/activities.api";
import type { ActivityAction } from "@/services/api/activities/activities.types";
import { ApiError } from "@/services/api/api-client";
import { getApiErrorMessage } from "@/services/api/error-messages";

import styles from "./ActivityExecutionActions.module.css";

interface ActivityExecutionActionsProps {
  activity: {
    id: string;
    status: string;
    actions: { start: ActivityAction; complete: ActivityAction };
  };
  /** Sem rótulo de motivo longo; usado nas linhas da Central. */
  compact?: boolean;
}

function messageFrom(error: unknown, fallback: string) {
  return error instanceof ApiError ? getApiErrorMessage(error.code, error.message) : fallback;
}

/**
 * Botões de iniciar/concluir. Aparecem somente quando o backend informa que o
 * usuário está autorizado (permissão + papel atribuído). Se autorizado, mas
 * impedido (dependência, passagem, implantação encerrada), o botão fica
 * desabilitado e o motivo calculado pelo backend é exibido.
 */
export default function ActivityExecutionActions({ activity, compact = false }: ActivityExecutionActionsProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<"start" | "complete" | null>(null);

  const showStart = activity.actions.start.authorized && activity.status === "NOT_STARTED";
  const showComplete = activity.actions.complete.authorized && activity.status !== "COMPLETED";

  if (!showStart && !showComplete) return null;

  const blockedReason =
    (showStart && !activity.actions.start.available ? activity.actions.start.reason : null) ??
    (showComplete && !activity.actions.complete.available ? activity.actions.complete.reason : null);

  async function run(kind: "start" | "complete") {
    try {
      setBusy(kind);
      if (kind === "start") await activitiesApi.start(activity.id);
      else await activitiesApi.complete(activity.id);
      toast.success(kind === "start" ? "Execução iniciada." : "Atividade concluída.");
    } catch (error) {
      toast.error(messageFrom(error, kind === "start" ? "Não foi possível iniciar." : "Não foi possível concluir."));
    } finally {
      // Recarrega mesmo após erro: o estado pode ter mudado por outra pessoa.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["activities"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["activity", activity.id] }),
        queryClient.invalidateQueries({ queryKey: ["activity-history", activity.id] }),
        queryClient.invalidateQueries({ queryKey: ["implementation"] }),
        queryClient.invalidateQueries({ queryKey: ["implementations"] }),
        queryClient.invalidateQueries({ queryKey: ["implementation-events"] }),
      ]);
      setBusy(null);
    }
  }

  return (
    <div
      className={compact ? styles.compact : styles.actions}
      onClick={(event) => event.stopPropagation()}
    >
      <div className={styles.buttons}>
        {showStart ? (
          <Button
            text="Iniciar"
            loading={busy === "start"}
            textLoading="Iniciando..."
            disabled={busy !== null || !activity.actions.start.available}
            title={activity.actions.start.reason ?? undefined}
            onClick={() => void run("start")}
          />
        ) : null}
        {showComplete ? (
          <Button
            variant={activity.status === "IN_PROGRESS" ? "primary" : "secondary"}
            text="Concluir"
            loading={busy === "complete"}
            textLoading="Concluindo..."
            disabled={busy !== null || !activity.actions.complete.available}
            title={activity.actions.complete.reason ?? undefined}
            onClick={() => void run("complete")}
          />
        ) : null}
      </div>
      {blockedReason && !compact ? <p className={styles.reason}>{blockedReason}</p> : null}
    </div>
  );
}
