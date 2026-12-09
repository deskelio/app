import { api } from '@/utils/axios'
import type { ApiResponse } from '@/types/api'
import type { User } from '@/types/user'
import type { MonitoringMetrics, MaintenanceState, MaintenanceUpdate } from '@deskelio/shared'
import { Gateway } from '@/utils/gateway'

export type AdminUserUpdate = Partial<Pick<User, 'username' | 'displayName' | 'flags'>> & Partial<Record<'avatar' | 'banner' | 'bio' | 'pronouns', null>> & { primaryColor?: '#5865f2' };

export type UserStatus = 'all' | 'active' | 'disabled';

export interface AdminUser extends User {
    lastActiveAt: string | null;
    isOnline: boolean;
}

export interface UserSearchResponse extends ApiResponse<AdminUser[]> {
    meta: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

export class AdminAPI {
    static async monitoring(signal?: AbortSignal) {
        return await api.get<ApiResponse<MonitoringMetrics>>('/admin/monitoring', { signal });
    }

    static async updateMaintenance(payload: MaintenanceUpdate) {
        const res = await api.patch<ApiResponse<MaintenanceState>>('/admin/maintenance', payload);
        Gateway.applyMaintenance(res.data);
        return res;
    }

    static async searchUsers(q: string, page: number, status: UserStatus = 'all', signal?: AbortSignal) {
        return await api.get<UserSearchResponse>('/admin/users', {
            params: {
                q,
                page,
                status,
                limit: 20
            },
            signal
        });
    }

    static async updateUser(userId: string, payload: AdminUserUpdate) {
        return await api.patch<ApiResponse<User>>(`/admin/users/${encodeURIComponent(String(userId))}`, payload);
    }

    static async deleteUser(userId: string) {
        return await api.delete(`/admin/users/${encodeURIComponent(String(userId))}`);
    }
}
