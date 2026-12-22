"use client";

import { useState } from "react";

/**
 * Estado temporário do FilterDrawer. Abrir copia os filtros aplicados para o
 * rascunho; fechar/cancelar só fecha (o rascunho é descartado na próxima
 * abertura). Aplicar é responsabilidade do módulo.
 */
export function useFilterDraft<T>(applied: T) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<T>(applied);

  return {
    open,
    draft,
    setDraft,
    patch: (changes: Partial<T>) => setDraft((current) => ({ ...current, ...changes })),
    openDrawer: () => {
      setDraft(applied);
      setOpen(true);
    },
    close: () => setOpen(false),
  };
}
