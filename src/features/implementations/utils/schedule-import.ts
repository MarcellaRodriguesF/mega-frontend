export interface ScheduleImportRow {
  key: string;
  name: string;
  description: string | null;
  stageName: string | null;
  stageStartAt?: string | null;
  stageEndAt?: string | null;
  startAt: string | null;
  endAt: string | null;
  predecessors: string[];
  executorEmails: string[];
  supervisorEmail?: string | null;
}

export interface ScheduleImportIssue { row: number; field: string; message: string; }

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]!;
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') { cell += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell.length === 0) quoted = true;
    else if (char === ",") { row.push(cell.trim()); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some((item) => item !== "")) rows.push(row);
      row = []; cell = "";
    } else cell += char;
  }
  if (quoted) throw new Error("O CSV contém um campo de texto sem aspas de fechamento.");
  row.push(cell.trim());
  if (row.some((item) => item !== "")) rows.push(row);
  return rows;
}

const splitList = (value: string | undefined) => value ? value.split(/[;|]/).map((item) => item.trim()).filter(Boolean) : [];

export function parseScheduleCsv(text: string): { rows: ScheduleImportRow[]; issues: ScheduleImportIssue[] } {
  const raw = parseCsv(text);
  if (!raw.length) return { rows: [], issues: [{ row: 1, field: "header", message: "O arquivo não contém linhas." }] };
  const headers = raw[0]!.map((item) => item.trim().toLocaleLowerCase().replaceAll(" ", "_"));
  const duplicateHeaders = headers.filter((header, index) => headers.indexOf(header) !== index);
  if (duplicateHeaders.length) return { rows: [], issues: [{ row: 1, field: "header", message: `Cabeçalhos duplicados: ${[...new Set(duplicateHeaders)].join(", ")}.` }] };
  const required = ["key", "name", "start_date", "end_date"];
  const missing = required.filter((header) => !headers.includes(header));
  if (missing.length) return { rows: [], issues: [{ row: 1, field: "header", message: `Cabeçalho obrigatório ausente: ${missing.join(", ")}.` }] };
  const issues: ScheduleImportIssue[] = [];
  const rows = raw.slice(1).map((cells, index) => {
    const values = Object.fromEntries(headers.map((header, column) => [header, cells[column] ?? ""]));
    const key = values.key ?? "";
    const name = values.name ?? "";
    if (!key) issues.push({ row: index + 2, field: "key", message: "Informe uma chave única para a atividade." });
    if (!name) issues.push({ row: index + 2, field: "name", message: "Informe o nome da atividade." });
    const optionalDate = (field: string) => values[field] || null;
    return {
      key, name, description: values.description || null,
      stageName: values.stage_name || null,
      stageStartAt: optionalDate("stage_start_date"), stageEndAt: optionalDate("stage_end_date"),
      startAt: optionalDate("start_date"), endAt: optionalDate("end_date"),
      predecessors: splitList(values.predecessors), executorEmails: splitList(values.executor_emails),
      supervisorEmail: values.supervisor_email || null,
    } satisfies ScheduleImportRow;
  });
  if (!rows.length) issues.push({ row: 1, field: "rows", message: "Adicione ao menos uma atividade após o cabeçalho." });
  const keyRows = new Map<string, number>();
  rows.forEach((item, index) => {
    if (keyRows.has(item.key)) issues.push({ row: index + 2, field: "key", message: `Chave duplicada (linha ${keyRows.get(item.key)}).` });
    else keyRows.set(item.key, index + 2);
    for (const [field, value] of [["start_date", item.startAt], ["end_date", item.endAt], ["stage_start_date", item.stageStartAt ?? null], ["stage_end_date", item.stageEndAt ?? null]] as const) {
      if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value)) issues.push({ row: index + 2, field, message: "Use uma data válida no formato AAAA-MM-DD." });
    }
    if (item.startAt && item.endAt && item.endAt < item.startAt) issues.push({ row: index + 2, field: "end_date", message: "A data final não pode anteceder a inicial." });
    if (Boolean(item.startAt) !== Boolean(item.endAt)) issues.push({ row: index + 2, field: "start_date/end_date", message: "Preencha as duas datas previstas ou deixe ambas vazias." });
    else if (!item.startAt || !item.endAt) issues.push({ row: index + 2, field: "start_date/end_date", message: "Informe o intervalo previsto da atividade." });
    if (!item.stageName && (item.stageStartAt || item.stageEndAt)) issues.push({ row: index + 2, field: "stage_name", message: "Informe o nome da etapa para associar datas de etapa." });
    if (item.stageStartAt && item.stageEndAt && item.stageEndAt < item.stageStartAt) issues.push({ row: index + 2, field: "stage_end_date", message: "A data final da etapa não pode anteceder a inicial." });
    if (Boolean(item.stageStartAt) !== Boolean(item.stageEndAt)) issues.push({ row: index + 2, field: "stage_start_date/stage_end_date", message: "Preencha as duas datas da etapa ou deixe ambas vazias." });
  });
  rows.forEach((item, index) => item.predecessors.forEach((key) => {
    if (!keyRows.has(key)) issues.push({ row: index + 2, field: "predecessors", message: `Predecessora “${key}” não encontrada.` });
    else if (item.key === key) issues.push({ row: index + 2, field: "predecessors", message: "Uma atividade não pode depender de si mesma." });
  }));
  if (rows.length > 500) issues.push({ row: 0, field: "rows", message: "O limite é 500 atividades por importação." });
  return { rows, issues };
}
