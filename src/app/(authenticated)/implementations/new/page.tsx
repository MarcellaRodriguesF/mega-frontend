"use client";

import { withProfessionalFunction } from "@/features/users/professional-function-label";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import Input from "@/components/ui/Input/Input";
import Textarea from "@/components/ui/Textarea/Textarea";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import TemplatePreview from "@/features/implementations/components/TemplatePreview/TemplatePreview";
import UnitContextCard from "@/features/implementations/components/UnitContextCard/UnitContextCard";
import {
  createImplementationSchema,
  emptyToNull,
  type CreateImplementationFormValues,
} from "@/features/implementations/schemas/create-implementation.schema";
import { ApiError } from "@/services/api/api-client";
import { submitWithApiErrors, describeApiError } from "@/services/api/error-messages";
import { implementationsApi } from "@/services/api/implementations/implementations.api";

import styles from "./page.module.css";

export default function NewImplementationPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const canAccess = hasPermission(PERMISSIONS.IMPLEMENTATIONS_CREATE);
  // O campo só aparece para quem já pode atribuir; a API valida de novo.
  const canAssign = hasPermission(PERMISSIONS.IMPLEMENTATIONS_ASSIGN_RESPONSIBLE);

  const templatesQuery = useQuery({
    queryKey: ["implementation-templates"],
    queryFn: () => implementationsApi.listPublishedTemplates(),
    enabled: canAccess,
  });

  const companiesQuery = useQuery({
    queryKey: ["implementation-companies"],
    queryFn: () => implementationsApi.listCompanies(),
    enabled: canAccess,
  });

  const responsiblesQuery = useQuery({
    queryKey: ["implementation-responsible-users"],
    queryFn: () => implementationsApi.listResponsibleCandidates(),
    enabled: canAccess && canAssign,
  });

  const { setError,
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<CreateImplementationFormValues>({
    resolver: zodResolver(createImplementationSchema),
    defaultValues: {
      name: "",
      description: "",
      templateId: "",
      companyId: "",
      unitId: "",
      originalExpectedCompletionAt: "",
      commercialNotes: "",
      responsibleUserId: "",
    },
  });

  const companyId = useWatch({ control, name: "companyId" });
  const templateId = useWatch({ control, name: "templateId" });
  const selectedUnitId = useWatch({ control, name: "unitId" });
  const responsibleUserId = useWatch({ control, name: "responsibleUserId" });

  const unitsQuery = useQuery({
    queryKey: ["implementation-units", companyId],
    queryFn: () => implementationsApi.listUnits(companyId && companyId !== "none" ? companyId : undefined),
    enabled: canAccess,
  });

  const hasTemplate = templateId !== "" && templateId !== "none";
  const previewQuery = useQuery({
    queryKey: ["implementation-template-preview", templateId],
    queryFn: () => implementationsApi.previewTemplate(templateId),
    enabled: canAccess && hasTemplate,
  });

  const units = unitsQuery.data?.data ?? [];
  const selectedUnit = units.find((unit) => unit.id === selectedUnitId) ?? null;
  const hasResponsible = responsibleUserId !== "" && responsibleUserId !== "none";

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Sem permissão para criar implantações"
          description="Esta ação exige a permissão de criação de implantações."
        />
      </PageContainer>
    );
  }

  async function onSubmit(data: CreateImplementationFormValues) {
    try {
      setIsSaving(true);
      const response = await implementationsApi.create({
        name: data.name.trim(),
        description: emptyToNull(data.description),
        templateId: emptyToNull(data.templateId),
        companyId: emptyToNull(data.companyId),
        unitId: emptyToNull(data.unitId),
        originalExpectedCompletionAt: emptyToNull(data.originalExpectedCompletionAt),
        commercialNotes: emptyToNull(data.commercialNotes),
        ...(canAssign ? { responsibleUserId: emptyToNull(data.responsibleUserId) } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ["implementations"] });
      await queryClient.invalidateQueries({ queryKey: ["implementation-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["implementation-responsibles"] });
      toast.success(
        response.data.responsible
          ? `Implantação criada e atribuída a ${response.data.responsible.name}. Aguardando confirmação de recebimento.`
          : "A implantação foi criada.",
      );
      router.push(`/implementations/${response.data.id}`);
    } catch (error) {
      const message =
        error instanceof ApiError
          ? describeApiError(error)
          : "Não foi possível criar a implantação.";
      toast.error(message);
      setIsSaving(false);
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="Nova implantação"
        description="Só o nome é obrigatório. Com unidade, o cliente é resolvido por ela."
        action={
          <Button
            variant="outline"
            text="Voltar"
            onClick={() => router.push("/implementations")}
          />
        }
      />

      <form className={styles.form} onSubmit={handleSubmit(submitWithApiErrors(onSubmit, setError))} noValidate>
        <Card title="Identificação" display="default">
          <div className={styles.grid}>
            <Input
              label="Nome"
              required
              disabled={isSaving}
              error={errors.name?.message}
              {...register("name")}
            />
            <Input
              label="Descrição"
              disabled={isSaving}
              error={errors.description?.message}
              {...register("description")}
            />
          </div>
        </Card>

        <Card
          title="Cliente e unidade"
          description="Opcionais. Os dados da unidade são copiados para a implantação e as atividades na criação."
          display="default"
        >
          <div className={styles.grid}>
            <Select
              label="Cliente"
              placeholder="Sem cliente"
              disabled={isSaving || companiesQuery.isLoading}
              options={[
                { value: "none", label: "Sem cliente" },
                ...(companiesQuery.data?.data ?? []).map((company) => ({
                  value: company.id,
                  label: company.tradeName,
                })),
              ]}
              error={errors.companyId?.message}
              {...register("companyId", {
                onChange: () => setValue("unitId", ""),
              })}
            />
            <Select
              label="Unidade"
              placeholder="Sem unidade"
              disabled={isSaving || unitsQuery.isLoading}
              options={[
                { value: "none", label: "Sem unidade" },
                ...units.map((unit) => ({
                  value: unit.id,
                  label: unit.name,
                })),
              ]}
              error={errors.unitId?.message}
              {...register("unitId")}
            />
          </div>
          {selectedUnit ? <UnitContextCard unit={selectedUnit} bare /> : null}
        </Card>

        <Card
          title="Planejamento e responsável"
          description="O template define etapas e atividades iniciais. O responsável geral recebe a passagem e confirma o recebimento."
          display="default"
        >
          <div className={styles.grid}>
            <Select
              label="Template publicado"
              placeholder="Sem template"
              disabled={isSaving || templatesQuery.isLoading}
              options={[
                { value: "none", label: "Sem template" },
                ...(templatesQuery.data?.data ?? []).map((template) => ({
                  value: template.id,
                  label: template.name,
                })),
              ]}
              error={errors.templateId?.message}
              {...register("templateId")}
            />
            <Controller
              control={control}
              name="originalExpectedCompletionAt"
              render={({ field }) => (
                <DatePicker
                  label="Previsão original de conclusão"
                  name={field.name}
                  value={field.value}
                  disabled={isSaving}
                  onChange={field.onChange}
                  helperText="Data combinada com o cliente; não muda depois."
                />
              )}
            />
            {canAssign ? (
              <Select
                label="Responsável geral"
                placeholder="Atribuir depois"
                disabled={isSaving || responsiblesQuery.isLoading}
                options={[
                  { value: "none", label: "Atribuir depois" },
                  ...(responsiblesQuery.data?.data ?? []).map((candidate) => ({
                    value: candidate.id,
                    label: withProfessionalFunction(candidate.name, candidate.professionalFunction),
                  })),
                ]}
                error={errors.responsibleUserId?.message}
                {...register("responsibleUserId")}
              />
            ) : null}
          </div>
          {canAssign ? (
            <p className={styles.hint} role="status">
              {hasResponsible
                ? "A implantação será criada já atribuída: o responsável é notificado e o planejamento é liberado após ele confirmar o recebimento."
                : "Sem responsável, a implantação fica em “Aguardando responsável” e pode ser atribuída depois."}
            </p>
          ) : null}
          {responsiblesQuery.isError ? (
            <PageState type="error" title="Não foi possível carregar os usuários elegíveis" />
          ) : null}
          {hasTemplate ? (
            <TemplatePreview
              preview={previewQuery.data?.data}
              isLoading={previewQuery.isLoading}
              isError={previewQuery.isError}
            />
          ) : templateId === "none" ? (
            <p className={styles.hint}>Sem template: etapas e atividades podem ser criadas depois, na implantação.</p>
          ) : null}
        </Card>

        <Card title="Observações comerciais" display="default">
          <Textarea
            label="Observações comerciais"
            disabled={isSaving}
            maxLength={5000}
            {...register("commercialNotes")}
          />
        </Card>

        <div className={styles.actions}>
          <Button
            variant="secondary"
            text="Cancelar"
            disabled={isSaving}
            onClick={() => router.push("/implementations")}
          />
          <Button
            text={hasResponsible ? "Criar e atribuir" : "Criar implantação"}
            type="submit"
            loading={isSaving}
            textLoading="Criando..."
            disabled={isSaving}
          />
        </div>
      </form>
    </PageContainer>
  );
}
