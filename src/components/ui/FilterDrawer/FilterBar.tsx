"use client";

import type { ReactNode } from "react";
import { FunnelSimple } from "@phosphor-icons/react";

import ActiveFilterTags, { type ActiveFilter } from "@/components/ui/ActiveFilterTags/ActiveFilterTags";
import Button from "@/components/ui/Button/Button";
import styles from "./FilterBar.module.css";

interface FilterBarProps {
  /** Filtros já aplicados (nunca o rascunho do drawer). */
  activeFilters: ActiveFilter[];
  /** "Limpar todos" das tags: restaura os valores padrão do módulo. */
  onClearAll: () => void;
  /** Abre o FilterDrawer do módulo. */
  onOpen: () => void;
  /** Controles que não são filtros, à esquerda (ex.: camadas do mapa); as tags descem para a linha de baixo. */
  leading?: ReactNode;
  /** Ações que não são filtros, ao lado do botão (ex.: "Lista de locais"). */
  children?: ReactNode;
  className?: string;
}

/**
 * Barra padrão de filtros (referência: Central de Chamados): tags dos filtros
 * aplicados e o botão "Filtros", que abre o FilterDrawer. Nenhum campo de
 * filtro fica na página.
 */
export default function FilterBar({ activeFilters, onClearAll, onOpen, leading, children, className }: FilterBarProps) {
  const count = activeFilters.length;
  return (
    <div className={[styles.bar, leading ? styles.withLeading : "", className].filter(Boolean).join(" ")}>
      {leading ? <div className={styles.leading}>{leading}</div> : null}
      <ActiveFilterTags filters={activeFilters} onClearAll={onClearAll} className={styles.tags} />
      <div className={styles.actions}>
        {children}
        <Button
          variant="outline"
          className={styles.button}
          aria-haspopup="dialog"
          text={
            <>
              <FunnelSimple size={18} aria-hidden="true" /> Filtros
              {count ? ` (${count})` : ""}
            </>
          }
          onClick={onOpen}
        />
      </div>
    </div>
  );
}
