"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle, DownloadSimple, WarningCircle } from "@phosphor-icons/react";

import Drawer from "@/components/layout/Drawer/Drawer";
import Button from "@/components/ui/Button/Button";
import FileUpload from "@/components/ui/FileUpload/FileUpload.tsx";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api/api-client";
import { getApiErrorMessage } from "@/services/api/error-messages";
import { implementationsApi } from "@/services/api/implementations/implementations.api";
import type { ScheduleImportPreview, ScheduleImportRow } from "@/services/api/implementations/implementations.types";
import { parseScheduleCsv, type ScheduleImportIssue } from "../../utils/schedule-import";
import styles from "./ScheduleImport.module.css";

const FIELD_LABELS: Record<string, string> = {
  file: "Arquivo",
  key: "key",
  name: "Nome",
  stage_name: "Etapa",
  start_date: "Início",
  end_date: "Término",
  predecessors: "Predecessoras",
  executor_emails: "Executores",
  supervisor_email: "Supervisor",
};

function apiMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? getApiErrorMessage(error.code, error.message) : fallback;
}

/**
 * Importação de cronograma em drawer (mesmo padrão do drawer de documentos).
 * O fluxo não mudou: o CSV é lido no navegador, a API valida todas as linhas,
 * relações, dependências e pessoas na prévia, e a gravação é uma transação
 * única — nada é salvo se houver qualquer erro.
 */
export default function ScheduleImportDrawer({
  implementationId,
  open,
  onClose,
}: {
  implementationId: string;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ScheduleImportRow[]>([]);
  const [issues, setIssues] = useState<ScheduleImportIssue[]>([]);
  const [preview, setPreview] = useState<ScheduleImportPreview | null>(null);
  const [loading, setLoading] = useState(false);

  function reset() {
    setFile(null);
    setRows([]);
    setIssues([]);
    setPreview(null);
  }

  function close() {
    if (loading) return;
    reset();
    onClose();
  }

  async function selectFile(selected: File | null) {
    setPreview(null);
    setRows([]);
    setIssues([]);
    setFile(selected);
    if (!selected) return;
    if (!selected.name.toLocaleLowerCase().endsWith(".csv")) {
      setIssues([{ row: 0, field: "file", message: "Nesta versão, selecione um arquivo CSV UTF-8." }]);
      return;
    }
    if (selected.size > 2 * 1024 * 1024) {
      setIssues([{ row: 0, field: "file", message: "O arquivo deve ter no máximo 2 MB." }]);
      return;
    }
    try {
      const parsed = parseScheduleCsv(await selected.text());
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
      toast.error(apiMessage(error, "Não foi possível validar o cronograma."));
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    try {
      setLoading(true);
      const result = await implementationsApi.importSchedule(implementationId, rows);
      toast.success(`${result.data.activitiesCreated} atividades importadas; ${result.data.stagesCreated} etapas criadas.`);
      await queryClient.invalidateQueries({ queryKey: ["implementation", implementationId] });
      await queryClient.invalidateQueries({ queryKey: ["implementation-events", implementationId] });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      await queryClient.invalidateQueries({ queryKey: ["activities"] });
      reset();
      onClose();
    } catch (error) {
      toast.error(apiMessage(error, "A importação falhou; nenhuma alteração foi salva."));
    } finally {
      setLoading(false);
    }
  }

  const canValidate = rows.length > 0 && !(issues.length > 0 && !preview);

  return (
    <Drawer
      open={open}
      onClose={close}
      title="Importar cronograma"
      description="Carregue um CSV, confira a prévia e só então importe. Nada é gravado até a confirmação."
      footer={
        <>
          <Button variant="secondary" text="Cancelar" disabled={loading} onClick={close} />
          {preview?.valid ? (
            <Button text="Importar cronograma" loading={loading} textLoading="Importando..." disabled={loading} onClick={() => void save()} />
          ) : (
            <Button
              text="Validar prévia"
              loading={loading}
              textLoading="Validando..."
              disabled={loading || !canValidate}
              onClick={() => void validate()}
            />
          )}
        </>
      }
    >
      <div className={styles.body}>
        <ol className={styles.steps}>
          <li>Baixe o modelo e preencha uma atividade por linha.</li>
          <li>Selecione o arquivo e valide a prévia.</li>
          <li>Sem problemas, confirme a importação: tudo é gravado de uma vez.</li>
        </ol>
        <a className={styles.template} href="/templates/implementation-schedule.csv" download>
          <DownloadSimple size={16} aria-hidden="true" /> Baixar modelo CSV
        </a>

        <FileUpload
          label="Arquivo CSV"
          file={file}
          onChange={(selected) => void selectFile(selected)}
          accept=".csv,text/csv"
          required
          disabled={loading}
          helperText="CSV UTF-8, até 2 MB."
        />
        {file && rows.length ? <p className={styles.meta}>{rows.length} {rows.length === 1 ? "linha lida" : "linhas lidas"}.</p> : null}

        {issues.length ? (
          <div className={styles.issues} role="alert">
            <strong>
              <WarningCircle size={18} aria-hidden="true" /> {issues.length} {issues.length === 1 ? "problema para corrigir" : "problemas para corrigir"}
            </strong>
            <ul>
              {issues.map((issue, index) => (
                <li key={`${issue.row}-${issue.field}-${index}`}>
                  {issue.row ? <span className={styles.issueRow}>Linha {issue.row}</span> : null}
                  <span className={styles.issueField}>{FIELD_LABELS[issue.field] ?? issue.field}</span>
                  {issue.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {preview?.valid ? (
          <div className={styles.success} role="status">
            <strong>
              <CheckCircle size={18} aria-hidden="true" /> {preview.rowsChecked} {preview.rowsChecked === 1 ? "atividade válida" : "atividades válidas"}
            </strong>
            <span>Nenhuma etapa, atividade ou atribuição foi gravada ainda. Confirme para importar tudo de uma vez.</span>
          </div>
        ) : null}

        <details className={styles.columns}>
          <summary>Colunas do arquivo</summary>
          <p>
            key, name, description, stage_name, stage_start_date, stage_end_date, start_date, end_date, predecessors,
            executor_emails, supervisor_email. Separe predecessoras e e-mails com ponto e vírgula; datas usam AAAA-MM-DD.
            Dependências apontam para a coluna key. Executores são localizados pelo e-mail cadastrado.
          </p>
        </details>
      </div>
    </Drawer>
  );
}
