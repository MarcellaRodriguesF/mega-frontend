"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import Button from "@/components/ui/Button/Button";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import { todayIso } from "@/components/ui/DatePicker/date-utils";
import Drawer from "@/components/layout/Drawer/Drawer";
import { useToast } from "@/contexts/ToastContext";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import { dailyReportErrorMessage, formatDate } from "../daily-report-rules";
import LinkFields, { type LinkValue } from "./LinkFields";
import styles from "./DailyReport.module.css";

interface NewDailyReportDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Vínculos já conhecidos (ex.: aba Diário de Obra da implantação). */
  initialLinks?: LinkValue;
}

const NO_LINKS: LinkValue = { companyId: null, implementationId: null };

/**
 * Abertura do diário: data e, opcionalmente, cliente e implantação.
 * O número é gerado pelo servidor (sequência única geral).
 */
export default function NewDailyReportDrawer({ open, onClose, initialLinks = NO_LINKS }: NewDailyReportDrawerProps) {
  const router = useRouter();
  const toast = useToast();
  const [reportDate, setReportDate] = useState(todayIso);
  const [links, setLinks] = useState<LinkValue>(initialLinks);
  const [copyLabor, setCopyLabor] = useState(true);
  const today = todayIso();
  const futureDate = Boolean(reportDate) && reportDate > today;

  // Só oferece a cópia quando existe diário anterior da mesma obra com equipe.
  const previousQuery = useQuery({
    queryKey: ["daily-report-previous-labor", links.implementationId, links.companyId],
    queryFn: async () => (await dailyReportsApi.previousLabor(links)).data,
    enabled: open,
  });
  const previous = previousQuery.data ?? null;

  const close = () => {
    setReportDate(todayIso());
    setLinks(initialLinks);
    setCopyLabor(true);
    onClose();
  };

  const create = useMutation({
    mutationFn: () =>
      dailyReportsApi.create({
        reportDate,
        companyId: links.companyId,
        implementationId: links.implementationId,
        workName: null,
        copyLaborFromPrevious: Boolean(previous) && copyLabor,
      }),
    onSuccess: (response) => {
      toast.success(`Diário nº ${response.data.number} aberto.`);
      close();
      router.push(`/daily-reports/${response.data.id}`);
    },
    onError: (error) => toast.error(dailyReportErrorMessage(error, "Não foi possível abrir o diário.")),
  });

  return (
    <Drawer
      open={open}
      onClose={close}
      title="Novo diário de obra"
      description="Abra o diário no início do expediente e preencha ao longo do dia. Tudo é salvo automaticamente."
      footer={
        <>
          <Button variant="outline" text="Cancelar" onClick={close} />
          <Button
            text="Abrir diário"
            textLoading="Abrindo..."
            loading={create.isPending}
            disabled={!reportDate || futureDate}
            onClick={() => create.mutate()}
          />
        </>
      }
    >
      <div className={styles.stack}>
        <DatePicker
          label="Data do diário"
          required
          showToday
          max={today}
          value={reportDate}
          error={futureDate ? "O diário registra o que foi executado: use hoje ou uma data anterior." : undefined}
          onChange={setReportDate}
        />
        <LinkFields idPrefix="new-report" enabled={open} value={links} onChange={(value) => setLinks(value)} />
        {previous ? (
          <CheckBoxInput
            id="new-report-copy-labor"
            label={`Copiar a mão de obra do diário nº ${previous.number} (${formatDate(previous.reportDate)})`}
            helperText={`${previous.workers} profissional(is) em ${previous.rows} linha(s). Você pode ajustar depois.`}
            checked={copyLabor}
            onChange={(event) => setCopyLabor(event.target.checked)}
          />
        ) : null}
      </div>
    </Drawer>
  );
}
