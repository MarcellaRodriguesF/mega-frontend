"use client";

import { useState } from "react";

import Button from "@/components/ui/Button/Button";
import Textarea from "@/components/ui/Textarea/Textarea";
import Drawer from "@/components/layout/Drawer/Drawer";

interface ReasonDrawerProps {
  open: boolean;
  title: string;
  description: string;
  label: string;
  confirmText: string;
  loading: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

/** Justificativa obrigatória (reprovação e retificação), mínimo de 5 caracteres como no backend. */
export default function ReasonDrawer({ open, title, description, label, confirmText, loading, onClose, onConfirm }: ReasonDrawerProps) {
  const [reason, setReason] = useState("");
  const valid = reason.trim().length >= 5;
  const close = () => {
    setReason("");
    onClose();
  };
  return (
    <Drawer
      open={open}
      onClose={close}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" text="Cancelar" onClick={close} />
          <Button text={confirmText} loading={loading} disabled={!valid} onClick={() => onConfirm(reason.trim())} />
        </>
      }
    >
      <Textarea
        id="reason"
        label={label}
        rows={5}
        maxLength={2000}
        required
        value={reason}
        error={reason && !valid ? "Descreva a justificativa (mínimo de 5 caracteres)." : undefined}
        onChange={(event) => setReason(event.target.value)}
      />
    </Drawer>
  );
}
