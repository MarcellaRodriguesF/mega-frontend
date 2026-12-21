/**
 * Datas de calendário do DatePicker. O valor trafega sempre como texto
 * "AAAA-MM-DD" (o mesmo formato do `<input type="date">` e da API): nenhuma
 * conversão por fuso horário acontece aqui. A exibição é DD/MM/AAAA.
 */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const DISPLAY = /^(\d{2})\/(\d{2})\/(\d{4})$/;

export interface CalendarCell {
  iso: string;
  day: number;
  inMonth: boolean;
}

function pad(value: number, size = 2) {
  return String(value).padStart(size, "0");
}

function daysInMonth(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function toIso(year: number, monthIndex: number, day: number) {
  return `${pad(year, 4)}-${pad(monthIndex + 1)}-${pad(day)}`;
}

/** Data de calendário válida (rejeita 31/02, mês 13 etc.). */
export function isValidIso(value: string) {
  const match = ISO.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month - 1);
}

export function parseIso(value: string) {
  const match = ISO.exec(value);
  return match ? { year: Number(match[1]), monthIndex: Number(match[2]) - 1, day: Number(match[3]) } : null;
}

export function isoToDisplay(value: string | null | undefined) {
  if (!value || !isValidIso(value.slice(0, 10))) return "";
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

/** "DD/MM/AAAA" completo e válido -> "AAAA-MM-DD"; caso contrário, null. */
export function displayToIso(text: string) {
  const match = DISPLAY.exec(text.trim());
  if (!match) return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return isValidIso(iso) ? iso : null;
}

/** Máscara de digitação: mantém só dígitos e insere as barras. */
export function maskDisplay(text: string) {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** Hoje no relógio local do usuário (mesma referência do restante da interface). */
export function todayIso(now: Date = new Date()) {
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDays(iso: string, days: number) {
  const parsed = parseIso(iso);
  if (!parsed) return iso;
  const date = new Date(Date.UTC(parsed.year, parsed.monthIndex, parsed.day + days));
  return toIso(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** Mesmo dia em outro mês; ajusta para o último dia quando não existe (31 -> 30). */
export function addMonths(iso: string, months: number) {
  const parsed = parseIso(iso);
  if (!parsed) return iso;
  const target = new Date(Date.UTC(parsed.year, parsed.monthIndex + months, 1));
  const year = target.getUTCFullYear();
  const monthIndex = target.getUTCMonth();
  return toIso(year, monthIndex, Math.min(parsed.day, daysInMonth(year, monthIndex)));
}

/** Seis semanas (domingo a sábado) cobrindo o mês. */
export function monthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const start = Date.UTC(year, monthIndex, 1 - firstWeekday);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start + index * 86_400_000);
    return {
      iso: toIso(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
      day: date.getUTCDate(),
      inMonth: date.getUTCMonth() === monthIndex,
    };
  });
}

/** Comparação lexicográfica é segura no formato AAAA-MM-DD. */
export function isOutOfRange(iso: string, min?: string, max?: string) {
  return Boolean((min && iso < min.slice(0, 10)) || (max && iso > max.slice(0, 10)));
}

export const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export const WEEKDAY_SHORT = ["D", "S", "T", "Q", "Q", "S", "S"];
export const WEEKDAY_LONG = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

export function longDateLabel(iso: string) {
  const parsed = parseIso(iso);
  if (!parsed) return iso;
  const weekday = new Date(Date.UTC(parsed.year, parsed.monthIndex, parsed.day)).getUTCDay();
  return `${WEEKDAY_LONG[weekday]}, ${parsed.day} de ${MONTH_NAMES[parsed.monthIndex].toLowerCase()} de ${parsed.year}`;
}
