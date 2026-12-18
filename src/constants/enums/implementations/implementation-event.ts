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

/** "Campo: valor · Campo: valor", sem ids nem JSON. Vazio quando não há nada legível. */
export function formatEventValues(values: unknown) {
  if (!values || typeof values !== "object" || Array.isArray(values)) return "";
  return Object.entries(values as Record<string, unknown>)
    .filter(([key, value]) => !HIDDEN_FIELDS.test(key) && (typeof value !== "object" || value === null))
    .map(([key, value]) => `${FIELD_LABELS[key] ?? key}: ${formatValue(value)}`)
    .join(" · ");
}
