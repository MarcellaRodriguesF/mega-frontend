"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Drawer from "@/components/layout/Drawer/Drawer";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Button from "@/components/ui/Button/Button";
import DataTable from "@/components/ui/DataTable/DataTable";
import Input from "@/components/ui/Input/Input";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Textarea from "@/components/ui/Textarea/Textarea";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api/api-client";
import { getApiErrorMessage } from "@/services/api/error-messages";
import { ticketsApi } from "@/services/api/tickets/tickets.api";
import type { TicketReason } from "@/services/api/tickets/tickets.types";
import styles from "./page.module.css";
import FormSection from "@/components/ui/FormSection/FormSection";

type ReasonForm = {
  id: string | null;
  name: string;
  description: string;
  isActive: boolean;
};

type ReasonChange =
  | { kind: "create"; name: string; description: string | null }
  | {
      kind: "edit";
      id: string;
      name: string;
      description: string | null;
      isActive: boolean;
    };

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.code === "TICKET_REASON_DUPLICATE") {
      return "Já existe um motivo com esse nome.";
    }
    return getApiErrorMessage(error.code, error.message);
  }
  return fallback;
}

export default function TicketReasonsPage() {
  const { hasPermission } = useAuth();
  const canAccess =
    hasPermission(PERMISSIONS.SETTINGS) &&
    hasPermission(PERMISSIONS.OCCURRENCES) &&
    hasPermission(PERMISSIONS.TICKETS_MANAGE_REASONS);

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Acesso não permitido"
          description="Você não possui as permissões necessárias para gerenciar motivos de chamados."
        />
      </PageContainer>
    );
  }

  return <TicketReasonsContent />;
}

