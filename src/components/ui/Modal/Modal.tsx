"use client";

import { useEffect } from "react";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import styles from "./Modal.module.css";

interface ModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  variant: "danger" | "info";
  isLoading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function Modal({
  open,
  title,
  description,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  variant,
  isLoading = false,
  onConfirm,
  onClose,
}: ModalProps) {
  const dialogRef = useDialogFocus<HTMLDivElement>(open);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isLoading) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isLoading, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isLoading) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={styles.modal}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        aria-describedby="modal-description"
      >
        <button
          type="button"
          className={styles.closeButton}
          onClick={onClose}
          disabled={isLoading}
          aria-label="Fechar modal"
        >
          ×
        </button>

        <div
          className={`${styles.iconWrapper} ${
            variant === "danger" ? styles.dangerIcon : styles.infoIcon
          }`}
        >
          {variant === "danger" ? "!" : "?"}
        </div>

        <h2 id="modal-title" className={styles.title}>
          {title}
        </h2>

        <p id="modal-description" className={styles.description}>
          {description}
        </p>

        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.confirmButton} ${
              variant === "danger"
                ? styles.confirmButtonDanger
                : styles.confirmButtonInfo
            }`}
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? "Aguarde..." : confirmText}
          </button>

          <button
            type="button"
            className={styles.cancelButton}
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelText}
          </button>
        </div>
      </div>
    </div>
  );
}
