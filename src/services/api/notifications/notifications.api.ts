import { apiClient } from "../api-client";
import type { ApiSuccess } from "../auth/auth.types";

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  entityType: string;
  entityId: string;
  readAt: string | null;
  createdAt: string;
}

export const notificationsApi = {
  list(): Promise<ApiSuccess<NotificationItem[]>> {
    return apiClient.get<ApiSuccess<NotificationItem[]>>("/notifications");
  },
  unreadCount(): Promise<ApiSuccess<{ count: number }>> {
    return apiClient.get<ApiSuccess<{ count: number }>>("/notifications/unread-count");
  },
  markRead(id: string): Promise<ApiSuccess<NotificationItem>> {
    return apiClient.patch<ApiSuccess<NotificationItem>>(`/notifications/${id}/read`, {});
  },
  markAllRead(): Promise<ApiSuccess<{ count: number }>> {
    return apiClient.patch<ApiSuccess<{ count: number }>>("/notifications/read-all", {});
  },
};
