"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import ContextHelp from "@/features/help/components/ContextHelp";
import Card from "@/components/ui/Card/Card";
import Button from "@/components/ui/Button/Button";
import PageState from "@/components/ui/PageState/PageState";
import Tabs from "@/components/ui/Tabs/Tabs";
import { useToast } from "@/contexts/ToastContext";
import {
  clampPage,
  notificationActionLabel,
  notificationHref,
  parseReadFilter,
  type NotificationReadFilter,
} from "@/features/notifications/notification-links";
import {
  notificationsApi,
  type NotificationItem,
} from "@/services/api/notifications/notifications.api";
import styles from "./page.module.css";

const PAGE_SIZE = 20;

function dateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

const EMPTY_TEXT: Record<NotificationReadFilter, { title: string; description: string }> = {
  all: { title: "Nenhuma notificação", description: "Novos avisos aparecerão aqui." },
  unread: { title: "Nenhuma notificação não lida", description: "Você está em dia." },
  read: { title: "Nenhuma notificação lida", description: "As notificações lidas aparecem aqui." },
};

function NotificationsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filtro e página na URL: preservados ao voltar de uma implantação/atividade.
  const status = parseReadFilter(searchParams.get("status"));
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  function navigate(next: { status?: NotificationReadFilter; page?: number }) {
    const params = new URLSearchParams();
    const nextStatus = next.status ?? status;
    const nextPage = next.page ?? page;
    if (nextStatus !== "all") params.set("status", nextStatus);
    if (nextPage > 1) params.set("page", String(nextPage));
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const query = useQuery({
    queryKey: ["notifications", "list", { status, page }],
    queryFn: () => notificationsApi.list({ status, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  async function refreshAll() {
    // Lista e contador (badge) compartilham o prefixo ["notifications"].
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  const mutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: refreshAll,
    onError: () => toast.error("Não foi possível atualizar a notificação."),
    onSettled: () => setBusyId(null),
  });
  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: async () => {
      await refreshAll();
      if (status === "unread") navigate({ page: 1 });
      toast.success("Todas as notificações foram marcadas como lidas.");
    },
    onError: () => toast.error("Não foi possível atualizar as notificações."),
  });

  async function openNotification(item: NotificationItem) {
    if (!item.read) {
      setBusyId(item.id);
      await mutation.mutateAsync(item.id).catch(() => undefined);
    }
    const href = notificationHref(item.entityType, item.entityId);
    if (href) router.push(href);
  }

  const data = query.data?.data;
  const items = data?.items ?? [];
  const unread = data?.unreadCount ?? 0;
  const totalPages = data?.totalPages ?? 0;

  // Página além do fim (ex.: depois de ler a última não lida da última página).
  const outOfRange = Boolean(data) && totalPages > 0 && page > totalPages;
  useEffect(() => {
    if (outOfRange) navigate({ page: clampPage(page, totalPages) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- corrige apenas a página
  }, [outOfRange, page, totalPages]);

  return (
    <PageContainer>
      <PageHeader
        title="Notificações"
        help={<ContextHelp context="notifications" />}
        description={
          unread
            ? `${unread} não lida${unread === 1 ? "" : "s"}`
            : "Acompanhe avisos relacionados às suas implantações, atividades e chamados."
        }
        action={
          unread ? (
            <Button
              variant="outline"
              text={
                markAllMutation.isPending
                  ? "Atualizando..."
                  : "Marcar todas como lidas"
              }
              disabled={markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            />
          ) : undefined
        }
      />
      <Tabs
        value={status}
        onChange={(value) => navigate({ status: parseReadFilter(value), page: 1 })}
        items={[
          { value: "all", label: "Todas" },
          { value: "unread", label: unread ? `Não lidas (${unread})` : "Não lidas" },
          { value: "read", label: "Lidas" },
        ]}
      />
      {query.isLoading ? (
        <PageState type="loading" title="Carregando notificações" />
      ) : query.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar as notificações"
          action={{
            label: "Tentar novamente",
            onClick: () => void query.refetch(),
          }}
        />
      ) : items.length ? (
        <>
          <div className={styles.list} aria-busy={query.isFetching}>
            {items.map((item) => {
              const href = notificationHref(item.entityType, item.entityId);
              return (
                <div
                  key={item.id}
                  className={item.read ? undefined : styles.unread}
                >
                  <Card title={item.title} display="default">
                    <p>{item.message}</p>
                    <div className={styles.footer}>
                      <time dateTime={item.createdAt}>
                        {dateTime(item.createdAt)}
                        {item.read ? " · lida" : " · não lida"}
                      </time>
                      {href || !item.read ? (
                        <Button
                          variant="outline"
                          text={
                            busyId === item.id
                              ? "Abrindo…"
                              : href
                                ? notificationActionLabel(item.entityType)
                                : "Marcar como lida"
                          }
                          disabled={busyId === item.id}
                          onClick={() => void openNotification(item)}
                        />
                      ) : null}
                    </div>
                  </Card>
                </div>
              );
            })}
          </div>
          {totalPages > 1 ? (
            <div className={styles.pager}>
              <span>
                Página {data?.page ?? page} de {totalPages} · {data?.total ?? 0} notificações
              </span>
              <div className={styles.pagerActions}>
                <button type="button" onClick={() => navigate({ page: page - 1 })} disabled={page <= 1}>
                  Anterior
                </button>
                <button type="button" onClick={() => navigate({ page: page + 1 })} disabled={page >= totalPages}>
                  Próxima
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <PageState
          type="empty"
          title={EMPTY_TEXT[status].title}
          description={EMPTY_TEXT[status].description}
        />
      )}
    </PageContainer>
  );
}

export default function NotificationsPage() {
  // useSearchParams exige limite de Suspense no build de produção.
  return (
    <Suspense
      fallback={
        <PageContainer>
          <PageState type="loading" title="Carregando notificações" />
        </PageContainer>
      }
    >
      <NotificationsContent />
    </Suspense>
  );
}
