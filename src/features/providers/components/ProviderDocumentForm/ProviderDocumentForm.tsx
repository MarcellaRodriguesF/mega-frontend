"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import FormSection from "@/components/ui/FormSection/FormSection";
import Input from "@/components/ui/Input/Input";
import Textarea from "@/components/ui/Textarea/Textarea";
import Select, { type SelectOption } from "@/components/ui/Select/Select";

import {
  createProviderDocumentFormSchema,
  providerDocumentDefaultValues,
  PROVIDER_DOCUMENT_ACCEPT,
  NO_DOCUMENT_UNIT,
  type ProviderDocumentFormData,
  type ProviderDocumentFormInput,
} from "@/features/providers/schemas/provider-document.schema";

import styles from "./ProviderDocumentForm.module.css";
import FileUpload from "@/components/ui/FileUpload/FileUpload.tsx";
import { submitWithApiErrors } from "@/services/api/error-messages";

interface ProviderDocumentFormProps {
  onSubmit: (data: ProviderDocumentFormData) => void | Promise<void>;
  isLoading?: boolean;
  initialData?: ProviderDocumentFormInput;
  requireFile?: boolean;
  currentFileName?: string;
  unitOptions?: SelectOption[];
  /**
   * Quando informado, o "tipo" vira uma categoria obrigatória escolhida nesta
   * lista (ex.: documentos de implantação). Sem ele, é texto livre opcional.
   */
  categoryOptions?: SelectOption[];
  /** Observações existem em documentos de empresa/unidade/provedor. */
  showObservations?: boolean;
  nameRequired?: boolean;
  /** Oculta o arquivo (edição só de metadados). */
  showFile?: boolean;
}

export default function ProviderDocumentForm({
  onSubmit,
  isLoading = false,
  initialData,
  requireFile = true,
  currentFileName,
  unitOptions,
  categoryOptions,
  showObservations = true,
  nameRequired = true,
  showFile = true,
}: ProviderDocumentFormProps) {
  const { setError,
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProviderDocumentFormInput, unknown, ProviderDocumentFormData>({
    resolver: zodResolver(
      createProviderDocumentFormSchema(requireFile, {
        nameRequired,
        typeRequiredMessage: categoryOptions ? "Selecione a categoria do documento." : undefined,
      }),
    ),
    defaultValues: initialData ?? providerDocumentDefaultValues,
  });

  useEffect(() => {
    register("file");
  }, [register]);

  const selectedFile = watch("file");

  const fileError =
    typeof errors.file?.message === "string" ? errors.file.message : undefined;
  const typeError =
    typeof errors.type?.message === "string" ? errors.type.message : undefined;
  const unitError =
    typeof errors.unitId?.message === "string"
      ? errors.unitId.message
      : undefined;

  function handleFileChange(file: File | null) {
    setValue("file", file, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  return (
    <form
      id="provider-document-form"
      className={styles.form}
      onSubmit={handleSubmit(submitWithApiErrors(onSubmit, setError))}
      noValidate
    >
      <FormSection isContentGrid={false}>
        <Input
          label="Nome do documento"
          placeholder="Ex.: Contrato de prestação"
          required={nameRequired}
          helperText={nameRequired ? undefined : "Opcional. Sem nome, é exibido o nome do arquivo."}
          maxLength={150}
          disabled={isLoading}
          error={errors.name?.message}
          {...register("name")}
        />

        {categoryOptions ? (
          <Select
            label="Categoria"
            placeholder="Selecione a categoria"
            required
            options={categoryOptions}
            disabled={isLoading}
            error={typeError}
            {...register("type")}
          />
        ) : (
          <Input
            label="Tipo do documento"
            placeholder="Ex.: Contrato"
            maxLength={50}
            disabled={isLoading}
            error={typeError}
            {...register("type")}
          />
        )}

        {unitOptions ? (
          <Select
            label="Unidade"
            placeholder="Selecione uma unidade"
            options={[
              { value: NO_DOCUMENT_UNIT, label: "Sem unidade associada" },
              ...unitOptions,
            ]}
            disabled={isLoading || unitOptions.length === 0}
            error={unitError}
            {...register("unitId")}
          />
        ) : null}

        {showFile ? (
          <FileUpload
            label="Arquivo"
            file={selectedFile ?? null}
            onChange={handleFileChange}
            currentFileName={currentFileName}
            accept={PROVIDER_DOCUMENT_ACCEPT}
            required={requireFile}
            disabled={isLoading}
            error={fileError}
            helperText="PDF, imagens, TXT ou documentos do Office."
            maxSizeMB={10}
          />
        ) : currentFileName ? (
          <p className={styles.currentFile}>
            Arquivo: <strong>{currentFileName}</strong>
          </p>
        ) : null}

        {showObservations ? (
          <Textarea
            label="Observações"
            placeholder="Informações adicionais sobre este documento..."
            rows={4}
            disabled={isLoading}
            error={errors.observations?.message}
            {...register("observations")}
          />
        ) : null}
      </FormSection>
    </form>
  );
}
