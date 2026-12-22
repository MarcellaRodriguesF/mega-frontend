"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "@phosphor-icons/react";

import { isoToDisplay } from "@/components/ui/DatePicker/date-utils";
import styles from "./ActiveFilterTags.module.css";

export interface ActiveFilter {
  /** Identificador estável (ex.: "companyId", "period"). */
  key: string;
  /** Nome do filtro, ex.: "Cliente". */
  label: string;
  /** Valor amigável, nunca um ID: ex.: "Ventura Agroenergia". */
  value: string;
  /** Remove só este filtro (o módulo aplica as dependências, ex.: cliente → unidade). */
  onRemove: () => void;
}

interface ActiveFilterTagsProps {
  /** Somente filtros efetivamente aplicados e diferentes do padrão. */
  filters: ActiveFilter[];
  /** "Limpar todos": volta aos valores padrão do módulo. */
  onClearAll?: () => void;
  className?: string;
}

/** "01/12/2026 até 21/12/2026", "a partir de 01/12/2026" ou "até 21/12/2026". */
export function formatPeriod(from?: string | null, to?: string | null) {
  const start = isoToDisplay(from);
  const end = isoToDisplay(to);
  if (start && end) return `${start} até ${end}`;
  if (start) return `a partir de ${start}`;
  if (end) return `até ${end}`;
  return "";
}

/**
 * Tags dos filtros aplicados, com remoção individual e "Limpar todos".
 * Mostra apenas o que já foi aplicado (nunca o rascunho de um FilterDrawer).
 */
export default function ActiveFilterTags({ filters, onClearAll, className }: ActiveFilterTagsProps) {
  const captionId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  // Após remover uma tag, o foco vai para a tag que ocupou o lugar dela.
  const pendingFocus = useRef<number | null>(null);
  const signature = filters.map((filter) => filter.key).join("|");

  useEffect(() => {
    const index = pendingFocus.current;
    if (index === null) return;
    pendingFocus.current = null;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>("button");
    if (buttons?.length) buttons[Math.min(index, buttons.length - 1)]?.focus();
  }, [signature]);

  if (filters.length === 0) return null;

  return (
    <div ref={listRef} className={[styles.root, className].filter(Boolean).join(" ")}>
      <span className={styles.caption} id={captionId}>
        Filtros aplicados:
      </span>
      <ul className={styles.list} aria-labelledby={captionId}>
        {filters.map((filter, index) => (
          <li key={filter.key} className={styles.tag}>
            <span className={styles.text} title={`${filter.label}: ${filter.value}`}>
              <span className={styles.label}>{filter.label}:</span> <strong>{filter.value}</strong>
            </span>
            <button
              type="button"
              className={styles.remove}
              aria-label={`Remover filtro ${filter.label}: ${filter.value}`}
              onClick={() => {
                pendingFocus.current = index;
                filter.onRemove();
              }}
            >
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          </li>
        ))}
        {onClearAll ? (
          <li>
            <button type="button" className={styles.clearAll} onClick={onClearAll}>
              Limpar todos
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
