"use client";

import { useInfiniteHistory } from "@/hooks/useInfiniteHistory";
import { use, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  ArrowCounterClockwise,
  ArrowsClockwise,
  ChatText,
  CheckCircle,
  NotePencil,
  PencilSimple,
  PlusCircle,
  Trash,
  UploadSimple,
  Paperclip,
} from "@phosphor-icons/react";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import HistoryTimeline, { type HistoryTone } from "@/components/ui/HistoryTimeline/HistoryTimeline";
import IconButton from "@/components/ui/IconButton/IconButton";
import DateTimePicker from "@/components/ui/DateTimePicker/DateTimePicker";
import Modal from "@/components/ui/Modal/Modal";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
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
import TicketAttachments from "@/features/tickets/components/TicketAttachments/TicketAttachments";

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
/**
 * Status oferecidos no "Registrar atualização" (espelha tickets.rules.ts só
 * para montar as opções; o backend revalida transição e permissão em
 * POST /tickets/:id/updates).
 */
const NEXT_STATUSES: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ["IN_PROGRESS", "CLOSED"],
  IN_PROGRESS: ["CLOSED"],
  CLOSED: ["OPEN"],
};
/** Valor da opção "manter status atual" no formulário (não vai para a API). */
const KEEP_STATUS = "KEEP";
const nextStatusOptionLabel: Record<TicketStatus, string> = {
  OPEN: "Aberto (reabrir chamado)",
  IN_PROGRESS: "Em andamento",
  CLOSED: "Concluído",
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
  TICKET_NOTE_ADDED: { tone: "neutral", icon: <ChatText size={14} /> },
  TICKET_DELETED: { tone: "danger", icon: <Trash size={14} /> },
  TICKET_UPDATED: { tone: "neutral", icon: <PencilSimple size={14} /> },
  ATTACHMENT_ADDED: { tone: "info", icon: <Paperclip size={14} /> },
  ATTACHMENT_REMOVED: { tone: "warning", icon: <Paperclip size={14} /> },
  default: { tone: "neutral", icon: <PencilSimple size={14} /> },
};

