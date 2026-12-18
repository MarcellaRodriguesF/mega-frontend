"use client";

import { useState } from "react";

import Drawer from "@/components/layout/Drawer/Drawer";
import Button from "@/components/ui/Button/Button";

import UnitForm from "../UnitForm/UnitForm";

import type { Unit } from "@/services/api/units/units.types";
import type { UnitFormData } from "@/features/units/schemas/unit-form.schema";

import styles from "./UnitDrawer.module.css";

export type UnitDrawerScope = "all" | "location";

interface UnitDrawerProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: UnitFormData) => void | Promise<void>;
  isLoading?: boolean;
  mode?: "create" | "edit";
  initialData?: Unit;
  scope?: UnitDrawerScope;
}

export default function UnitDrawer({
  open,
  onClose,
  onSubmit,
  isLoading = false,
  mode = "create",
  initialData,
  scope = "all",
}: UnitDrawerProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loading = isLoading || isSubmitting;
  const isEditing = mode === "edit";
  const isEditingLocation = isEditing && scope === "location";

  async function handleSubmit(data: UnitFormData) {
    try {
      setIsSubmitting(true);
      await onSubmit(data);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        isEditingLocation
          ? "Editar localização"
          : isEditing
            ? "Editar unidade"
            : "Nova unidade"
      }
      description={
        isEditingLocation
          ? "Atualize o endereço e as coordenadas da unidade."
          : isEditing
            ? "Atualize os dados cadastrais da unidade."
            : "Preencha os dados para cadastrar uma nova unidade."
      }
      footer={
        <div className={styles.actions}>
          <Button
            variant="secondary"
            text="Cancelar"
            onClick={onClose}
            disabled={loading}
          />

          <Button
            text={isEditing ? "Salvar alterações" : "Salvar unidade"}
            type="submit"
            form="unit-form"
            loading={loading}
          />
        </div>
      }
    >
      <UnitForm
        onSubmit={handleSubmit}
        isLoading={loading}
        initialData={initialData}
        scope={scope}
      />
    </Drawer>
  );
}
