/**
 * Apresentação do histórico da implantação: troca códigos técnicos
 * (ex.: ACTIVITY_DEPENDENCY_ADDED) e JSON por texto legível. Só exibição:
 * os eventos continuam iguais na API.
 */

const EVENT_LABELS: Record<string, string> = {
  RESPONSIBLE_ASSIGNED: "Responsável atribuído",
  RESPONSIBLE_REASSIGNED: "Responsável reatribuído",
  IMPLEMENTATION_RECEIVED: "Recebimento confirmado",
  IMPLEMENTATION_UPDATED: "Dados atualizados",
  IMPLEMENTATION_FORECAST_UPDATED: "Previsão revisada",
  IMPLEMENTATION_CANCELLED: "Implantação cancelada",
  IMPLEMENTATION_COMPLETED: "Implantação concluída",
  DOCUMENT_UPLOADED: "Documento anexado",
  DOCUMENT_UPDATED: "Documento atualizado",
  DOCUMENT_DELETED: "Documento removido",
  STAGE_CREATED: "Etapa criada",
  STAGE_UPDATED: "Etapa atualizada",
  STAGE_DELETED: "Etapa removida",
  STAGE_STARTED: "Etapa iniciada",
  STAGE_COMPLETED: "Etapa encerrada",
  STAGES_REORDERED: "Etapas reordenadas",
  ACTIVITY_CREATED: "Atividade criada",
  ACTIVITY_UPDATED: "Atividade atualizada",
  ACTIVITY_PLANNING_UPDATED: "Planejamento atualizado",
  ACTIVITY_ASSIGNED: "Atribuição de atividade",
  ACTIVITY_ASSIGNMENT_REMOVED: "Atribuição removida",
  ACTIVITY_DEPENDENCY_ADDED: "Dependência adicionada",
  ACTIVITY_DEPENDENCY_REMOVED: "Dependência removida",
  ACTIVITY_STARTED: "Atividade iniciada",
  ACTIVITY_COMPLETED: "Atividade concluída",
  SCHEDULE_IMPORTED: "Cronograma importado",
};

/** Rótulo do tipo de evento; desconhecido vira texto legível a partir do código. */
export function implementationEventLabel(eventType: string) {
  if (EVENT_LABELS[eventType]) return EVENT_LABELS[eventType];
  const text = eventType.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const FIELD_LABELS: Record<string, string> = {
  name: "Nome",
  description: "Descrição",
  commercialNotes: "Observações comerciais",
  status: "Status",
  plannedStartAt: "Início previsto",
  plannedEndAt: "Conclusão prevista",
  plannedDurationDays: "Duração (dias)",
  planningNotes: "Observações do planejamento",
  currentExpectedCompletionAt: "Previsão atual",
  completedAt: "Concluída em",
  startedAt: "Iniciada em",
  responsibleName: "Responsável",
  userName: "Usuário",
  role: "Papel",
  category: "Categoria",
  order: "Ordem",
  receivedAt: "Recebimento em",
  originalName: "Arquivo",
  originalExpectedCompletionAt: "Previsão original",
};

const VALUE_LABELS: Record<string, string> = {
  WAITING_ASSIGNMENT: "Aguardando responsável",
  WAITING_RECEIPT: "Aguardando recebimento",
  IN_PROGRESS: "Em andamento",
  COMPLETED: "Concluída",
  CANCELLED: "Cancelada",
  NOT_STARTED: "Não iniciada",
  EXECUTOR: "Executor",
  SUPERVISOR: "Supervisor",
  PROPOSAL: "Proposta",
  CONTRACT: "Contrato",
  REFERENCE_SCHEDULE: "Cronograma de referência",
  OTHER: "Outro",
};

// Identificadores internos não ajudam quem lê o histórico.
const HIDDEN_FIELDS = /(^id$|Id$|Ids$)/;

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string") {
    if (VALUE_LABELS[value]) return VALUE_LABELS[value];
    if (/^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/.test(value)) {
      return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(value.length === 10 ? `${value}T00:00:00Z` : value));
    }
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
    }
    return value;
  }
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "number") return String(value);
  return "";
}

function isDisplayable(key: string, value: unknown) {
  return !HIDDEN_FIELDS.test(key) && (typeof value !== "object" || value === null);
}

/**
 * Alterações legíveis de um evento: um item por campo, com valor anterior e
 * novo (quando houver). Ignora ids e estruturas aninhadas; nunca expõe JSON.
 */
export function eventChanges(previous: unknown, next: unknown) {
  const before = previous && typeof previous === "object" && !Array.isArray(previous) ? (previous as Record<string, unknown>) : {};
  const after = next && typeof next === "object" && !Array.isArray(next) ? (next as Record<string, unknown>) : {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return (
    keys
      // Só campos com rótulo em português: chaves técnicas não chegam à tela
      // (continuam gravadas no evento para auditoria).
      .filter((key) => FIELD_LABELS[key] !== undefined)
      .filter((key) => isDisplayable(key, before[key]) && isDisplayable(key, after[key]))
      .filter((key) => (key in before && key in after ? before[key] !== after[key] : true))
      .map((key) => ({
        label: FIELD_LABELS[key],
        before: key in before ? formatValue(before[key]) : null,
        after: key in after ? formatValue(after[key]) : null,
      }))
  );
}

export type EventCategory = "assignment" | "receipt" | "forecast" | "cancel" | "complete" | "document" | "structure" | "activity" | "import" | "update";

/** Categoria visual do evento (ícone/cor da timeline). Não altera o evento. */
export function implementationEventCategory(eventType: string): EventCategory {
  if (eventType.startsWith("RESPONSIBLE_")) return "assignment";
  if (eventType === "IMPLEMENTATION_RECEIVED") return "receipt";
  if (eventType === "IMPLEMENTATION_FORECAST_UPDATED") return "forecast";
  if (eventType === "IMPLEMENTATION_CANCELLED") return "cancel";
  if (eventType === "IMPLEMENTATION_COMPLETED" || eventType === "ACTIVITY_COMPLETED" || eventType === "STAGE_COMPLETED") return "complete";
  if (eventType.startsWith("DOCUMENT_")) return "document";
  if (eventType.startsWith("STAGE")) return "structure";
  if (eventType === "SCHEDULE_IMPORTED") return "import";
  if (eventType.startsWith("ACTIVITY_")) return "activity";
  return "update";
}

/** "Campo: valor · Campo: valor", sem ids nem JSON. Vazio quando não há nada legível. */
export function formatEventValues(values: unknown) {
  if (!values || typeof values !== "object" || Array.isArray(values)) return "";
  return Object.entries(values as Record<string, unknown>)
    .filter(([key, value]) => !HIDDEN_FIELDS.test(key) && (typeof value !== "object" || value === null))
    .map(([key, value]) => `${FIELD_LABELS[key] ?? key}: ${formatValue(value)}`)
    .join(" · ");
}
