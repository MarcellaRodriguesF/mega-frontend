"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import Drawer from "@/components/layout/Drawer/Drawer";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Button from "@/components/ui/Button/Button";
import DataTable from "@/components/ui/DataTable/DataTable";
import FormSection from "@/components/ui/FormSection/FormSection";
import Input from "@/components/ui/Input/Input";
import Modal from "@/components/ui/Modal/Modal";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Textarea from "@/components/ui/Textarea/Textarea";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api/api-client";
import { describeApiError } from "@/services/api/error-messages";
import { professionalFunctionsApi, professionalFunctionsKeys } from "@/services/api/professional-functions/professional-functions.api";
import type { ProfessionalFunction } from "@/services/api/professional-functions/professional-functions.types";
import styles from "./page.module.css";

type FunctionForm = { id: string | null; name: string; description: string; isActive: boolean; usersCount: number };

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.code === "PROFESSIONAL_FUNCTION_ALREADY_EXISTS") return "Já existe uma função com esse nome.";
    return describeApiError(error);
  }
  return fallback;
}

/**
 * Funções profissionais (Configurações). Cadastro central usado no usuário,
 * nas atribuições e na mão de obra do Diário de Obra. Independe dos perfis de
 * acesso: a função não concede nem retira permissões.
 */
export default function ProfessionalFunctionsPage() {
  const { hasPermission } = useAuth();
  if (!hasPermission(PERMISSIONS.SETTINGS) || !hasPermission(PERMISSIONS.USERS)) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Acesso não permitido"
          description="Gerenciar funções profissionais exige acesso às configurações e à gestão de usuários."
        />
      </PageContainer>
    );
  }
  return <ProfessionalFunctionsContent />;
}

