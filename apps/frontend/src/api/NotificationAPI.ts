import { api } from '@/utils/axios'
import type { ApiResponse } from '@/types/api'
import type { CreateNotification, NotificationPage, NotificationSummary, UserNotification } from '@deskelio/shared'

export class NotificationAPI {
    static summary(signal?: AbortSignal) {
        return api.get<ApiResponse<NotificationSummary>>('/notifications/summary', { signal });
    }

    static list(page = 1, unread = false, signal?: AbortSignal) {
        return api.get<NotificationPage>('/notifications', {
            params: { page, unread: String(unread) },
            signal
        });
    }

    static read(id: string) {
        return api.patch<ApiResponse<NotificationSummary>>(`/notifications/${id}/read`);
    }

    static readAll() {
        return api.patch<ApiResponse<NotificationSummary>>('/notifications/read-all');
    }

    static adminList(page = 1, signal?: AbortSignal) {
        return api.get<NotificationPage>('/admin/notifications', {
            params: { page },
            signal
        });
    }

    static publish(payload: CreateNotification) {
        return api.post<ApiResponse<UserNotification>>('/admin/notifications', payload);
    }

    static remove(id: string) {
        return api.delete(`/admin/notifications/${id}`);
    }
}
