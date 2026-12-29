import { PERMISSIONS } from "@/constants/enums/permissions";

/**
 * Gestão de acessos (Etapa D): gestão de usuários, de perfis e auditoria são
 * concedidas juntas, só a perfis administradores. A API recusa pacote
 * incompleto (ACCESS_MANAGEMENT_BUNDLE); a tela marca/desmarca as três juntas.
 */
export const ACCESS_MANAGEMENT_CODES: readonly string[] = [PERMISSIONS.USERS, PERMISSIONS.ACCESS_PROFILES, PERMISSIONS.AUDIT_LOGS];

export function normalizeAccessBundle(previous: readonly string[], next: readonly string[]) {
  const before = ACCESS_MANAGEMENT_CODES.filter((code) => previous.includes(code)).length;
  const after = ACCESS_MANAGEMENT_CODES.filter((code) => next.includes(code)).length;
  if (after === 0 || after === ACCESS_MANAGEMENT_CODES.length) return [...next];
  const withoutBundle = next.filter((code) => !ACCESS_MANAGEMENT_CODES.includes(code));
  // Adicionou uma das três: concede o pacote; removeu uma: retira o pacote.
  return after > before ? [...withoutBundle, ...ACCESS_MANAGEMENT_CODES] : withoutBundle;
}
