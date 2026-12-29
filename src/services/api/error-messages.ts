export const API_ERROR_MESSAGES: Record<string, string> = {
  BAD_REQUEST: "Não foi possível processar sua solicitação.",
  INVALID_JSON: "Os dados enviados são inválidos.",
  VALIDATION_ERROR: "Verifique os campos informados.",
  UNAUTHORIZED: "Sua sessão expirou. Entre novamente.",
  INVALID_CREDENTIALS: "E-mail ou senha inválidos.",
  TOO_MANY_LOGIN_ATTEMPTS: "Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente.",
  ACCOUNT_UNAVAILABLE: "Acesso indisponível. Procure o administrador da plataforma.",
  TOO_MANY_PASSWORD_RESET_REQUESTS: "Muitas solicitações. Aguarde alguns minutos e tente novamente.",
  TOO_MANY_PASSWORD_RESET_ATTEMPTS: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  PASSWORD_RESET_TOKEN_INVALID: "Este link de redefinição é inválido ou já foi usado. Solicite um novo.",
  PASSWORD_RESET_TOKEN_EXPIRED: "Este link de redefinição expirou. Solicite um novo.",
  EMAIL_NOT_CONFIGURED: "A recuperação de senha está indisponível no momento. Procure o administrador da MEGA.",
  FORBIDDEN: "Você não tem permissão para realizar esta ação.",
  NOT_FOUND: "O conteúdo solicitado não foi encontrado.",
  USER_NOT_FOUND: "Usuário não encontrado.",
  CONFLICT: "Esta operação conflita com um registro existente.",
  CONNECTIVITY_ALREADY_EXISTS:
    "Esta unidade já possui uma conectividade cadastrada.",
  TOO_MANY_REQUESTS: "Muitas tentativas. Aguarde e tente novamente.",
  FORM_TEMPLATE_IN_USE:
    "Não é possível excluir este formulário porque ele está associado a requisitos.",
  FORM_TEMPLATE_INACTIVE:
    "O formulário precisa estar ativo para ser associado a uma atividade.",
  ORDER_CONFLICT:
    "Já existe um item com a mesma ordem ou chave neste grupo.",
  TEMPLATE_NOT_PUBLISHED:
    "A implantação só pode ser criada a partir de um template publicado.",
  IMPLEMENTATION_TEMPLATE_NOT_FOUND: "Template não encontrado.",
  IMPLEMENTATION_UNIT_NOT_FOUND: "Unidade não encontrada.",
  IMPLEMENTATION_NOT_FOUND: "Implantação não encontrada.",
  FORM_SNAPSHOT_SOURCE_MISSING:
    "Não foi possível copiar um formulário associado ao template.",
  IMPLEMENTATION_SNAPSHOT_CONFLICT:
    "Não foi possível copiar a estrutura do template.",
  UNIT_COMPANY_MISMATCH: "A unidade não pertence ao cliente informado.",
  ACTIVITY_ALREADY_LINKED:
    "A atividade já pertence a outra implantação. Mova-a dentro da implantação atual ou desvincule antes.",
  ACTIVITY_COMPLETED_MOVE_REQUIRES_CONFIRMATION:
    "Confirme explicitamente para mover ou vincular uma atividade concluída.",
  SUPERVISOR_ALREADY_ASSIGNED: "Esta atividade já possui um supervisor.",
  ASSIGNMENT_DUPLICATE: "Este responsável já está atribuído com esse papel.",
  ACTIVITY_EXECUTE_FORBIDDEN:
    "Somente um executor atribuído, ou quem tem gestão global de atividades, pode iniciar a execução.",
  ACTIVITY_COMPLETE_FORBIDDEN:
    "Somente o supervisor atribuído, ou quem tem gestão global de atividades, pode concluir a atividade.",
  ACTIVITY_STAGE_WITHOUT_IMPLEMENTATION:
    "Uma etapa só pode ser usada dentro de uma implantação.",
  STAGE_IMPLEMENTATION_MISMATCH: "A etapa não pertence a esta implantação.",
  IMPLEMENTATION_ALREADY_CANCELLED: "Esta implantação já está cancelada.",
  IMPLEMENTATION_CANCELLED:
    "Não é possível vincular uma atividade a uma implantação cancelada.",
  ACTIVITY_ALREADY_INDEPENDENT: "A atividade já está independente.",
  ACTIVITY_ALREADY_COMPLETED: "A atividade já foi concluída.",
  CONNECTIVITY_TARGET_INVALID:
    "O campo não pode ser publicado nesta propriedade da conectividade.",
  TEMPLATE_STRUCTURE_INVALID:
    "O template publicado não possui etapas e atividades para copiar.",
  INTERNAL_SERVER_ERROR: "Ocorreu um erro inesperado. Tente novamente.",
  SERVICE_UNAVAILABLE:
    "O serviço está temporariamente indisponível. Tente novamente.",
};

