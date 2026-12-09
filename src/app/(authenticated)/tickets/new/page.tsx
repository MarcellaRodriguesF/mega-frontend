"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import Input from "@/components/ui/Input/Input";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import Textarea from "@/components/ui/Textarea/Textarea";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { ticketsApi } from "@/services/api/tickets/tickets.api";
import styles from "../page.module.css";

export default function NewTicketPage() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission(PERMISSIONS.TICKETS_CREATE);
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
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [providerId, setProviderId] = useState("");
  const [reasonId, setReasonId] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const units = useQuery({
    queryKey: ["ticket-units", companyId],
    queryFn: () => ticketsApi.units(companyId),
    enabled: canCreate && Boolean(companyId),
  });
  const mutation = useMutation({
    mutationFn: () =>
      ticketsApi.create({
        name: name.trim(),
        description: description.trim(),
        companyId,
        unitId: unitId || null,
        providerId,
        reasonId,
        assignedToId: assignedToId || null,
      }),
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["tickets"] });
      await queryClient.invalidateQueries({ queryKey: ["tickets-stats"] });
      toast.success("Chamado criado.");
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
  if (catalogs.isError || reasons.isError)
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
  const ready =
    name.trim().length > 0 &&
    description.trim().length > 0 &&
    companyId &&
    providerId &&
    reasonId;
  return (
    <PageContainer>
      <PageHeader
        title="Novo chamado"
        description="Registre o problema ou solicitação com os vínculos existentes."
      />
      <Card title="Dados do chamado" display="default">
        <div className={styles.filters}>
          <Input
            label="Nome"
            required
            maxLength={255}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Select
            label="Cliente"
            required
            value={companyId}
            options={(catalogs.data?.data.companies ?? []).map((company) => ({
              value: company.id,
              label: company.tradeName,
            }))}
            onChange={(event) => {
              setCompanyId(event.target.value);
              setUnitId("");
            }}
          />
          <Select
            label="Unidade (opcional)"
            value={unitId}
            disabled={!companyId || units.isLoading}
            placeholder={
              companyId ? "Nenhuma unidade" : "Selecione o cliente primeiro"
            }
            options={(units.data?.data ?? []).map((unit) => ({
              value: unit.id,
              label: unit.name,
            }))}
            onChange={(event) => setUnitId(event.target.value)}
          />
          <Select
            label="Provedor"
            required
            value={providerId}
            options={(catalogs.data?.data.providers ?? []).map((provider) => ({
              value: provider.id,
              label: provider.name,
            }))}
            onChange={(event) => setProviderId(event.target.value)}
          />
          <Select
            label="Motivo"
            required
            value={reasonId}
            options={(reasons.data?.data ?? []).map((reason) => ({
              value: reason.id,
              label: reason.name,
            }))}
            onChange={(event) => setReasonId(event.target.value)}
          />
          <Select
            label="Responsável (opcional)"
            value={assignedToId}
            options={(catalogs.data?.data.users ?? []).map((user) => ({
              value: user.id,
              label: user.name?.trim() || user.email,
            }))}
            placeholder="Sem responsável"
            onChange={(event) => setAssignedToId(event.target.value)}
          />
        </div>
        <div className={styles.reasonForm}>
          <Textarea
            label="Descrição"
            required
            maxLength={10000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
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
