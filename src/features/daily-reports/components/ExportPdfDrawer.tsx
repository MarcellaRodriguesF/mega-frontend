"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Drawer from "@/components/layout/Drawer/Drawer";
import { useToast } from "@/contexts/ToastContext";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import { dailyReportErrorMessage } from "../daily-report-rules";
import styles from "./DailyReport.module.css";

interface ExportPdfDrawerProps {
  open: boolean;
  onClose: () => void;
  implementationId?: string;
}

/**
 * Relatório consolidado (período) ou completo da obra (sem período), no modelo
 * documental da MEGA. Por padrão só entram diários aprovados (envio ao cliente).
 */
export default function ExportPdfDrawer({ open, onClose, implementationId }: ExportPdfDrawerProps) {
  const toast = useToast();
  const [selected, setSelected] = useState(implementationId ?? "");
  const [mode, setMode] = useState<"period" | "full">("period");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [scope, setScope] = useState<"approved" | "all">("approved");
  const [title, setTitle] = useState("");
  const implementationsQuery = useQuery({
    queryKey: ["daily-report-implementations"],
    queryFn: async () => (await dailyReportsApi.catalogImplementations()).data,
    enabled: open,
  });
  const options = (implementationsQuery.data ?? []).filter((item) => item.dailyReportCount > 0).map((item) => ({ value: item.id, label: item.name }));
  const target = implementationId ?? selected;
  const invalidPeriod = mode === "period" && (!from || !to || from > to);

  const download = useMutation({
    mutationFn: () =>
      dailyReportsApi.downloadExportPdf({
        implementationId: target,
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
          <Button text="Gerar PDF" textLoading="Gerando..." loading={download.isPending} disabled={!target || invalidPeriod} onClick={() => download.mutate()} />
        </>
      }
    >
      <div className={styles.stack}>
        {!implementationId ? (
          <Select id="export-implementation" label="Obra" required placeholder="Selecione a obra" options={options} value={selected} onChange={(event) => setSelected(event.target.value)} />
        ) : null}
        <Select
          id="export-mode"
          label="Tipo de relatório"
          placeholder={null}
          options={[
            { value: "period", label: "Consolidado de um período" },
            { value: "full", label: "Completo da obra" },
          ]}
          value={mode}
          onChange={(event) => setMode(event.target.value as "period" | "full")}
        />
        {mode === "period" ? (
          <div className={styles.grid2}>
            <Input id="export-from" label="De" type="date" required value={from} onChange={(event) => setFrom(event.target.value)} />
            <Input id="export-to" label="Até" type="date" required value={to} error={from && to && from > to ? "A data final deve ser posterior à inicial." : undefined} onChange={(event) => setTo(event.target.value)} />
          </div>
        ) : null}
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
          placeholder="Padrão: nome da obra"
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