function TicketReasonsContent() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<ReasonForm | null>(null);
  const [nameError, setNameError] = useState("");
  const [formError, setFormError] = useState("");
  const [isForbidden, setIsForbidden] = useState(false);
  const formTrigger = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(false);
  const drawerContainer = useRef<HTMLDivElement | null>(null);

  const reasonsQuery = useQuery({
    queryKey: ["ticket-reasons", true],
    queryFn: () => ticketsApi.reasons(true),
    enabled: !isForbidden,
  });

  const changeMutation = useMutation({
    mutationFn: (change: ReasonChange) => {
      if (change.kind === "create") {
        return ticketsApi.createReason({
          name: change.name,
          description: change.description,
        });
      }
      return ticketsApi.updateReason(change.id, {
        name: change.name,
        description: change.description,
        isActive: change.isActive,
      });
    },
    onSuccess: async (_response, change) => {
      restoreFocus.current = true;
      setForm(null);
      setFormError("");
      toast.success(
        change.kind === "create"
          ? "Motivo cadastrado com sucesso."
          : "Motivo atualizado com sucesso.",
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["ticket-reasons"] }),
        queryClient.invalidateQueries({ queryKey: ["tickets-catalogs"] }),
        queryClient.invalidateQueries({ queryKey: ["tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["tickets-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["ticket"] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 403) {
        setIsForbidden(true);
        return;
      }
      const message = errorMessage(
        error,
        "Não foi possível salvar o motivo. Tente novamente.",
      );
      setFormError(message);
    },
  });

  useEffect(() => {
    if (!form && !changeMutation.isPending && restoreFocus.current) {
      restoreFocus.current = false;
      formTrigger.current?.focus();
    }
  }, [form, changeMutation.isPending]);

  function openForm(trigger: HTMLElement | null, reason?: TicketReason) {
    formTrigger.current = trigger;
    setNameError("");
    setFormError("");
    setForm({
      id: reason?.id ?? null,
      name: reason?.name ?? "",
      description: reason?.description ?? "",
      isActive: reason?.isActive ?? true,
    });
  }

  function closeForm() {
    if (changeMutation.isPending) return;
    restoreFocus.current = true;
    setForm(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || changeMutation.isPending) return;
    const name = form.name.trim().replace(/\s+/g, " ");
    if (!name) {
      setNameError("Informe o nome do motivo.");
      return;
    }
    setNameError("");
    setFormError("");
    const description = form.description.trim() || null;
    changeMutation.mutate(
      form.id
        ? {
            kind: "edit",
            id: form.id,
            name,
            description,
            isActive: form.isActive,
          }
        : { kind: "create", name, description },
    );
  }

  if (
    isForbidden ||
    (reasonsQuery.error instanceof ApiError &&
      reasonsQuery.error.status === 403)
  ) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Acesso não permitido"
          description="Você não possui as permissões necessárias para gerenciar motivos de chamados."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Motivos de chamados"
        description="Gerencie os motivos utilizados nos chamados. Motivos inativos permanecem no histórico."
        action={
          <Button
            text="Novo motivo"
            onClick={(event) => openForm(event.currentTarget)}
            disabled={changeMutation.isPending}
          />
        }
      />

      {form && (
        <div
          ref={drawerContainer}
          onMouseDownCapture={(event) => {
            if (
              event.target instanceof HTMLElement &&
              !event.target.closest('[role="dialog"]')
            ) {
              event.preventDefault();
            }
          }}
          onKeyDown={(event) => {
            if (event.key !== "Tab") return;
            const focusable = Array.from(
              drawerContainer.current?.querySelectorAll<HTMLElement>(
                'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
              ) ?? [],
            );
            if (!focusable.length) {
              event.preventDefault();
              return;
            }
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }}
        >
          <Drawer
            open
            onClose={closeForm}
            title={form.id ? "Editar motivo" : "Novo motivo"}
            description="Informe um nome e, se necessário, uma descrição."
            footer={
              <div className={styles.formActions}>
                <Button
                  variant="secondary"
                  text="Cancelar"
                  onClick={closeForm}
                  disabled={changeMutation.isPending}
                />
                <Button
                  type="submit"
                  form="ticket-reason-form"
                  text={form.id ? "Salvar alterações" : "Cadastrar motivo"}
                  loading={changeMutation.isPending}
                  textLoading="Salvando..."
                />
              </div>
            }
          >
            <form
              id="ticket-reason-form"
              key={form.id ?? "new"}
              className={styles.form}
              onSubmit={handleSubmit}
              noValidate
            >
              <FormSection isContentGrid={form.id ? true : false}>
                <Input
                  id="reason-name"
                  label="Nome"
                  required
                  maxLength={120}
                  value={form.name}
                  onChange={(event) => {
                    setForm({ ...form, name: event.target.value });
                    if (nameError) setNameError("");
                  }}
                  error={nameError}
                  disabled={changeMutation.isPending}
                  autoFocus
                />
                {form.id && (
                  <Select
                    id="reason-status"
                    label="Status"
                    value={form.isActive ? "active" : "inactive"}
                    options={[
                      { value: "active", label: "Ativo" },
                      { value: "inactive", label: "Inativo" },
                    ]}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        isActive: event.target.value === "active",
                      })
                    }
                    disabled={changeMutation.isPending}
                  />
                )}
                {formError && (
                  <p className={styles.error} role="alert">
                    {formError}
                  </p>
                )}
                {form.id && !form.isActive && (
                  <p className={styles.confirmation}>
                    Motivos inativos não ficam disponíveis para novos chamados,
                    mas permanecem no histórico e podem ser reativados.
                  </p>
                )}
              </FormSection>
              <Textarea
                id="reason-description"
                label="Descrição (opcional)"
                maxLength={500}
                rows={3}
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                disabled={changeMutation.isPending}
              />
            </form>
          </Drawer>
        </div>
      )}

      {reasonsQuery.isLoading ? (
        <PageState type="loading" title="Carregando motivos" />
      ) : reasonsQuery.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar os motivos"
          description={errorMessage(reasonsQuery.error, "Tente novamente.")}
          action={{
            label: "Tentar novamente",
            onClick: () => void reasonsQuery.refetch(),
          }}
        />
      ) : (
        <div
          onMouseDownCapture={(event) => {
            if (event.target instanceof HTMLElement) {
              event.target
                .closest<HTMLElement>("tr[tabindex], article[tabindex]")
                ?.focus();
            }
          }}
        >
          <DataTable<TicketReason>
            data={reasonsQuery.data?.data ?? []}
            getRowKey={(reason) => reason.id}
            onRowClick={(reason) =>
              openForm(
                document.activeElement instanceof HTMLElement
                  ? document.activeElement
                  : null,
                reason,
              )
            }
            emptyMessage="Nenhum motivo cadastrado."
            columns={[
              {
                key: "name",
                header: "Nome",
                sortable: true,
                mobileRole: "title",
                render: (reason) => (
                  <strong className={styles.text}>{reason.name}</strong>
                ),
              },
              {
                key: "description",
                header: "Descrição",
                mobileRole: "full",
                render: (reason) => (
                  <span className={styles.description}>
                    {reason.description || "—"}
                  </span>
                ),
              },
              {
                key: "isActive",
                header: "Status",
                mobileRole: "status",
                render: (reason) => (
                  <StatusBadge
                    label={reason.isActive ? "Ativo" : "Inativo"}
                    color={reason.isActive ? "green" : "gray"}
                  />
                ),
              },
            ]}
          />
        </div>
      )}
    </PageContainer>
  );
}
