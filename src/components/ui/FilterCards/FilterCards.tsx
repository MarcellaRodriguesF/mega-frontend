"use client";

import classNames from "classnames";

import styles from "./FilterCards.module.css";

export type FilterCardTone = "neutral" | "danger" | "alert" | "info" | "primary";

export interface FilterCardItem {
  value: string;
  label: string;
  /** `undefined` enquanto a contagem é carregada. */
  count: number | undefined;
  tone?: FilterCardTone;
}

interface FilterCardsProps {
  items: FilterCardItem[];
  value: string;
  onChange: (value: string) => void;
  /** Nome acessível do grupo (ex.: "Situação das atividades"). */
  label: string;
  className?: string;
}

/**
 * Cards totalizadores que funcionam como filtro de seleção única. Usam a
 * superfície e a borda do Card compartilhado; o card ativo recebe o verde MEGA.
 */
export default function FilterCards({ items, value, onChange, label, className }: FilterCardsProps) {
  return (
    <div className={classNames(styles.container, className)}>
      <div className={styles.grid} role="group" aria-label={label}>
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              className={classNames(styles.card, styles[item.tone ?? "neutral"], active && styles.active)}
              onClick={() => onChange(item.value)}
            >
              <span className={styles.label}>{item.label}</span>
              <strong className={styles.count}>{item.count ?? "—"}</strong>
            </button>
          );
        })}
      </div>
    </div>
  );
}
