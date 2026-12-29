import type { AuditEntityType, AuditLogItem } from "@/services/api/audit-logs/audit-logs.types";

export const AUDIT_ENTITY_LABEL: Record<AuditEntityType, string> = {
  USER: "Usuários",
  ACCESS_PROFILE: "Perfis de acesso",
  COMPANY: "Empresas",
  UNIT: "Unidades",
  PROVIDER: "Fornecedores",
  UNIT_CONNECTIVITY: "Conectividades",
  PROFESSIONAL_FUNCTION: "Funções profissionais",
};

/** Ações por módulo, na ordem exibida no filtro. */
export const AUDIT_ACTIONS_BY_ENTITY: Record<AuditEntityType, Record<string, string>> = {
  USER: {
    USER_CREATED: "Usuário criado",
    USER_DATA_UPDATED: "Dados do usuário alterados",
    USER_PROFILE_CHANGED: "Perfil de acesso alterado",
    USER_STATUS_CHANGED: "Status do usuário alterado",
    USER_PROFESSIONAL_FUNCTION_CHANGED: "Função profissional alterada",
    USER_PASSWORD_CHANGED: "Senha alterada",
    USER_PASSWORD_RESET: "Senha redefinida por e-mail",
  },
  ACCESS_PROFILE: {
    ACCESS_PROFILE_CREATED: "Perfil criado",
    ACCESS_PROFILE_UPDATED: "Perfil alterado",
    ACCESS_PROFILE_PERMISSIONS_CHANGED: "Permissões alteradas",
    ACCESS_PROFILE_STATUS_CHANGED: "Status do perfil alterado",
  },
  COMPANY: { COMPANY_CREATED: "Empresa criada", COMPANY_UPDATED: "Empresa alterada", COMPANY_DELETED: "Empresa excluída" },
  UNIT: { UNIT_CREATED: "Unidade criada", UNIT_UPDATED: "Unidade alterada", UNIT_DELETED: "Unidade excluída" },
  PROVIDER: { PROVIDER_CREATED: "Fornecedor criado", PROVIDER_UPDATED: "Fornecedor alterado", PROVIDER_DELETED: "Fornecedor excluído" },
  UNIT_CONNECTIVITY: {
    UNIT_CONNECTIVITY_CREATED: "Conectividade criada",
    UNIT_CONNECTIVITY_UPDATED: "Conectividade alterada",
    UNIT_CONNECTIVITY_DELETED: "Conectividade inativada",
  },
  PROFESSIONAL_FUNCTION: {
    PROFESSIONAL_FUNCTION_CREATED: "Função criada",
    PROFESSIONAL_FUNCTION_UPDATED: "Função alterada",
    PROFESSIONAL_FUNCTION_DELETED: "Função excluída",
  },
};

const ACTION_LABEL: Record<string, string> = Object.assign({}, ...Object.values(AUDIT_ACTIONS_BY_ENTITY));

export function auditActionLabel(action: string) {
  return ACTION_LABEL[action] ?? action;
}

const FIELD_LABEL: Record<string, string> = {
  name: "Nome",
  email: "E-mail",
  accessProfileId: "Perfil de acesso",
  status: "Status",
  description: "Descrição",
  permissions: "Permissões",
  added: "Permissões adicionadas",
  removed: "Permissões removidas",
  professionalFunction: "Função profissional",
  selfService: "Alterada pela própria pessoa",
  method: "Forma",
  tradeName: "Nome fantasia",
  legalName: "Razão social",
  cnpj: "CNPJ",
  cpf: "CPF",
  document: "Documento",
  phone: "Telefone",
  website: "Site",
  observations: "Observações",
  address: "Endereço",
  type: "Tipo",
  areaType: "Área",
  companyId: "Empresa",
  unitId: "Unidade",
  providerId: "Provedor",
  technology: "Tecnologia",
  publicIp: "IP público",
  wanIp: "IP WAN",
  monitoringEnabled: "Monitoramento",
  isActive: "Ativa",
  street: "Logradouro",
  number: "Número",
  complement: "Complemento",
  district: "Bairro",
  city: "Cidade",
  state: "UF",
  zipCode: "CEP",
  latitude: "Latitude",
  longitude: "Longitude",
};

const VALUE_LABEL: Record<string, string> = {
  ACTIVE: "Ativo",
  INACTIVE: "Inativo",
  EMAIL_LINK: "Link enviado por e-mail",
};

export function auditFieldLabel(field: string) {
  return FIELD_LABEL[field] ?? field;
}

/** Valor legível; ids de perfil são trocados pelo nome quando conhecidos. */
export function formatAuditValue(value: unknown, field?: string, names: Record<string, string> = {}): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "string") return (field === "accessProfileId" && names[value]) || VALUE_LABEL[value] || value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.length ? value.map((item) => formatAuditValue(item, field, names)).join(", ") : "—";
  if (typeof value === "object") {
    const parts = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== null && item !== undefined && item !== "")
      .map(([key, item]) => `${auditFieldLabel(key)}: ${formatAuditValue(item, key, names)}`);
    return parts.length ? parts.join(" · ") : "—";
  }
  return String(value);
}

export interface AuditChangeRow {
  field: string;
  label: string;
  from: string | null;
  to: string;
}

function isFromTo(value: unknown): value is { from: unknown; to: unknown } {
  return typeof value === "object" && value !== null && !Array.isArray(value) && "from" in value && "to" in value;
}

/**
 * Linhas "campo: antes → depois" para o detalhe. Detalhes sem antes/depois
 * (ex.: permissões adicionadas, forma da redefinição) viram linhas de valor.
 */
export function auditChangeRows(changes: AuditLogItem["changes"], names: Record<string, string> = {}): AuditChangeRow[] {
  if (!changes) return [];
  return Object.entries(changes).map(([field, value]) =>
    isFromTo(value)
      ? { field, label: auditFieldLabel(field), from: formatAuditValue(value.from, field, names), to: formatAuditValue(value.to, field, names) }
      : { field, label: auditFieldLabel(field), from: null, to: formatAuditValue(value, field, names) },
  );
}

/** Nome do registro afetado, quando a alteração o contém (snapshot de criação/exclusão ou renomeação). */
export function auditRecordLabel(item: AuditLogItem) {
  const changes = item.changes ?? {};
  for (const key of ["name", "tradeName", "legalName", "email"]) {
    const value = changes[key];
    if (isFromTo(value)) {
      const label = (value.to ?? value.from) as unknown;
      if (typeof label === "string" && label) return label;
    }
  }
  return `#${item.entityId.slice(0, 8)}`;
}

/** Data e hora completas no fuso do navegador. */
export function formatAuditDateTime(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium" }).format(new Date(iso));
}
