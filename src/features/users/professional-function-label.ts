/**
 * "Nome · Função" para listas e seletores. A função profissional é só
 * identificação da atuação: nunca é usada para decidir permissões.
 */
export function withProfessionalFunction(name: string, professionalFunction?: string | null) {
  return professionalFunction ? `${name} · ${professionalFunction}` : name;
}