export function getApiErrorMessage(code?: string, fallback?: string): string {
  if (code && API_ERROR_MESSAGES[code]) {
    return API_ERROR_MESSAGES[code];
  }

  return fallback || API_ERROR_MESSAGES.INTERNAL_SERVER_ERROR;
}

/** Nomes amigáveis dos campos que a API devolve em erros de validação. */
const FIELD_LABELS: Record<string, string> = {
  name: "Nome",
  tradeName: "Nome fantasia",
  corporateName: "Razão social",
  cnpj: "CNPJ",
  email: "E-mail",
  password: "Senha",
  phone: "Telefone",
  role: "Cargo",
  description: "Descrição",
  observations: "Observações",
  type: "Tipo",
  companyId: "Empresa",
  unitId: "Unidade",
  providerId: "Provedor",
  reasonId: "Motivo",
  accessProfileId: "Perfil de acesso",
  professionalFunctionId: "Função profissional",
  permissionCodes: "Permissões",
  publicIp: "IP público",
  monitoringEnabled: "Monitoramento",
  technology: "Tecnologia",
  file: "Arquivo",
  zipCode: "CEP",
  street: "Logradouro",
  number: "Número",
  complement: "Complemento",
  neighborhood: "Bairro",
  district: "Bairro",
  city: "Cidade",
  state: "UF",
  latitude: "Latitude",
  longitude: "Longitude",
  areaType: "Zona",
  openedAt: "Abertura",
  closedAt: "Conclusão",
};

export function fieldLabel(field: string) {
  const last = field.split(".").pop() ?? field;
  return FIELD_LABELS[field] ?? FIELD_LABELS[last] ?? field;
}

type DetailedError = { code?: string; message?: string; details?: { field?: string; message: string }[] };

function isDetailedError(error: unknown): error is DetailedError & Error {
  return error instanceof Error && "code" in error;
}

/**
 * Mensagem para o usuário a partir de um erro da API: em erros de validação,
 * cita o(s) campo(s) com problema ("CEP: O CEP deve conter 8 números.");
 * nos demais, a mensagem conhecida do código ou a da própria API.
 */
export function describeApiError(error: unknown, fallback = "Não foi possível concluir a operação. Tente novamente."): string {
  if (error instanceof TypeError) return "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.";
  if (!isDetailedError(error)) return fallback;
  const withField = (error.details ?? []).filter((detail) => detail.field);
  if (withField.length && (error.code === "VALIDATION_ERROR" || withField.length === (error.details ?? []).length)) {
    return withField
      .slice(0, 3)
      .map((detail) => `${fieldLabel(detail.field!)}: ${detail.message}`)
      .join(" · ");
  }
  return getApiErrorMessage(error.code, error.message || fallback);
}

type SetFieldError = (name: never, error: { type: string; message: string }) => void;

/**
 * Leva os erros por campo da API para o formulário (React Hook Form).
 * Devolve quantos campos foram marcados.
 */
export function applyApiFieldErrors(error: unknown, setError: SetFieldError, knownFields?: readonly string[]) {
  if (!isDetailedError(error)) return 0;
  let applied = 0;
  for (const detail of error.details ?? []) {
    if (!detail.field || (knownFields && !knownFields.includes(detail.field))) continue;
    setError(detail.field as never, { type: "server", message: detail.message });
    applied += 1;
  }
  return applied;
}

/**
 * Envolve o envio de um formulário: o erro já foi comunicado pela página
 * (toast) e relançado para manter o drawer aberto; aqui ele é capturado
 * (sem exceção não tratada) e vira erro no próprio campo, quando houver.
 */
export function submitWithApiErrors<T>(onSubmit: (data: T) => void | Promise<void>, setError: SetFieldError, knownFields?: readonly string[]) {
  return async (data: T) => {
    try {
      await onSubmit(data);
    } catch (error) {
      applyApiFieldErrors(error, setError, knownFields);
    }
  };
}
