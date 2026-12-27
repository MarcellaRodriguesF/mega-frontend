"use client";

import { CheckCircle, Info, WarningCircle } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import styles from "./AuthShell.module.css";

const ICON = { error: WarningCircle, success: CheckCircle, info: Info } as const;

/** Aviso das páginas de acesso: ícone + texto (nunca só cor), anunciado a leitores de tela. */
export default function AuthNotice({ tone, title, children }: { tone: "error" | "success" | "info"; title?: string; children?: ReactNode }) {
  const Icon = ICON[tone];
  const className = [styles.notice, tone === "error" ? styles.noticeError : tone === "success" ? styles.noticeSuccess : ""].join(" ");
  return (
    <div className={className} role={tone === "error" ? "alert" : "status"}>
      <Icon size={22} weight="fill" aria-hidden="true" />
      <div>
        {title ? <strong>{title}</strong> : null}
        {children ? <p>{children}</p> : null}
      </div>
    </div>
  );
}
