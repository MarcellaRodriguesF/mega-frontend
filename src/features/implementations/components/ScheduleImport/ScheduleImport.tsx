"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Button from "@/components/ui/Button/Button";
import { useToast } from "@/contexts/ToastContext";
import { implementationsApi } from "@/services/api/implementations/implementations.api";
import type { ScheduleImportPreview, ScheduleImportRow } from "@/services/api/implementations/implementations.types";
import { parseScheduleCsv, type ScheduleImportIssue } from "../../utils/schedule-import";
import styles from "./ScheduleImport.module.css";

export default function ScheduleImport({ implementationId, canManage }: { implementationId: string; canManage: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ScheduleImportRow[]>([]);
  const [issues, setIssues] = useState<ScheduleImportIssue[]>([]);
  const [preview, setPreview] = useState<ScheduleImportPreview | null>(null);
  const [loading, setLoading] = useState(false);

  async function selectFile(file?: File) {
    setPreview(null);
    setRows([]);
    setIssues([]);
    setFileName(file?.name ?? "");
    if (!file) return;
    if (!file.name.toLocaleLowerCase().endsWith(".csv")) {
      setIssues([{ row: 0, field: "file", message: "Nesta versão, selecione um arquivo CSV UTF-8." }]);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setIssues([{ row: 0, field: "file", message: "O arquivo deve ter no máximo 2 MB." }]);
      return;
    }
    try {
      const parsed = parseScheduleCsv(await file.text());
      setRows(parsed.rows);
      setIssues(parsed.issues);
    } catch (error) {
      setIssues([{ row: 0, field: "file", message: error instanceof Error ? error.message : "Não foi possível ler o CSV." }]);
    }
  }

  async function validate() {
    try {
      setLoading(true);
      const result = await implementationsApi.previewScheduleImport(implementationId, rows);
      setPreview(result.data);
      setIssues(result.data.issues);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível validar o cronograma.");
    } finally { setLoading(false); }
  }

  async function save() {
    try {
      setLoading(true);
      const result = await implementationsApi.importSchedule(implementationId, rows);
      setPreview(null);
      setRows([]);
      setFileName("");
      toast.success(`${result.data.activitiesCreated} atividades importadas; ${result.data.stagesCreated} etapas criadas.`);
      await queryClient.invalidateQueries({ queryKey: ["implementation", implementationId] });
      await queryClient.invalidateQueries({ queryKey: ["implementation-events", implementationId] });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      await queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "A importação falhou; nenhuma alteração foi salva.");
    } finally { setLoading(false); }
  }

  if (!canManage) return null;

  return <section className={styles.panel} aria-label="Importar cronograma CSV">
    <div className={styles.heading}><div><h3>Importar cronograma CSV</h3><p>Carregue, confira as linhas e só então salve. A API valida todas as relações e grava em uma transação.</p></div><a href="/templates/implementation-schedule.csv" download>Baixar modelo CSV</a></div>
    <div className={styles.controls}>
      <input type="file" accept=".csv,text/csv" aria-label="Arquivo CSV do cronograma" onChange={(event) => void selectFile(event.target.files?.[0])} />
      {fileName ? <span>{fileName} · {rows.length} linhas</span> : null}
      <Button variant="outline" text={loading ? "Validando..." : "Validar prévia"} disabled={loading || !rows.length || (issues.length > 0 && !preview)} onClick={() => void validate()} />
      {preview?.valid ? <Button text={loading ? "Importando..." : "Importar cronograma"} disabled={loading} onClick={() => void save()} /> : null}
    </div>
    {issues.length ? <div className={styles.issues} role="alert"><strong>{issues.length} problema(s) para corrigir</strong><ul>{issues.map((issue, index) => <li key={`${issue.row}-${issue.field}-${index}`}>{issue.row ? `Linha ${issue.row} · ` : ""}{issue.field}: {issue.message}</li>)}</ul></div> : null}
    {preview?.valid ? <div className={styles.success} role="status"><strong>{preview.rowsChecked} atividades válidas</strong><span>Nenhuma etapa, atividade ou atribuição foi gravada ainda. Confirme para importar tudo de uma vez.</span></div> : null}
    <p className={styles.hint}>Colunas: key, name, description, stage_name, stage_start_date, stage_end_date, start_date, end_date, predecessors, executor_emails, supervisor_email. Separe predecessoras e e-mails com ponto e vírgula; datas usam AAAA-MM-DD. Dependências apontam para a coluna key. Executores são localizados pelo e-mail cadastrado.</p>
  </section>;
}
