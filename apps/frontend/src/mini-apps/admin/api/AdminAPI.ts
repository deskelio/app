import { api } from '@/utils/axios'
import type { ApiResponse } from '@/types/api'
import type { User } from '@/types/user'
import type { SiteStatus, SiteStatusUpdate } from '@deskelio/shared'
import { Gateway } from '@/utils/gateway'

export type AdminUserUpdate = Partial<Pick<User, 'username' | 'displayName' | 'flags' | 'isDisabled'>>;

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
    static async updateSite(payload: SiteStatusUpdate) {
        const res = await api.patch<ApiResponse<SiteStatus>>('/admin/site', payload);
        Gateway.applySiteStatus(res.data);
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
