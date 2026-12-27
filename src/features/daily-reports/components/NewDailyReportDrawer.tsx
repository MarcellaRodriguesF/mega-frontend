"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Drawer from "@/components/layout/Drawer/Drawer";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api/api-client";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import { dailyReportErrorMessage, todayIso } from "../daily-report-rules";
import styles from "./DailyReport.module.css";

interface NewDailyReportDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Obra já definida (aba da implantação). */
  implementationId?: string;
}

/** Abertura do diário: obra + data (hoje por padrão). O número é gerado pelo servidor. */
export default function NewDailyReportDrawer({ open, onClose, implementationId }: NewDailyReportDrawerProps) {
  const router = useRouter();
  const toast = useToast();
  const [selected, setSelected] = useState(implementationId ?? "");
  const [reportDate, setReportDate] = useState(todayIso());
  const [copyLabor, setCopyLabor] = useState(true);
  const implementationsQuery = useQuery({
    queryKey: ["daily-report-implementations"],
    queryFn: async () => (await dailyReportsApi.catalogImplementations()).data,
    enabled: open,
  });
  const options = (implementationsQuery.data ?? [])
    .filter((item) => item.canOpenDailyReport)
    .map((item) => ({ value: item.id, label: item.companyName ? `${item.name} — ${item.companyName}` : item.name }));
  const target = implementationId ?? selected;
  const blocked = implementationId ? implementationsQuery.data?.find((item) => item.id === implementationId && !item.canOpenDailyReport) : null;

  const create = useMutation({
    mutationFn: () => dailyReportsApi.create({ implementationId: target, reportDate, copyLaborFromPrevious: copyLabor }),
    onSuccess: (response) => {
      toast.success(`Diário nº ${response.data.number} aberto.`);
      onClose();
      router.push(`/daily-reports/${response.data.id}`);
    },
    onError: (error) => {
      const existing = error instanceof ApiError && error.code === "DAILY_REPORT_DATE_TAKEN" ? error.details?.find((item) => item.field === "existingId")?.message : null;
      if (existing) {
        toast.error(`${error instanceof Error ? error.message : ""} Abrindo o diário existente.`);
        onClose();
        router.push(`/daily-reports/${existing}`);
        return;
      }
      toast.error(dailyReportErrorMessage(error, "Não foi possível abrir o diário."));
    },
  });

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Abrir diário de obra"
      description="Abra o diário no início do expediente e preencha ao longo do dia. Tudo é salvo automaticamente."
      footer={
        <>
          <Button variant="outline" text="Cancelar" onClick={onClose} />
          <Button text="Abrir diário" textLoading="Abrindo..." loading={create.isPending} disabled={!target || !reportDate || Boolean(blocked)} onClick={() => create.mutate()} />
        </>
      }
    >
      <div className={styles.stack}>
        {!implementationId ? (
          <Select
            id="new-report-implementation"
            label="Obra (implantação)"
            required
            placeholder={implementationsQuery.isLoading ? "Carregando obras..." : "Selecione a obra"}
            options={options}
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
          />
        ) : null}
        {blocked ? <p className={styles.muted}>Esta obra não aceita diários no estado atual (aguardando recebimento ou encerrada).</p> : null}
        <Input id="new-report-date" label="Data do diário" type="date" required max={todayIso()} value={reportDate} onChange={(event) => setReportDate(event.target.value)} />
        <label className={styles.toggle}>
          <input type="checkbox" checked={copyLabor} onChange={(event) => setCopyLabor(event.target.checked)} />
          Copiar a mão de obra do último diário desta obra
        </label>
        {!options.length && !implementationsQuery.isLoading && !implementationId ? (
          <p className={styles.muted}>Nenhuma obra em andamento disponível. O diário só pode ser aberto depois do recebimento da implantação.</p>
        ) : null}
      </div>
    </Drawer>
  );
}
