/** Colunas DATE (datas planejadas) chegam como meia-noite UTC: formatar sem deslocar o dia. */
export function formatPlannedDay(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" }).format(date);
}

/** Instantes (início/conclusão real, eventos) no fuso local do navegador. */
export function formatDateTime(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

export function formatPlannedPeriod(
  start: string | null | undefined,
  end: string | null | undefined,
  durationDays: number | null | undefined,
) {
  const from = formatPlannedDay(start);
  const to = formatPlannedDay(end);
  if (!from && !to) return "Sem datas planejadas";
  const range = from === to ? from : `${from ?? "—"} a ${to ?? "—"}`;
  return durationDays ? `${range} · ${durationDays} ${durationDays === 1 ? "dia" : "dias"}` : range;
}

export function summarize(text: string | null | undefined, max = 90) {
  if (!text) return null;
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}
