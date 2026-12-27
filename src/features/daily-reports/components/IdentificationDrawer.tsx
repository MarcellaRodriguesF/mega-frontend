"use client";

import { useState } from "react";

import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import Drawer from "@/components/layout/Drawer/Drawer";
import type { DailyReportLinks } from "@/services/api/daily-reports/daily-reports.types";
import LinkFields from "./LinkFields";
import styles from "./DailyReport.module.css";

interface IdentificationDrawerProps {
  open: boolean;
  onClose: () => void;
  value: DailyReportLinks;
  /** Atividades do diário relacionadas a atividades planejadas da implantação atual. */
  plannedLinks: number;
  onSave: (value: DailyReportLinks, options: { clearPlannedLinks: boolean }) => void;
}

/**
 * Identificação do diário: obra/serviço (texto livre), cliente e implantação,
 * todos opcionais. Aplica no conteúdo local; o salvamento automático envia.
 */
export default function IdentificationDrawer({ open, onClose, value, plannedLinks, onSave }: IdentificationDrawerProps) {
  const [draft, setDraft] = useState<DailyReportLinks>(value);
  const implementationChanged = draft.implementationId !== value.implementationId;
  const clearPlannedLinks = implementationChanged && plannedLinks > 0;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Identificação do diário"
      description="Cliente, implantação e obra/serviço são opcionais e aparecem no cabeçalho e no PDF."
      footer={
        <>
          <Button variant="outline" text="Cancelar" onClick={onClose} />
          <Button
            text="Aplicar"
            onClick={() => {
              onSave({ ...draft, workName: draft.workName?.trim() || null }, { clearPlannedLinks });
              onClose();
            }}
          />
        </>
      }
    >
      <div className={styles.stack}>
        <Input
          id="identification-work-name"
          label="Obra / serviço"
          placeholder="Ex.: Manutenção CFTV e IoT — UFVs"
          helperText="Sem preenchimento, o diário usa o nome da implantação."
          maxLength={255}
          value={draft.workName ?? ""}
          onChange={(event) => setDraft((current) => ({ ...current, workName: event.target.value }))}
        />
        <LinkFields
          idPrefix="identification"
          enabled={open}
          currentImplementationId={value.implementationId}
          value={draft}
          onChange={(links, implementation) =>
            setDraft((current) => ({
              ...current,
              ...links,
              // Sugere o nome da implantação quando a obra/serviço ainda está vazia.
              workName: current.workName?.trim() ? current.workName : (implementation?.name ?? current.workName),
            }))
          }
        />
        {clearPlannedLinks ? (
          <p className={styles.muted} role="status">
            {plannedLinks} atividade(s) relacionada(s) ao planejamento da implantação anterior perderão esse vínculo. Os registros continuam no diário.
          </p>
        ) : null}
      </div>
    </Drawer>
  );
}
