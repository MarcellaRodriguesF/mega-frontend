"use client";

import { useDialogFocus } from "@/hooks/useDialogFocus";
import { useInfiniteHistory } from "@/hooks/useInfiniteHistory";
import { use, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  ArrowCounterClockwise,
  PlayCircle,
  ArrowsClockwise,
  CheckCircle,
  PencilSimple,
  PlusCircle,
  Trash,
  UploadSimple,
} from "@phosphor-icons/react";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import HistoryTimeline, { type HistoryTone } from "@/components/ui/HistoryTimeline/HistoryTimeline";
import IconButton from "@/components/ui/IconButton/IconButton";
import Input from "@/components/ui/Input/Input";
import Modal from "@/components/ui/Modal/Modal";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Textarea from "@/components/ui/Textarea/Textarea";
import Drawer from "@/components/layout/Drawer/Drawer";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import TicketFormFields, {
  localDateTimeToIso,
  localDateTimeValue,
  type TicketFormValues,
} from "@/components/tickets/TicketFormFields";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { ticketsApi } from "@/services/api/tickets/tickets.api";
import type {
  Ticket,
  TicketEvent,
  TicketStatus,
} from "@/services/api/tickets/tickets.types";
import styles from "./page.module.css";

const statusLabel: Record<TicketStatus, string> = {
  OPEN: "Aberto",
  IN_PROGRESS: "Em andamento",
  CLOSED: "Concluído",
};
const statusColor: Record<TicketStatus, "blue" | "yellow" | "green"> = {
  OPEN: "blue",
  IN_PROGRESS: "yellow",
  CLOSED: "green",
};
const statusActionLabel: Record<"start" | "close" | "reopen", string> = {
  start: "Iniciar atendimento",
  close: "Concluir chamado",
  reopen: "Reabrir chamado",
};
/** Explicação do diálogo e feedback de cada ação (o registro vem da transição de status). */
const statusActionText: Record<"start" | "close" | "reopen", { description: string; success: string }> = {
  start: {
    description: "O chamado passa para Em andamento. O início do atendimento fica no histórico com seu nome, data e hora.",
    success: "Atendimento iniciado.",
  },
  close: {
    description: "O chamado passa para Concluído. A conclusão fica no histórico com seu nome, data e hora.",
    success: "Chamado concluído.",
  },
  reopen: {
    description: "O chamado volta para Aberto. A reabertura fica no histórico com seu nome, data e hora.",
    success: "Chamado reaberto.",
  },
};
const fieldLabels: Record<string, string> = {
  name: "Nome do chamado",
  number: "Número",
  description: "Descrição",
  companyId: "Cliente",
  unitId: "Unidade",
  providerId: "Provedor",
  reasonId: "Motivo",
  assignedToId: "Responsável",
  status: "Status",
  openedAt: "Data de abertura",
  closedAt: "Data de conclusão",
};

function dateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function nowLocalDateTime() {
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return now.toISOString().slice(0, 16);
}

function initialFormValues(ticket: Ticket): TicketFormValues {
  return {
    name: ticket.name,
    description: ticket.description ?? "",
    companyId: ticket.companyId,
    unitId: ticket.unitId ?? "",
    providerId: ticket.providerId,
    reasonId: ticket.reasonId,
    assignedToId: ticket.assignedToId ?? "",
    status: ticket.status,
    openedAt: localDateTimeValue(ticket.openedAt),
    closedAt: localDateTimeValue(ticket.closedAt),
  };
}

function eventFieldLabel(field: string) {
  return (
    fieldLabels[field] ??
    field
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/^./, (character) => character.toUpperCase())
  );
}

/** Ícone e cor do evento na linha do tempo (só apresentação). */
const TICKET_EVENT_VISUALS: Record<string, { tone: HistoryTone; icon: ReactNode }> = {
  TICKET_CREATED: { tone: "info", icon: <PlusCircle size={14} /> },
  TICKET_IMPORTED: { tone: "info", icon: <UploadSimple size={14} /> },
  TICKET_STATUS_CHANGED: { tone: "info", icon: <ArrowsClockwise size={14} /> },
  TICKET_CLOSED: { tone: "primary", icon: <CheckCircle size={14} /> },
  TICKET_REOPENED: { tone: "warning", icon: <ArrowCounterClockwise size={14} /> },
  TICKET_DELETED: { tone: "danger", icon: <Trash size={14} /> },
  TICKET_UPDATED: { tone: "neutral", icon: <PencilSimple size={14} /> },
  default: { tone: "neutral", icon: <PencilSimple size={14} /> },
};

