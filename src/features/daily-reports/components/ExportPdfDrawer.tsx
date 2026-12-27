"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import { FilterDrawerGroup } from "@/components/ui/FilterDrawer/FilterDrawer";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Drawer from "@/components/layout/Drawer/Drawer";
import { useToast } from "@/contexts/ToastContext";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import { dailyReportErrorMessage } from "../daily-report-rules";
import LinkFields, { type LinkValue } from "./LinkFields";
import styles from "./DailyReport.module.css";

interface ExportPdfDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Pré-seleção (filtros aplicados na listagem ou aba da implantação). */
  initialLinks?: LinkValue;
  initialPeriod?: { from?: string; to?: string };
}

/**
 * Relatório consolidado (período) ou completo (cliente ou implantação, sem
 * período), no modelo documental da MEGA. Por padrão só entram diários aprovados.
 */
export default function ExportPdfDrawer({ open, onClose, initialLinks, initialPeriod }: ExportPdfDrawerProps) {
  const toast = useToast();
  const [links, setLinks] = useState<LinkValue>(initialLinks ?? { companyId: null, implementationId: null });
  const [mode, setMode] = useState<"period" | "full">("period");
  const [from, setFrom] = useState(initialPeriod?.from ?? "");
  const [to, setTo] = useState(initialPeriod?.to ?? "");
  const [scope, setScope] = useState<"approved" | "all">("approved");
  const [title, setTitle] = useState("");
  const invertedPeriod = Boolean(from && to && from > to);
  const missingPeriod = mode === "period" && (!from || !to);
  const missingTarget = mode === "full" && !links.companyId && !links.implementationId;

  const download = useMutation({
    mutationFn: () =>
      dailyReportsApi.downloadExportPdf({
        implementationId: links.implementationId ?? undefined,
        companyId: links.companyId ?? undefined,
        scope,
        from: mode === "period" ? from : undefined,
        to: mode === "period" ? to : undefined,
        title: title.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Relatório gerado.");
      onClose();
    },
    onError: (error) => toast.error(dailyReportErrorMessage(error, "Não foi possível gerar o relatório.")),
  });

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Gerar relatório em PDF"
      description="Capa, um registro por dia com equipe, atividades e fotos por local, e página de assinaturas."
      footer={
        <>
          <Button variant="outline" text="Cancelar" onClick={onClose} />
          <Button
            text="Gerar PDF"
            textLoading="Gerando..."
            loading={download.isPending}
            disabled={missingPeriod || invertedPeriod || missingTarget}
            onClick={() => download.mutate()}
          />
        </>
      }
    >
      <div className={styles.stack}>
        <Select
          id="export-mode"
          label="Tipo de relatório"
          placeholder={null}
          options={[
            { value: "period", label: "Consolidado de um período" },
            { value: "full", label: "Completo do cliente ou da implantação" },
          ]}
          value={mode}
          onChange={(event) => setMode(event.target.value as "period" | "full")}
        />
        {mode === "period" ? (
          <FilterDrawerGroup legend="Período">
            <DatePicker label="De" required value={from} invalid={invertedPeriod} onChange={setFrom} />
            <DatePicker
              label="Até"
              required
              value={to}
              error={invertedPeriod ? "A data final deve ser posterior à inicial." : undefined}
              onChange={setTo}
            />
          </FilterDrawerGroup>
        ) : null}
        <LinkFields idPrefix="export" enabled={open} value={links} onChange={(value) => setLinks(value)} />
        {missingTarget ? <p className={styles.muted}>Selecione o cliente ou a implantação para o relatório completo.</p> : null}
        <Select
          id="export-scope"
          label="Diários incluídos"
          placeholder={null}
          options={[
            { value: "approved", label: "Somente aprovados (recomendado para o cliente)" },
            { value: "all", label: "Todos, inclusive em preenchimento e em análise" },
          ]}
          value={scope}
          onChange={(event) => setScope(event.target.value as "approved" | "all")}
        />
        <Input
          id="export-title"
          label="Identificação do serviço ou contrato (capa)"
          placeholder="Padrão: obra/serviço ou implantação"
          helperText="Ex.: Manutenção de sistemas de segurança eletrônica (CFTV) e automação IoT-SCADA"
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <p className={styles.muted}>Para um único dia, use “Baixar PDF” dentro do próprio diário.</p>
      </div>
    </Drawer>
  );
}
