import type { CellValue, ValueFormat } from "@/services/api/reports/reports.types";

const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Mesma formatação do PDF dos relatórios (reports.pdf.ts no backend). */
export function formatReportValue(value: CellValue | undefined, format: ValueFormat = "text"): string {
  if (value === null || value === undefined || value === "") return "—";
  switch (format) {
    case "number":
      return typeof value === "number" ? numberFormat.format(value) : String(value);
    case "percent":
      return typeof value === "number" ? `${numberFormat.format(value)}%` : String(value);
    case "hours":
      return typeof value === "number" ? `${numberFormat.format(value)} h` : String(value);
    case "days":
      return typeof value === "number" ? `${numberFormat.format(value)} ${value === 1 ? "dia" : "dias"}` : String(value);
    case "date":
      return typeof value === "string" ? `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}` : String(value);
    case "datetime":
      return typeof value === "string"
        ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(value))
        : String(value);
    default:
      return String(value);
  }
}