/** Eventos gerados pelo "Registrar atualização" (com ou sem mudança de status). */
const UPDATE_EVENT_TYPES = new Set([
  "TICKET_STATUS_CHANGED",
  "TICKET_CLOSED",
  "TICKET_REOPENED",
  "TICKET_NOTE_ADDED",
]);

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
    // Atualizações com status: o título é o status registrado; o texto
    // informado (gravado em reason) vira o corpo do evento.
    case "TICKET_STATUS_CHANGED":
      return {
        title: statusName ?? "Status do chamado alterado",
        description: "alterou o status do chamado.",
      };
    case "TICKET_CLOSED":
      return { title: "Concluído", description: "concluiu o chamado." };
    case "TICKET_REOPENED":
      return { title: "Aberto (reaberto)", description: "reabriu o chamado." };
    // Atualização só com descrição: não houve mudança de status.
    case "TICKET_NOTE_ADDED":
      return { title: "Atualização operacional", description: "registrou uma atualização." };
    case "TICKET_DELETED":
      return { title: "Chamado excluído", description: "excluiu o chamado." };
    case "ATTACHMENT_ADDED":
      return { title: "Anexo adicionado", description: event.description };
    case "ATTACHMENT_REMOVED":
      return { title: "Anexo removido", description: event.description };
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
  // A nota guarda o status vigente só como contexto: não é mudança.
  if (event.eventType === "TICKET_NOTE_ADDED") return [];
  if (event.eventType.startsWith("ATTACHMENT_")) return [];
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
    // Chave de idempotência do registro de atualização.
    "requestId",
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
  const [updateOpen, setUpdateOpen] = useState(false);
  // "" = manter o status atual.
  const [updateStatus, setUpdateStatus] = useState<TicketStatus | "">("");
  const [updateDescription, setUpdateDescription] = useState("");
  const [conclusionAt, setConclusionAt] = useState("");
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const statusWriteLock = useRef(false);
  // Uma chave por abertura do formulário: reenvios (duplo clique, retry de
  // rede) não duplicam o registro no backend.
  const updateRequestId = useRef<string | null>(null);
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

  // Permissão por status de destino (a mesma que o backend exige).
  function canMoveTo(target: TicketStatus) {
    return target === "IN_PROGRESS" ? canStart : target === "CLOSED" ? canClose : canReopen;
  }

  function openUpdate() {
    // Sem permissão para notas, a atualização precisa trazer o novo status.
    if (ticket) {
      const firstAllowed = NEXT_STATUSES[ticket.status].find(canMoveTo);
      setUpdateStatus(!(canEdit || canStart) && firstAllowed ? firstAllowed : "");
    }
    setUpdateDescription("");
    setConclusionAt(nowLocalDateTime());
    setUpdateError(null);
    updateRequestId.current = crypto.randomUUID();
    setUpdateOpen(true);
    setMenuOpen(false);
  }

  async function submitUpdate() {
    if (!ticket || statusWriteLock.current) return;
    const description = updateDescription.trim();
    if (!updateStatus && !description) {
      setUpdateError("Informe um novo status ou descreva a atualização.");
      return;
    }
    const closeIso = updateStatus === "CLOSED" ? localDateTimeToIso(conclusionAt) : undefined;
    if (updateStatus === "CLOSED") {
      if (!closeIso) {
        setUpdateError("Informe a data e hora da conclusão.");
        return;
      }
      if (new Date(closeIso).getTime() < new Date(ticket.openedAt).getTime()) {
        setUpdateError("A conclusão não pode ser anterior à abertura.");
        return;
      }
    }
    setUpdateError(null);
    statusWriteLock.current = true;
    setStatusBusy(true);
    try {
      await ticketsApi.registerUpdate(id, {
        ...(updateStatus ? { status: updateStatus } : {}),
        ...(description ? { description } : {}),
        ...(closeIso ? { closedAt: closeIso } : {}),
        requestId: updateRequestId.current ?? crypto.randomUUID(),
      });
      setUpdateOpen(false);
      updateRequestId.current = null;
      toast.success(
        updateStatus
          ? `Atualização registrada. Status: ${statusLabel[updateStatus]}.`
          : "Atualização registrada.",
      );
      await refresh();
    } catch (error) {
      setUpdateError(
        error instanceof Error
          ? error.message
          : "Não foi possível registrar a atualização.",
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

  // Status oferecido conforme permissão (transição e permissão são validadas
  // de novo no backend). Notas exigem editar ou alterar status.
  const allowedNext = NEXT_STATUSES[ticket.status].filter(canMoveTo);
  const canAddNote = canEdit || canStart;
  const canRegisterUpdate = canAddNote || allowedNext.length > 0;
  const statusOptions = [
    { value: KEEP_STATUS, label: `Manter status atual (${statusLabel[ticket.status]})` },
    ...allowedNext.map((status) => ({ value: status, label: nextStatusOptionLabel[status] })),
  ];
  const hasSecondaryActions = canDelete;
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
    if (updateStatus !== "CLOSED") return undefined;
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
            {/* Ação operacional única: nota, mudança de status ou ambos. */}
            {canRegisterUpdate ? (
              <Button
                className={styles.primaryAction}
                text={
                  <>
                    <NotePencil size={18} aria-hidden="true" />
                    Registrar atualização
                  </>
                }
                disabled={statusBusy || deleteBusy}
                onClick={openUpdate}
              />
            ) : null}
            {/* Menu só para ações secundárias. */}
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

      <TicketAttachments ticketId={id} canUpload={canEdit} />

      {canHistory ? (
        <Card title="Histórico do chamado" display="default">
          <HistoryTimeline
            label="Histórico do chamado"
            items={events.items.map((event) => {
              const presentation = eventPresentation(event);
              const visual = TICKET_EVENT_VISUALS[event.eventType] ?? TICKET_EVENT_VISUALS.default;
              const fallback =
                presentation.description.charAt(0).toUpperCase() + presentation.description.slice(1);
              // Em atualizações operacionais o texto informado é o conteúdo
              // principal do evento, não uma "justificativa".
              const isUpdate = UPDATE_EVENT_TYPES.has(event.eventType);
              const note = event.reason?.trim() || null;
              return {
                id: event.id,
                title: presentation.title,
                date: event.createdAt,
                actor: event.actorName,
                description: isUpdate && note ? <p className={styles.updateNote}>{note}</p> : fallback,
                reason: isUpdate ? null : event.reason,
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
        description="Atualize os dados permitidos. O status é alterado em Registrar atualização."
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

      <Drawer
        open={updateOpen}
        title="Registrar atualização"
        description="Registre o andamento do atendimento, uma mudança de status ou os dois. Fica no histórico com seu nome, data e hora."
        onClose={() => {
          if (!statusBusy) setUpdateOpen(false);
        }}
        footer={
          <div className={styles.drawerActions}>
            <Button
              variant="outline"
              text="Cancelar"
              disabled={statusBusy}
              onClick={() => setUpdateOpen(false)}
            />
            <Button
              text={statusBusy ? "Registrando..." : "Registrar atualização"}
              loading={statusBusy}
              disabled={statusBusy || Boolean(statusDateError)}
              onClick={() => void submitUpdate()}
            />
          </div>
        }
      >
        <form
          className={styles.updateForm}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submitUpdate();
          }}
        >
          <div className={styles.currentStatus}>
            <span>Status atual</span>
            <StatusBadge
              label={statusLabel[ticket.status]}
              color={statusColor[ticket.status]}
            />
          </div>
          <Select
            label="Status"
            options={canAddNote ? statusOptions : statusOptions.slice(1)}
            placeholder={null}
            value={updateStatus || KEEP_STATUS}
            disabled={statusBusy || statusOptions.length === 1}
            onChange={(event) => {
              const value = event.target.value;
              setUpdateStatus(value === KEEP_STATUS ? "" : (value as TicketStatus));
              setUpdateError(null);
            }}
          />
          {statusOptions.length === 1 ? (
            <p className={styles.fieldHint}>
              Você não tem permissão para alterar o status deste chamado. Registre apenas a descrição.
            </p>
          ) : null}
          {updateStatus === "CLOSED" ? (
            <DateTimePicker
              label="Data e hora da conclusão"
              required
              value={conclusionAt}
              error={statusDateError}
              disabled={statusBusy}
              onChange={setConclusionAt}
            />
          ) : null}
          <Textarea
            label="Descrição"
            placeholder="Ex.: Equipe está se deslocando para verificação da rota."
            value={updateDescription}
            maxLength={5000}
            rows={5}
            disabled={statusBusy || (!canAddNote && !updateStatus)}
            onChange={(event) => {
              setUpdateDescription(event.target.value);
              setUpdateError(null);
            }}
          />
          <p className={styles.fieldHint}>
            Informe um novo status, uma descrição ou os dois. Sem status novo, o chamado continua{" "}
            {statusLabel[ticket.status]}.
          </p>
          {updateError ? (
            <p className={styles.formError} role="alert">
              {updateError}
            </p>
          ) : null}
        </form>
      </Drawer>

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