function ProfessionalFunctionsContent() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<FunctionForm | null>(null);
  const [nameError, setNameError] = useState("");
  const [formError, setFormError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const listQuery = useQuery({
    queryKey: professionalFunctionsKeys.list("ALL"),
    queryFn: async () => (await professionalFunctionsApi.list("ALL")).data,
  });

  const afterChange = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: professionalFunctionsKeys.all }),
      // O usuário exibe a função; a lista de usuários precisa refletir renomeações.
      queryClient.invalidateQueries({ queryKey: ["users-page"] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: (value: FunctionForm) => {
      const name = value.name.trim().replace(/\s+/g, " ");
      const description = value.description.trim() || null;
      return value.id
        ? professionalFunctionsApi.update(value.id, { name, description, isActive: value.isActive })
        : professionalFunctionsApi.create({ name, description });
    },
    onSuccess: async (_response, value) => {
      setForm(null);
      toast.success(value.id ? "Função profissional atualizada." : "Função profissional cadastrada.");
      await afterChange();
    },
    onError: (error) => setFormError(errorMessage(error, "Não foi possível salvar a função. Tente novamente.")),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => professionalFunctionsApi.delete(id),
    onSuccess: async () => {
      setConfirmDelete(false);
      setForm(null);
      toast.success("Função profissional excluída.");
      await afterChange();
    },
    onError: (error) => {
      setConfirmDelete(false);
      setFormError(errorMessage(error, "Não foi possível excluir a função."));
    },
  });

  const busy = saveMutation.isPending || deleteMutation.isPending;

  function openForm(item?: ProfessionalFunction) {
    setNameError("");
    setFormError("");
    setForm({
      id: item?.id ?? null,
      name: item?.name ?? "",
      description: item?.description ?? "",
      isActive: item?.isActive ?? true,
      usersCount: item?.usersCount ?? 0,
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || busy) return;
    if (form.name.trim().length < 2) {
      setNameError("Informe o nome da função (mínimo de 2 caracteres).");
      return;
    }
    setFormError("");
    saveMutation.mutate(form);
  }

  if (listQuery.error instanceof ApiError && listQuery.error.status === 403) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Acesso não permitido" description="Você não possui permissão para gerenciar funções profissionais." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Funções profissionais"
        description="Cadastre a atuação dos colaboradores (ex.: Engenheiro, Técnico, Eletricista). A função não altera permissões: elas vêm do perfil de acesso."
        action={<Button text="Nova função" onClick={() => openForm()} disabled={busy} />}
      />

      {form ? (
        <Drawer
          open
          onClose={() => !busy && setForm(null)}
          title={form.id ? "Editar função profissional" : "Nova função profissional"}
          description="O nome aparece no cadastro de usuários, nas atribuições e na mão de obra do Diário de Obra."
          footer={
            <div className={styles.formActions}>
              <Button variant="secondary" text="Cancelar" onClick={() => setForm(null)} disabled={busy} />
              <Button
                type="submit"
                form="professional-function-form"
                text={form.id ? "Salvar alterações" : "Cadastrar função"}
                loading={saveMutation.isPending}
                textLoading="Salvando..."
              />
            </div>
          }
        >
          <form id="professional-function-form" key={form.id ?? "new"} className={styles.form} onSubmit={handleSubmit} noValidate>
            <FormSection isContentGrid={Boolean(form.id)}>
              <Input
                id="function-name"
                label="Nome"
                required
                maxLength={100}
                value={form.name}
                onChange={(event) => {
                  setForm({ ...form, name: event.target.value });
                  if (nameError) setNameError("");
                }}
                error={nameError}
                disabled={busy}
                autoFocus
              />
              {form.id ? (
                <Select
                  id="function-status"
                  label="Status"
                  placeholder={null}
                  value={form.isActive ? "active" : "inactive"}
                  options={[
                    { value: "active", label: "Ativa" },
                    { value: "inactive", label: "Desativada" },
                  ]}
                  onChange={(event) => setForm({ ...form, isActive: event.target.value === "active" })}
                  disabled={busy}
                />
              ) : null}
              {formError ? (
                <p className={styles.error} role="alert">
                  {formError}
                </p>
              ) : null}
              {form.id && !form.isActive ? (
                <p className={styles.confirmation}>
                  Funções desativadas não aparecem em novas seleções. Os {form.usersCount} usuário(s) que já a possuem continuam com ela até que
                  alguém a altere.
                </p>
              ) : null}
            </FormSection>
            <Textarea
              id="function-description"
              label="Descrição (opcional)"
              maxLength={500}
              rows={3}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              disabled={busy}
            />
            {form.id ? (
              <div className={styles.deleteZone}>
                {form.usersCount > 0 ? (
                  <p className={styles.muted}>
                    Vinculada a {form.usersCount} usuário(s): não pode ser excluída. Para retirá-la de uso, desative-a.
                  </p>
                ) : (
                  <>
                    <p className={styles.muted}>Sem usuários vinculados: pode ser excluída definitivamente.</p>
                    <div>
                      <Button variant="outline" text="Excluir função" onClick={() => setConfirmDelete(true)} disabled={busy} />
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </form>
        </Drawer>
      ) : null}

      <Modal
        open={confirmDelete && Boolean(form?.id)}
        variant="danger"
        title="Excluir função profissional?"
        description={`A função "${form?.name ?? ""}" será excluída definitivamente. A exclusão fica registrada na auditoria.`}
        confirmText="Excluir função"
        cancelText="Cancelar"
        isLoading={deleteMutation.isPending}
        onConfirm={() => form?.id && deleteMutation.mutate(form.id)}
        onClose={() => !deleteMutation.isPending && setConfirmDelete(false)}
      />

      {listQuery.isLoading ? (
        <PageState type="loading" title="Carregando funções profissionais" />
      ) : listQuery.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar as funções"
          description={errorMessage(listQuery.error, "Tente novamente.")}
          action={{ label: "Tentar novamente", onClick: () => void listQuery.refetch() }}
        />
      ) : (
        <DataTable<ProfessionalFunction>
          data={listQuery.data ?? []}
          getRowKey={(item) => item.id}
          onRowClick={(item) => openForm(item)}
          emptyMessage="Nenhuma função profissional cadastrada. Use “Nova função” para começar."
          columns={[
            { key: "name", header: "Nome", sortable: true, mobileRole: "title", render: (item) => <strong className={styles.text}>{item.name}</strong> },
            {
              key: "description",
              header: "Descrição",
              mobileRole: "full",
              render: (item) => <span className={styles.description}>{item.description || "—"}</span>,
            },
            { key: "usersCount", header: "Usuários", align: "right", render: (item) => item.usersCount },
            {
              key: "isActive",
              header: "Status",
              mobileRole: "status",
              render: (item) => <StatusBadge label={item.isActive ? "Ativa" : "Desativada"} color={item.isActive ? "green" : "gray"} />,
            },
          ]}
        />
      )}
    </PageContainer>
  );
}
