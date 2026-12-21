"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import TicketFormFields, {
  localDateTimeToIso,
  type TicketFormValues,
} from "@/components/tickets/TicketFormFields";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { ticketsApi } from "@/services/api/tickets/tickets.api";
import type { TicketStatus } from "@/services/api/tickets/tickets.types";
import styles from "../page.module.css";

const statusOptions: { value: TicketStatus; label: string }[] = [
  { value: "OPEN", label: "Aberto" },
  { value: "IN_PROGRESS", label: "Em andamento" },
  { value: "CLOSED", label: "Concluído" },
];

function currentLocalDateTime() {
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return now.toISOString().slice(0, 16);
}

export default function NewTicketPage() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission(PERMISSIONS.TICKETS_CREATE);
  const canSetInProgress = hasPermission(PERMISSIONS.TICKETS_CHANGE_STATUS);
  const canSetClosed = hasPermission(PERMISSIONS.TICKETS_CLOSE);
  const catalogs = useQuery({
    queryKey: ["tickets-catalogs"],
    queryFn: () => ticketsApi.catalogs(),
    enabled: canCreate,
  });
  const reasons = useQuery({
    queryKey: ["ticket-reasons", false],
    queryFn: () => ticketsApi.reasons(),
    enabled: canCreate,
  });
  const [values, setValues] = useState<TicketFormValues>(() => ({
    name: "",
    description: "",
    companyId: "",
    unitId: "",
    providerId: "",
    reasonId: "",
    assignedToId: "",
    status: "OPEN",
    openedAt: currentLocalDateTime(),
    closedAt: "",
  }));
  const units = useQuery({
    queryKey: ["ticket-units", values.companyId],
    queryFn: () => ticketsApi.units(values.companyId),
    enabled: canCreate && Boolean(values.companyId),
  });
  const allowedStatuses = statusOptions.filter((option) =>
    option.value === "OPEN"
      ? true
      : option.value === "IN_PROGRESS"
        ? canSetInProgress
        : canSetClosed,
  );
  const dateError =
    values.status === "CLOSED" &&
    values.closedAt &&
    values.closedAt < values.openedAt
      ? "A conclusão não pode ser anterior à abertura."
      : undefined;
  const mutation = useMutation({
    mutationFn: () =>
      ticketsApi.create({
        ...(values.name.trim() ? { name: values.name.trim() } : {}),
        ...(values.description.trim()
          ? { description: values.description.trim() }
          : {}),
        companyId: values.companyId,
        unitId: values.unitId || null,
        providerId: values.providerId,
        reasonId: values.reasonId,
        assignedToId: values.assignedToId || null,
        status: values.status,
        openedAt: localDateTimeToIso(values.openedAt),
        ...(values.status === "CLOSED"
          ? { closedAt: localDateTimeToIso(values.closedAt) }
          : {}),
      }),
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["tickets"] });
      await queryClient.invalidateQueries({ queryKey: ["tickets-stats"] });
      toast.success(
        `Chamado ${response.data.number} criado: ${response.data.name}.`,
      );
      router.replace(`/tickets/${response.data.id}`);
    },
    onError: (error) =>
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível criar o chamado.",
      ),
  });
  if (!canCreate)
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para criar chamados" />
      </PageContainer>
    );
  if (catalogs.isLoading || reasons.isLoading)
    return (
      <PageContainer>
        <PageState type="loading" title="Carregando cadastros do chamado" />
      </PageContainer>
    );
  if (catalogs.isError || reasons.isError || !catalogs.data || !reasons.data)
    return (
      <PageContainer>
        <PageState
          type="error"
          title="Não foi possível carregar os cadastros"
          action={{
            label: "Tentar novamente",
            onClick: () => {
              void catalogs.refetch();
              void reasons.refetch();
            },
          }}
        />
      </PageContainer>
    );
  const catalogsData = catalogs.data.data;
  const validStatus = allowedStatuses.some(
    (option) => option.value === values.status,
  );
  const ready =
    values.companyId &&
    values.providerId &&
    values.reasonId &&
    values.openedAt &&
    validStatus &&
    !dateError;

  return (
    <PageContainer>
      <PageHeader
        title="Novo chamado"
        description="Registre a ocorrência, seus vínculos e o período de atendimento. Com unidade, o provedor é preenchido pelo cadastro dela."
        action={
          <Button
            variant="outline"
            text="Voltar"
            onClick={() => router.push("/tickets")}
          />
        }
      />
      <Card title="Dados do chamado" display="default">
        <TicketFormFields
          values={values}
          onChange={(field, value) =>
            setValues((current) => ({ ...current, [field]: value }))
          }
          catalogs={catalogsData}
          reasons={reasons.data.data}
          units={units.data?.data ?? []}
          unitsLoading={units.isLoading}
          showStatus
          statusOptions={allowedStatuses}
          dateError={dateError}
        />
        <div className={styles.dialogActions}>
          <Button
            variant="outline"
            text="Cancelar"
            onClick={() => router.back()}
          />
          <Button
            text={mutation.isPending ? "Salvando..." : "Criar chamado"}
            disabled={!ready || mutation.isPending}
            onClick={() => mutation.mutate()}
          />
        </div>
      </Card>
    </PageContainer>
  );
}
