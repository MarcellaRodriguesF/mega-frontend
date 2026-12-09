"use client";

import { use, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import Input from "@/components/ui/Input/Input";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Textarea from "@/components/ui/Textarea/Textarea";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { ticketsApi } from "@/services/api/tickets/tickets.api";
import { TicketStatus } from "@/services/api/tickets/tickets.types";
import styles from "../page.module.css";

const statusLabel = {
  OPEN: "Aberto",
  IN_PROGRESS: "Em andamento",
  CLOSED: "Concluído",
} as const;
const statusColor = {
  OPEN: "blue",
  IN_PROGRESS: "yellow",
  CLOSED: "green",
} as const;
function dateTime(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";
}

export default function TicketDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.OCCURRENCES);
  const canEdit = hasPermission(PERMISSIONS.TICKETS_UPDATE);
  const canStart = hasPermission(PERMISSIONS.TICKETS_CHANGE_STATUS);
  const canClose = hasPermission(PERMISSIONS.TICKETS_CLOSE);
  const canReopen = hasPermission(PERMISSIONS.TICKETS_REOPEN);
  const canHistory = hasPermission(PERMISSIONS.TICKETS_HISTORY);
  const [editing, setEditing] = useState(false);
  const [eventsPage, setEventsPage] = useState(1);
  const [reasonText, setReasonText] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [providerId, setProviderId] = useState("");
  const [reasonId, setReasonId] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const ticketQuery = useQuery({
    queryKey: ["ticket", id],
    queryFn: () => ticketsApi.findById(id),
    enabled: canAccess,
  });
  const eventsQuery = useQuery({
    queryKey: ["ticket-events", id, eventsPage],
    queryFn: () => ticketsApi.events(id, eventsPage),
    enabled: canAccess && canHistory,
  });
  const catalogsQuery = useQuery({
    queryKey: ["tickets-catalogs"],
    queryFn: () => ticketsApi.catalogs(),
    enabled: canEdit,
  });
  const reasonsQuery = useQuery({
    queryKey: ["ticket-reasons", false],
    queryFn: () => ticketsApi.reasons(),
    enabled: canEdit,
  });
  const ticket = ticketQuery.data?.data;
  const unitsQuery = useQuery({
    queryKey: ["ticket-units", editing ? companyId : ticket?.companyId],
    queryFn: () => ticketsApi.units(editing ? companyId : ticket!.companyId),
    enabled: canEdit && Boolean(editing ? companyId : ticket?.companyId),
  });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["ticket", id] });
    await queryClient.invalidateQueries({ queryKey: ["ticket-events", id] });
    await queryClient.invalidateQueries({ queryKey: ["tickets"] });
    await queryClient.invalidateQueries({ queryKey: ["tickets-stats"] });
  };
  async function beginEdit() {
    if (!ticket) return;
    setName(ticket.name);
    setDescription(ticket.description);
    setCompanyId(ticket.companyId);
    setUnitId(ticket.unitId ?? "");
    setProviderId(ticket.providerId);
    setReasonId(ticket.reasonId);
    setAssignedToId(ticket.assignedToId ?? "");
    setEditing(true);
  }
  async function saveEdit() {
    try {
      await ticketsApi.update(id, {
        name,
        description,
        companyId,
        unitId: unitId || null,
        providerId,
        reasonId,
        assignedToId: assignedToId || null,
      });
      setEditing(false);
      toast.success("Chamado atualizado.");
      await refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar o chamado.",
      );
    }
  }
  async function statusAction(status: TicketStatus) {
    try {
      if (status === "IN_PROGRESS")
        await ticketsApi.start(id, reasonText || undefined);
      else if (status === "CLOSED")
        await ticketsApi.close(id, reasonText || undefined);
      else await ticketsApi.reopen(id, reasonText || undefined);
      setReasonText("");
      toast.success("Status do chamado atualizado.");
      await refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível alterar o status.",
      );
    }
  }

  if (!canAccess)
    return (
      <PageContainer>
        <PageState type="forbidden" title="Acesso não permitido" />
      </PageContainer>
    );
  if (ticketQuery.isLoading)
    return (
      <PageContainer>
        <PageState type="loading" title="Carregando chamado" />
      </PageContainer>
    );
  if (ticketQuery.isError || !ticket)
    return (
      <PageContainer>
        <PageState
          type="error"
          title="Não foi possível carregar o chamado"
          action={{ label: "Voltar", onClick: () => router.push("/tickets") }}
        />
      </PageContainer>
    );
  const duration = `${ticket.durationLabel} (${ticket.durationSeconds} s)`;

  return (
    <PageContainer>
      <PageHeader
        title={ticket.name}
        description={`Aberto por ${ticket.creatorName} em ${dateTime(ticket.openedAt)}`}
        action={
          <div className={styles.actions}>
            <StatusBadge
              label={statusLabel[ticket.status]}
              color={statusColor[ticket.status]}
            />
            {canEdit && !editing ? (
              <Button
                variant="outline"
                text="Editar"
                onClick={() => void beginEdit()}
              />
            ) : null}
            <Button
              variant="outline"
              text="Voltar"
              onClick={() => router.push("/tickets")}
            />
          </div>
        }
      />
      {editing ? (
        <Card title="Editar chamado">
          <div className={styles.filters}>
            <Input
              label="Nome"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Select
              label="Cliente"
              required
              value={companyId}
              options={(catalogsQuery.data?.data.companies ?? []).map(
                (item) => ({ value: item.id, label: item.tradeName }),
              )}
              onChange={(event) => {
                setCompanyId(event.target.value);
                setUnitId("");
              }}
            />
            <Select
              label="Unidade (opcional)"
              value={unitId}
              disabled={!companyId}
              options={(unitsQuery.data?.data ?? []).map((item) => ({
                value: item.id,
                label: item.name,
              }))}
              onChange={(event) => setUnitId(event.target.value)}
            />
            <Select
              label="Provedor"
              required
              value={providerId}
              options={(catalogsQuery.data?.data.providers ?? []).map(
                (item) => ({ value: item.id, label: item.name }),
              )}
              onChange={(event) => setProviderId(event.target.value)}
            />
            <Select
              label="Motivo"
              required
              value={reasonId}
              options={(reasonsQuery.data?.data ?? []).map((item) => ({
                value: item.id,
                label: item.name,
              }))}
              onChange={(event) => setReasonId(event.target.value)}
            />
            <Select
              label="Responsável (opcional)"
              value={assignedToId}
              options={(catalogsQuery.data?.data.users ?? []).map((item) => ({
                value: item.id,
                label: item.name?.trim() || item.email,
              }))}
              placeholder="Sem responsável"
              onChange={(event) => setAssignedToId(event.target.value)}
            />
          </div>
          <Textarea
            label="Descrição"
            required
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <div className={styles.dialogActions}>
            <Button
              variant="outline"
              text="Cancelar"
              onClick={() => setEditing(false)}
            />
            <Button
              text="Salvar alterações"
              disabled={!name.trim() || !description.trim()}
              onClick={() => void saveEdit()}
            />
          </div>
        </Card>
      ) : null}
      <Card title="Detalhes do chamado">
        <div className={styles.detailGrid}>
          <div>
            <small>Cliente</small>
            <strong>{ticket.company.tradeName}</strong>
          </div>
          <div>
            <small>Unidade</small>
            <strong>{ticket.unit?.name ?? "Não informada"}</strong>
          </div>
          <div>
            <small>Provedor</small>
            <strong>{ticket.provider.name}</strong>
          </div>
          <div>
            <small>Motivo</small>
            <strong>{ticket.reason.name}</strong>
          </div>
          <div>
            <small>Responsável</small>
            <strong>
              {ticket.assignedTo?.name ||
                ticket.assignedTo?.email ||
                "Não atribuído"}
            </strong>
          </div>
          <div>
            <small>Data de abertura</small>
            <strong>{dateTime(ticket.openedAt)}</strong>
          </div>
          <div>
            <small>Data de conclusão</small>
            <strong>{dateTime(ticket.closedAt)}</strong>
          </div>
          <div>
            <small>Duração corrida 24/7</small>
            <strong>{duration}</strong>
          </div>
          <div>
            <small>Criado por</small>
            <strong>{ticket.creatorName}</strong>
          </div>
        </div>
        <h2>Descrição</h2>
        <p className={styles.description}>{ticket.description}</p>
      </Card>
      {!editing ? (
        <Card title="Ações e andamento">
          <div className={styles.statusActions}>
            {ticket.status === "OPEN" && canStart ? (
              <Button
                text="Iniciar atendimento"
                onClick={() => void statusAction("IN_PROGRESS")}
              />
            ) : null}
            {ticket.status === "IN_PROGRESS" && canClose ? (
              <Button
                text="Concluir chamado"
                onClick={() => void statusAction("CLOSED")}
              />
            ) : null}
            {ticket.status === "CLOSED" && canReopen ? (
              <Button
                variant="outline"
                text="Reabrir chamado"
                onClick={() => void statusAction("OPEN")}
              />
            ) : null}
            {ticket.status !== "CLOSED" ? (
              <Textarea
                label="Justificativa (opcional)"
                value={reasonText}
                onChange={(event) => setReasonText(event.target.value)}
                maxLength={2000}
              />
            ) : null}
          </div>
        </Card>
      ) : null}
      {canHistory ? (
        <Card title="Histórico do chamado">
          {eventsQuery.isLoading ? (
            <PageState type="loading" title="Carregando histórico" />
          ) : eventsQuery.isError ? (
            <PageState
              type="error"
              title="Não foi possível carregar o histórico"
              action={{
                label: "Tentar novamente",
                onClick: () => void eventsQuery.refetch(),
              }}
            />
          ) : (eventsQuery.data?.data.items ?? []).length ? (
            <>
              <div className={styles.events}>
                {eventsQuery.data!.data.items.map((event) => (
                  <article key={event.id}>
                    <strong>{event.description}</strong>
                    <p>
                      {event.actorName} · {dateTime(event.createdAt)}
                    </p>
                    {event.reason ? (
                      <small>Justificativa: {event.reason}</small>
                    ) : null}
                    <pre>
                      {event.previousValues || event.newValues
                        ? JSON.stringify(
                            {
                              anterior: event.previousValues,
                              novo: event.newValues,
                            },
                            null,
                            2,
                          )
                        : ""}
                    </pre>
                  </article>
                ))}
              </div>
              <div className={styles.pager}>
                <span>
                  Página {eventsPage} de{" "}
                  {eventsQuery.data?.data.totalPages ?? 0} ·{" "}
                  {eventsQuery.data?.data.total ?? 0} eventos
                </span>
                <div>
                  <Button
                    variant="outline"
                    text="Anterior"
                    disabled={eventsPage <= 1}
                    onClick={() =>
                      setEventsPage((value) => Math.max(1, value - 1))
                    }
                  />
                  <Button
                    variant="outline"
                    text="Próxima"
                    disabled={
                      eventsPage >= (eventsQuery.data?.data.totalPages ?? 0)
                    }
                    onClick={() => setEventsPage((value) => value + 1)}
                  />
                </div>
              </div>
            </>
          ) : (
            <PageState type="empty" title="Nenhum evento registrado" />
          )}
        </Card>
      ) : null}
    </PageContainer>
  );
}
