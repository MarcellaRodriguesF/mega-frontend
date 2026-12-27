"use client";

import { CheckCircle, CircleNotch, CloudSlash, PencilSimpleLine, WarningCircle } from "@phosphor-icons/react";

import type { SaveState } from "../useDailyReportEditor";
import styles from "./DailyReport.module.css";

interface SaveIndicatorProps {
  state: SaveState;
  lastSavedAt: Date | null;
  pendingPhotos: number;
  online: boolean;
}

/** Mostra, sem ambiguidade, se o que foi digitado já está no servidor. */
export default function SaveIndicator({ state, lastSavedAt, pendingPhotos, online }: SaveIndicatorProps) {
  const time = lastSavedAt ? lastSavedAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : null;
  const effective = !online && state !== "conflict" && state !== "error" && (state !== "saved" || pendingPhotos > 0) ? "offline" : state;

  const view = {
    idle: { icon: <CheckCircle size={16} />, text: "Sem alterações" },
    pending: { icon: <PencilSimpleLine size={16} />, text: "Alterações a salvar…" },
    saving: { icon: <CircleNotch size={16} />, text: "Salvando…" },
    saved: { icon: <CheckCircle size={16} weight="fill" />, text: time ? `Salvo às ${time}` : "Salvo" },
    offline: { icon: <CloudSlash size={16} />, text: "Offline: salvo no aparelho" },
    error: { icon: <WarningCircle size={16} />, text: "Não salvo: verifique" },
    conflict: { icon: <WarningCircle size={16} />, text: "Conflito de versão" },
  }[effective];

  return (
    <span className={styles.saveIndicator} data-state={effective} role="status" aria-live="polite">
      {view.icon}
      {view.text}
      {pendingPhotos > 0 ? ` · ${pendingPhotos} foto(s) na fila` : ""}
    </span>
  );
}