function eventPresentation(event: TicketEvent) {
  const status = event.newValues?.status;
  const statusName =
    typeof status === "string" && status in statusLabel
      ? statusLabel[status as TicketStatus]
      : null;
  switch (event.eventType) {
    case "TICKET_CREATED":
      return { title: "Chamado aberto", description: "registrou o chamado." };
    case "TICKET_IMPORTED":
      return { title: "Chamado importado", description: "importou o chamado." };
    case "TICKET_STATUS_CHANGED":
      // Aberto -> Em andamento é o início do atendimento.
      if (event.previousValues?.status === "OPEN" && status === "IN_PROGRESS") {
        return { title: "Atendimento iniciado", description: "iniciou o atendimento." };
      }
      return {
        title:
          statusName === "Em andamento"
            ? "Chamado colocado em andamento"
            : "Status do chamado alterado",
        description: statusName
          ? `alterou o status para ${statusName}.`
          : "alterou o status do chamado.",
      };
    case "TICKET_CLOSED":
      return { title: "Chamado concluído", description: "concluiu o chamado." };
    case "TICKET_REOPENED":
      return { title: "Chamado reaberto", description: "reabriu o chamado." };
    case "TICKET_DELETED":
      return { title: "Chamado excluído", description: "excluiu o chamado." };
    case "TICKET_UPDATED":
      return {
        title: "Chamado atualizado",
        description: "atualizou as informações do chamado.",
      };
    default:
      return {
        title: "Atualização do chamado",
        description: "registrou uma alteração no chamado.",
      };
  }
}

function eventValue(
  value: unknown,
  field: string,
  ticket: Ticket,
  recordedName?: unknown,
): string {
  if (value === null || value === undefined || value === "")
    return "Não informado";
  if (field === "status" && typeof value === "string" && value in statusLabel)
    return statusLabel[value as TicketStatus];
  if (
    (field === "openedAt" || field === "closedAt") &&
    typeof value === "string"
  )
    return dateTime(value);
  if (field === "companyId")
    return typeof recordedName === "string"
      ? recordedName
      : value === ticket.companyId
        ? ticket.company.tradeName
        : "Outro cliente";
  if (field === "unitId")
    return typeof recordedName === "string"
      ? recordedName
      : value === ticket.unitId
        ? (ticket.unit?.name ?? "Não informada")
        : "Outra unidade";
  if (field === "providerId")
    return typeof recordedName === "string"
      ? recordedName
      : value === ticket.providerId
        ? ticket.provider.name
        : "Outro provedor";
  if (field === "reasonId")
    return typeof recordedName === "string"
      ? recordedName
      : value === ticket.reasonId
        ? ticket.reason.name
        : "Outro motivo";
  if (field === "assignedToId")
    return typeof recordedName === "string"
      ? recordedName
      : value === ticket.assignedToId
        ? ticket.assignedTo?.name || ticket.assignedTo?.email || "Não atribuído"
        : "Outro responsável";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (Array.isArray(value))
    return value.map((item) => eventValue(item, field, ticket)).join(", ");
  if (typeof value === "object")
    return Object.entries(value)
      .map(
        ([key, item]) =>
          `${eventFieldLabel(key)}: ${eventValue(item, key, ticket)}`,
      )
      .join(" · ");
  return String(value);
}

