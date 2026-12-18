"use client";

import { useId, useState, type ReactNode } from "react";
import { CaretDown, Funnel } from "@phosphor-icons/react";

import styles from "./FilterPanel.module.css";

interface FilterPanelProps {
  /** Quantos filtros estão aplicados (exibido no botão em telas pequenas). */
  activeCount?: number;
  children: ReactNode;
}

/**
 * Área de filtros das listagens. Em telas largas os filtros ficam sempre
 * visíveis; abaixo de 768px ficam recolhidos atrás de um botão "Filtros",
 * para que os resultados apareçam já na primeira tela do celular.
 */
export default function FilterPanel({ activeCount = 0, children }: FilterPanelProps) {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <div className={styles.panel} data-open={open}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((value) => !value)}
      >
        <Funnel size={18} aria-hidden="true" />
        <span>Filtros</span>
        {activeCount > 0 ? (
          <span className={styles.count} aria-label={`${activeCount} filtro${activeCount === 1 ? "" : "s"} ativo${activeCount === 1 ? "" : "s"}`}>
            {activeCount}
          </span>
        ) : null}
        <CaretDown size={16} className={styles.caret} aria-hidden="true" />
      </button>
      <div id={contentId} className={styles.content}>
        {children}
      </div>
    </div>
  );
}
