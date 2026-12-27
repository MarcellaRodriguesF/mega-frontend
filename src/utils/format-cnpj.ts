/**
 * CNPJ numérico e alfanumérico (novos registros a partir de julho de 2026):
 * 12 caracteres alfanuméricos + 2 dígitos verificadores numéricos.
 * Mesmo cálculo do backend (src/shared/documents/cnpj.ts): ASCII − 48,
 * módulo 11, pesos 2 a 9 da direita para a esquerda.
 */

/** Remove a máscara e passa para maiúsculas; mantém letras só nas 12 primeiras posições. */
export function unformatCnpj(value?: string | null): string {
  const raw = (value ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  const body = raw.slice(0, 12);
  const digits = raw.slice(12).replace(/\D/g, "").slice(0, 2);
  return `${body}${digits}`;
}

export function formatCnpj(value?: string | null): string {
  const clean = unformatCnpj(value);
  if (!clean) return "";
  if (clean.length <= 2) return clean;
  if (clean.length <= 5) return `${clean.slice(0, 2)}.${clean.slice(2)}`;
  if (clean.length <= 8) return `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5)}`;
  if (clean.length <= 12) return `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5, 8)}/${clean.slice(8)}`;
  return `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5, 8)}/${clean.slice(8, 12)}-${clean.slice(12)}`;
}

function checkDigit(body: string) {
  let sum = 0;
  let weight = 2;
  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += (body.charCodeAt(index) - 48) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** 14 caracteres no formato do CNPJ (sem conferir os dígitos). */
export function hasCnpjShape(value?: string | null) {
  return /^[0-9A-Z]{12}[0-9]{2}$/.test(unformatCnpj(value));
}

export function isValidCnpj(value?: string | null) {
  const clean = unformatCnpj(value);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(clean)) return false;
  if (/^(.)\1{13}$/.test(clean)) return false;
  const first = checkDigit(clean.slice(0, 12));
  const second = checkDigit(`${clean.slice(0, 12)}${first}`);
  return clean.slice(12) === `${first}${second}`;
}
