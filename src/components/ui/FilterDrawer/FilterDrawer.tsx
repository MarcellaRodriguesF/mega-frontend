"use client";

import { useId, type FormEvent, type ReactNode } from "react";

import Drawer from "@/components/layout/Drawer/Drawer";
import Button from "@/components/ui/Button/Button";
import styles from "./FilterDrawer.module.css";

export interface FilterDrawerProps {
  open: boolean;
  /** Fechar/Cancelar: não aplica nada (o módulo descarta o rascunho). */
  onClose: () => void;
  /** Aplicar os filtros temporários (só é chamado com `applyDisabled` falso). */
  onApply: () => void;
  /** Limpar apenas os filtros temporários; o módulo mantém a ordenação padrão. */
  onClear: () => void;
  title?: string;
  description?: string;
  /** Ex.: intervalo de datas inválido. */
  applyDisabled?: boolean;
  /** Explica por que "Aplicar filtros" está desabilitado. */
  applyDisabledReason?: string;
  children: ReactNode;
}


export default function FilterDrawer({
  open,
  onClose,
  onApply,
  onClear,
  title = "Filtros",
  description = "Os filtros só serão aplicados após confirmar.",
  applyDisabled = false,
  applyDisabledReason,
  children,
}: FilterDrawerProps) {
  const formId = useId();
  const reasonId = `${formId}-reason`;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!applyDisabled) onApply();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <div className={styles.footer}>
          {applyDisabled && applyDisabledReason ? (
            <p id={reasonId} className={styles.reason} role="status">
              {applyDisabledReason}
            </p>
          ) : null}
          <div className={styles.actions}>
            <Button variant="outline" className={styles.clear} text="Limpar filtros" onClick={onClear} />
            <Button variant="outline" className={styles.cancel} text="Cancelar" onClick={onClose} />
            <Button
              type="submit"
              form={formId}
              className={styles.apply}
              text="Aplicar filtros"
              disabled={applyDisabled}
              aria-describedby={applyDisabled && applyDisabledReason ? reasonId : undefined}
            />
          </div>
        </div>
      }
    >
      <form id={formId} className={styles.fields} noValidate onSubmit={handleSubmit}>
        {children}
      </form>
    </Drawer>
  );
}

/** Grupo de filtros relacionados (ex.: período "De"/"Até"), empilhados. */
export function FilterDrawerGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      {children}
    </fieldset>
  );
}