function eventChanges(event: TicketEvent, ticket: Ticket) {
  const previous = event.previousValues ?? {};
  const next = event.newValues ?? {};
  const recordedNameFields: Record<string, string> = {
    companyId: "companyName",
    unitId: "unitName",
    providerId: "providerName",
    reasonId: "reasonName",
    assignedToId: "assignedToName",
  };
  const recordedNameKeys = new Set(Object.values(recordedNameFields));
  const internalAuditKeys = new Set([
    ...recordedNameKeys,
    "deletedAt",
    "deletedById",
    "deletedByName",
    // Rótulo do status gravado junto do status: duplicado e técnico.
    "label",
  ]);
  // Criação/importação não têm "antes": mostra só os valores preenchidos.
  const isCreation = Object.keys(previous).length === 0;
  const keys = [...new Set([...Object.keys(previous), ...Object.keys(next)])];
  return keys
    .filter((key) => !internalAuditKeys.has(key) && previous[key] !== next[key])
    .map((key) => ({
      label: eventFieldLabel(key),
      before: isCreation
        ? null
        : eventValue(
            previous[key],
            key,
            ticket,
            previous[recordedNameFields[key] ?? ""],
          ),
      after: eventValue(
        next[key],
        key,
        ticket,
        next[recordedNameFields[key] ?? ""],
      ),
    }))
    .filter((change) =>
      isCreation ? change.after !== "Não informado" : change.before !== change.after,
    );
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
  const canDelete = hasPermission(PERMISSIONS.TICKETS_DELETE);
  const canHistory = hasPermission(PERMISSIONS.TICKETS_HISTORY);

  const [editing, setEditing] = useState(false);
  const [editValues, setEditValues] = useState<TicketFormValues | null>(null);
  const [statusConfirmation, setStatusConfirmation] = useState<
    "start" | "close" | "reopen" | null
  >(null);
  const [statusReason, setStatusReason] = useState("");
  const [conclusionAt, setConclusionAt] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const statusDialogRef = useDialogFocus<HTMLElement>(
    statusConfirmation !== null,
    () => {
      if (!statusBusy) setStatusConfirmation(null);
    },
  );
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const statusWriteLock = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const ticketQuery = useQuery({
    queryKey: ["ticket", id],
    queryFn: () => ticketsApi.findById(id),
    enabled: canAccess,
  });
  const ticket = ticketQuery.data?.data;
  // 10 eventos por vez com "Ver mais"; ["ticket-events", id] continua sendo
  // o prefixo invalidado pelas ações do chamado.
  const events = useInfiniteHistory({
    queryKey: ["ticket-events", id],
    fetchPage: async (page, pageSize) => (await ticketsApi.events(id, page, pageSize)).data,
    enabled: canAccess && canHistory,
  });
  const catalogsQuery = useQuery({
    queryKey: ["tickets-catalogs"],
    queryFn: () => ticketsApi.catalogs(),
    enabled: canEdit,
  });
  const reasonsQuery = useQuery({
    queryKey: ["ticket-reasons", true],
    queryFn: () => ticketsApi.reasons(true),
    enabled: canEdit,
  });
  const unitsQuery = useQuery({
    queryKey: ["ticket-units", editValues?.companyId],
    queryFn: () => ticketsApi.units(editValues!.companyId),
    enabled: canEdit && editing && Boolean(editValues?.companyId),
  });

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["ticket", id] }),
      queryClient.invalidateQueries({ queryKey: ["ticket-events", id] }),
      queryClient.invalidateQueries({ queryKey: ["tickets"] }),
      queryClient.invalidateQueries({ queryKey: ["tickets-stats"] }),
      queryClient.invalidateQueries({ queryKey: ["tickets-dashboard-stats"] }),
    ]);
  }

  function beginEdit() {
    if (!ticket) return;
    setEditValues(initialFormValues(ticket));
    setEditing(true);
    setMenuOpen(false);
  }

  async function saveEdit() {
    if (!ticket || !editValues || savingEdit) return;
    const openedAt = localDateTimeToIso(editValues.openedAt);
    if (!openedAt) {
      toast.error("Informe uma data de abertura válida.");
      return;
    }
    const closedAt = localDateTimeToIso(editValues.closedAt);
    if (ticket.status === "CLOSED" && !closedAt) {
      toast.error("Informe uma data de conclusão válida.");
      return;
    }
    if (
      closedAt &&
      new Date(closedAt).getTime() < new Date(openedAt).getTime()
    ) {
      toast.error("A conclusão não pode ser anterior à abertura.");
      return;
    }
    try {
      setSavingEdit(true);
      await ticketsApi.update(id, {
        ...(editValues.name.trim() ? { name: editValues.name.trim() } : {}),
        description: editValues.description.trim(),
        companyId: editValues.companyId,
        unitId: editValues.unitId || null,
        providerId: editValues.providerId,
        reasonId: editValues.reasonId,
        assignedToId: editValues.assignedToId || null,
        openedAt,
        ...(ticket.status === "CLOSED" &&
        canClose &&
        closedAt &&
        new Date(closedAt).getTime() !==
          new Date(ticket.closedAt ?? "").getTime()
          ? { closedAt }
          : {}),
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
    } finally {
      setSavingEdit(false);
    }
  }

  function openStatusConfirmation(action: "start" | "close" | "reopen") {
    setStatusReason("");
    setConclusionAt(action === "close" ? nowLocalDateTime() : "");
    setStatusConfirmation(action);
    setMenuOpen(false);
  }

  async function confirmStatusChange() {
    if (!statusConfirmation || !ticket || statusWriteLock.current) return;
    const closeIso = localDateTimeToIso(conclusionAt);
    if (statusConfirmation === "close") {
      if (!closeIso) {
        toast.error("Informe a data e hora da conclusão.");
        return;
      }
      if (new Date(closeIso).getTime() < new Date(ticket.openedAt).getTime()) {
        toast.error("A conclusão não pode ser anterior à abertura.");
        return;
      }
    }
    statusWriteLock.current = true;
    setStatusBusy(true);
    try {
      if (statusConfirmation === "start") {
        await ticketsApi.start(id, statusReason.trim() || undefined);
      } else if (statusConfirmation === "close") {
        await ticketsApi.close(id, {
          ...(statusReason.trim() ? { reason: statusReason.trim() } : {}),
          closedAt: closeIso,
        });
      } else {
        await ticketsApi.reopen(id, statusReason.trim() || undefined);
      }
      setStatusConfirmation(null);
      toast.success(statusActionText[statusConfirmation].success);
      await refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível alterar o status.",
      );
    } finally {
      statusWriteLock.current = false;
      setStatusBusy(false);
    }
  }

  async function confirmDelete() {
    if (!canDelete || deleteBusy) return;
    try {
      setDeleteBusy(true);
      await ticketsApi.delete(id);
      toast.success("Chamado excluído.");
      setDeleteOpen(false);
      void refresh();
      router.push("/tickets");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível excluir o chamado.",
      );
    } finally {
      setDeleteBusy(false);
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

  // Ações conforme status + permissão (a transição é validada de novo no backend).
  const primaryStatusAction =
    ticket.status === "OPEN" && canStart
      ? "start"
      : ticket.status === "IN_PROGRESS" && canClose
        ? "close"
        : null;
  const canReopenNow = ticket.status === "CLOSED" && canReopen;
  const hasSecondaryActions = canReopenNow || canDelete;
  const editDateError =
    editValues?.closedAt &&
    editValues.openedAt &&
    new Date(editValues.closedAt).getTime() <
      new Date(editValues.openedAt).getTime()
      ? "A conclusão não pode ser anterior à abertura."
      : undefined;
  const canSaveEdit = Boolean(
    editValues?.companyId &&
    editValues.providerId &&
    editValues.reasonId &&
    editValues.openedAt &&
    (ticket.status !== "CLOSED" || Boolean(editValues.closedAt)) &&
    !editDateError &&
    !catalogsQuery.isLoading &&
    !catalogsQuery.isError &&
    !reasonsQuery.isLoading &&
    !reasonsQuery.isError &&
    !unitsQuery.isLoading &&
    !unitsQuery.isError,
  );
  const statusDateError = (() => {
    const iso = localDateTimeToIso(conclusionAt);
    return iso && new Date(iso).getTime() < new Date(ticket.openedAt).getTime()
      ? "A conclusão não pode ser anterior à abertura."
      : undefined;
  })();

  return (
    <PageContainer>
      <PageHeader
        title={ticket.name}
        description={`Registrado por ${ticket.creatorName} em ${dateTime(ticket.createdAt)}.`}
        action={
          <div className={styles.headerActions}>
            <span className={styles.ticketNumber}>#{ticket.number}</span>
            <StatusBadge
              label={statusLabel[ticket.status]}
              color={statusColor[ticket.status]}
            />
            {canEdit ? (
              <IconButton
                action="edit"
                label="Editar chamado"
                onClick={beginEdit}
                disabled={statusBusy || deleteBusy}
              />
            ) : null}
            {/* Ação operacional do status atual, visível no cabeçalho. */}
            {primaryStatusAction ? (
              <Button
                className={styles.primaryAction}
                text={
                  <>
                    {primaryStatusAction === "start" ? (
                      <PlayCircle size={18} aria-hidden="true" />
                    ) : (
                      <CheckCircle size={18} aria-hidden="true" />
                    )}
                    {statusActionLabel[primaryStatusAction]}
                  </>
                }
                disabled={statusBusy || deleteBusy}
                onClick={() => openStatusConfirmation(primaryStatusAction)}
              />
            ) : null}
            {/* Menu só para ações secundárias (reabrir, excluir). */}
            {hasSecondaryActions ? (
            <div className={styles.menu} ref={menuRef}>
              <IconButton
                action="more"
                label="Mais ações do chamado"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-controls="ticket-actions-menu"
                onClick={() => setMenuOpen((open) => !open)}
                disabled={statusBusy || deleteBusy}
              />
              {menuOpen ? (
                <div
                  className={styles.menuItems}
                  id="ticket-actions-menu"
                  role="menu"
                  aria-label="Mais ações do chamado"
                >
                  {canReopenNow ? (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={statusBusy || deleteBusy}
                      onClick={() => openStatusConfirmation("reopen")}
                    >
                      {statusActionLabel.reopen}
                    </button>
                  ) : null}
                  {canDelete ? (
                    <button
                      type="button"
                      role="menuitem"
                      className={styles.dangerAction}
                      disabled={statusBusy || deleteBusy}
                      onClick={() => {
                        setMenuOpen(false);
                        setDeleteOpen(true);
                      }}
                    >
                      Excluir chamado
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
            ) : null}
          </div>
        }
      />

      <Card title="Detalhes do chamado">
        <dl className={styles.detailGrid}>
          <div>
            <dt>Cliente</dt>
            <dd>{ticket.company.tradeName}</dd>
          </div>
          <div>
            <dt>Unidade</dt>
            <dd>{ticket.unit?.name ?? "Não informada"}</dd>
          </div>
          <div>
            <dt>Provedor</dt>
            <dd>{ticket.provider.name}</dd>
          </div>
          <div>
            <dt>Motivo</dt>
            <dd>{ticket.reason.name}</dd>
          </div>
          <div>
            <dt>Responsável</dt>
            <dd>
              {ticket.assignedTo?.name ||
                ticket.assignedTo?.email ||
                "Não atribuído"}
            </dd>
          </div>
          <div>
            <dt>Data de abertura</dt>
            <dd>{dateTime(ticket.openedAt)}</dd>
          </div>
          <div>
            <dt>Data de conclusão</dt>
            <dd>{dateTime(ticket.closedAt)}</dd>
          </div>
          <div>
            <dt>
              {ticket.status === "CLOSED"
                ? "Duração corrida (24/7)"
                : "Duração em andamento (parcial)"}
            </dt>
            <dd>
              {ticket.durationLabel} ({ticket.durationSeconds} s)
            </dd>
          </div>
          <div>
            <dt>Criado por</dt>
            <dd>{ticket.creatorName}</dd>
          </div>
        </dl>
        {ticket.description?.trim() ? (
          <section className={styles.descriptionBlock}>
            <h2>Descrição</h2>
            <p>{ticket.description}</p>
          </section>
        ) : null}
      </Card>

      {canHistory ? (
        <Card title="Histórico do chamado" display="default">
          <HistoryTimeline
            label="Histórico do chamado"
            items={events.items.map((event) => {
              const presentation = eventPresentation(event);
              const visual = TICKET_EVENT_VISUALS[event.eventType] ?? TICKET_EVENT_VISUALS.default;
              return {
                id: event.id,
                title: presentation.title,
                date: event.createdAt,
                actor: event.actorName,
                description: presentation.description.charAt(0).toUpperCase() + presentation.description.slice(1),
                reason: event.reason,
                changes: eventChanges(event, ticket),
                tone: visual.tone,
                icon: visual.icon,
              };
            })}
            isLoading={events.isLoading}
            isError={events.isError}
            onRetry={events.retry}
            total={events.total}
            hasMore={events.hasMore}
            loadingMore={events.loadingMore}
            onLoadMore={events.loadMore}
          />
        </Card>
      ) : null}

      <Drawer
        open={editing}
        title="Editar chamado"
        description="Atualize os dados permitidos. O status é alterado pelas ações do chamado."
        onClose={() => {
          if (!savingEdit) setEditing(false);
        }}
        footer={
          <div className={styles.drawerActions}>
            <Button
              variant="outline"
              text="Cancelar"
              disabled={savingEdit}
              onClick={() => setEditing(false)}
            />
            <Button
              text="Salvar alterações"
              loading={savingEdit}
              disabled={!canSaveEdit || savingEdit}
              onClick={() => void saveEdit()}
            />
          </div>
        }
      >
        {catalogsQuery.isLoading || reasonsQuery.isLoading ? (
          <PageState type="loading" title="Carregando dados para edição" />
        ) : catalogsQuery.isError || reasonsQuery.isError ? (
          <PageState
            type="error"
            title="Não foi possível carregar os dados para edição"
            action={{
              label: "Tentar novamente",
              onClick: () => {
                void catalogsQuery.refetch();
                void reasonsQuery.refetch();
              },
            }}
          />
        ) : editValues && catalogsQuery.data && reasonsQuery.data ? (
          <>
            <TicketFormFields
              values={editValues}
              onChange={(field, value) =>
                setEditValues((current) =>
                  current ? { ...current, [field]: value } : current,
                )
              }
              catalogs={catalogsQuery.data.data}
              reasons={reasonsQuery.data.data}
              units={unitsQuery.data?.data ?? []}
              unitsLoading={unitsQuery.isLoading}
              dateError={editDateError}
              canEditClosedAt={canClose}
            />
            {unitsQuery.isError ? (
              <PageState
                type="error"
                title="Não foi possível carregar as unidades"
                action={{
                  label: "Tentar novamente",
                  onClick: () => void unitsQuery.refetch(),
                }}
              />
            ) : null}
          </>
        ) : null}
      </Drawer>

      {statusConfirmation ? (
        <div className={styles.confirmOverlay}>
          <section
            ref={statusDialogRef}
            tabIndex={-1}
            className={styles.confirmDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-confirm-title"
            aria-describedby="status-confirm-description"
          >
            <h2 id="status-confirm-title">
              {statusActionLabel[statusConfirmation]}
            </h2>
            <p id="status-confirm-description">
              {statusActionText[statusConfirmation].description}
            </p>
            {statusConfirmation === "close" ? (
              <Input
                label="Data e hora da conclusão"
                type="datetime-local"
                required
                value={conclusionAt}
                error={statusDateError}
                onChange={(event) => setConclusionAt(event.target.value)}
              />
            ) : null}
            <Textarea
              label="Justificativa (opcional)"
              value={statusReason}
              maxLength={2000}
              rows={3}
              onChange={(event) => setStatusReason(event.target.value)}
            />
            <div className={styles.dialogActions}>
              <Button
                variant="outline"
                text="Cancelar"
                disabled={statusBusy}
                onClick={() => setStatusConfirmation(null)}
              />
              <Button
                text={statusBusy ? "Atualizando..." : statusActionLabel[statusConfirmation]}
                loading={statusBusy}
                disabled={
                  statusBusy ||
                  (statusConfirmation === "close" &&
                    (!conclusionAt || Boolean(statusDateError)))
                }
                onClick={() => void confirmStatusChange()}
              />
            </div>
          </section>
        </div>
      ) : null}

      <Modal
        open={deleteOpen}
        title="Excluir chamado"
        description={`Tem certeza de que deseja excluir o chamado #${ticket.number}? Esta ação não pode ser desfeita.`}
        confirmText="Excluir chamado"
        variant="danger"
        isLoading={deleteBusy}
        onConfirm={confirmDelete}
        onClose={() => {
          if (!deleteBusy) setDeleteOpen(false);
        }}
      />
    </PageContainer>
  );
}
