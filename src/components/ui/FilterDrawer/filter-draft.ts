/** Regras puras do rascunho do FilterDrawer (testáveis sem DOM). */

export interface DraftFilterGroup {
  id: string;
  value: string;
}

/**
 * Grupos cujo valor muda ao aplicar o rascunho: só eles recebem `onChange`,
 * para não disparar consultas nem resetar estados sem necessidade.
 */
export function changedFilterGroups<G extends DraftFilterGroup>(groups: G[], draft: Record<string, string>) {
  return groups.flatMap((group) => {
    const next = draft[group.id] ?? "";
    return next === group.value ? [] : [{ group, value: next }];
  });
}

/** Rascunho vazio: todos os grupos em "Todos" e busca em branco. */
export function emptyTableDraft(groups: DraftFilterGroup[]) {
  return { search: "", values: Object.fromEntries(groups.map((group) => [group.id, ""])) as Record<string, string> };
}

/** Intervalo com as duas datas e início depois do fim. */
export function isInvalidPeriod(from?: string, to?: string) {
  return Boolean(from && to && from > to);
}
