import { apiClient } from "../api-client";
import type { ApiSuccess } from "../auth/auth.types";

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  /** IMPLEMENTATION, ACTIVITY ou TICKET (antigas podem ter outros valores). */
  entityType: string;
  entityId: string;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPage {
  items: NotificationItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  unreadCount: number;
}

export const notificationsApi = {
  /** Paginada no backend; `status` filtra lidas/não lidas. */
  list(params: { page?: number; pageSize?: number; status?: "all" | "unread" | "read" } = {}): Promise<ApiSuccess<NotificationPage>> {
    const query = new URLSearchParams({
      page: String(params.page ?? 1),
      pageSize: String(params.pageSize ?? 20),
      status: params.status ?? "all",
    });
    return apiClient.get<ApiSuccess<NotificationPage>>(`/notifications?${query.toString()}`);
  },
  unreadCount(): Promise<ApiSuccess<{ count: number }>> {
    return apiClient.get<ApiSuccess<{ count: number }>>("/notifications/unread-count");
  },
  markRead(id: string): Promise<ApiSuccess<NotificationItem>> {
    return apiClient.patch<ApiSuccess<NotificationItem>>(`/notifications/${id}/read`, {});
  },
  markAllRead(): Promise<ApiSuccess<{ updated: number }>> {
    return apiClient.patch<ApiSuccess<{ updated: number }>>("/notifications/read-all", {});
  },
};
