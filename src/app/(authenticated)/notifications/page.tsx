"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import Card from "@/components/ui/Card/Card";
import Button from "@/components/ui/Button/Button";
import PageState from "@/components/ui/PageState/PageState";
import { useToast } from "@/contexts/ToastContext";
import {
  notificationsApi,
  type NotificationItem,
} from "@/services/api/notifications/notifications.api";
import styles from "./page.module.css";

function dateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function NotificationsPage() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: () => notificationsApi.list(),
  });
  const countQuery = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: () => notificationsApi.unreadCount(),
  });
  const mutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      await queryClient.invalidateQueries({
        queryKey: ["notifications", "unread-count"],
      });
    },
    onError: () => toast.error("Não foi possível atualizar a notificação."),
    onSettled: () => setBusyId(null),
  });
  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      await queryClient.invalidateQueries({
        queryKey: ["notifications", "unread-count"],
      });
    },
    onError: () => toast.error("Não foi possível atualizar as notificações."),
  });

  async function openNotification(item: NotificationItem) {
    if (item.readAt === null) {
      setBusyId(item.id);
      await mutation.mutateAsync(item.id).catch(() => undefined);
    }
    if (item.entityType === "IMPLEMENTATION")
      router.push(`/implementations/${item.entityId}`);
    if (item.entityType === "ACTIVITY")
      router.push(`/activities/${item.entityId}`);
  }

  const items = query.data?.data ?? [];
  const unread =
    countQuery.data?.data.count ??
    items.filter((item) => item.readAt === null).length;

  return (
    <PageContainer>
      <PageHeader
        title="Notificações"
        description={
          unread
            ? `${unread} não lida${unread === 1 ? "" : "s"}`
            : "Acompanhe avisos relacionados às suas implantações."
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
        <div className={styles.list}>
          {items.map((item) => (
            <div
              key={item.id}
              className={item.readAt ? undefined : styles.unread}
            >
              <Card title={item.title} display="default">
                <p>{item.message}</p>
                <div className={styles.footer}>
                  <time dateTime={item.createdAt}>
                    {dateTime(item.createdAt)}
                  </time>
                  <Button
                    variant="outline"
                    text={
                      busyId === item.id
                        ? "Abrindo…"
                        : item.entityType === "IMPLEMENTATION"
                          ? "Abrir implantação"
                          : item.entityType === "ACTIVITY"
                            ? "Abrir atividade"
                            : "Marcar como lida"
                    }
                    disabled={busyId === item.id}
                    onClick={() => void openNotification(item)}
                  />
                </div>
              </Card>
            </div>
          ))}
        </div>
      ) : (
        <PageState
          type="empty"
          title="Nenhuma notificação"
          description="Novos avisos aparecerão aqui."
        />
      )}
    </PageContainer>
  );
}
