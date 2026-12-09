import { api } from '@/utils/axios'
import { Gateway as gateway } from '@/utils/gateway'
import type { ApiResponse } from '@/types/api'
import type { User } from '@/types/user'
import { homeWallpaperFields, widgetImageFields, type HomeWallpaperField, type UserPreferences } from '@deskelio/shared'

export class UserAPI {
    static get api() {
        return api;
    }

    static async deleteAccount() {
        const result = await api.delete('/users/@me');

        gateway.reconnect();

        return result;
    }

    static async getById(userId: string) {
        return await api.get<ApiResponse<User>>(`/users/${userId}`);
    }

    static async updatePreferences(payload: Partial<UserPreferences>, wallpapers?: Partial<Record<HomeWallpaperField, File | null>>, widgetImages: File[] = []) {
        if (widgetImages.length || homeWallpaperFields.some((field) => wallpapers?.[field])) {
            const formData = new FormData();

            formData.set('preferences', JSON.stringify(payload));

            for (const field of homeWallpaperFields) {
                const file = wallpapers?.[field];
                if (file) {
                    formData.set(field, file);
                }
            }

            widgetImageFields.forEach((field, index) => {
                if (widgetImages[index]) {
                    formData.set(field, widgetImages[index]);
                }
            });

            return await api.patch<ApiResponse<UserPreferences>>('/users/@me/preferences', formData, {
                headers: { 'Content-Type': undefined },
                timeout: 60000
            });
        }

        return await api.patch<ApiResponse<UserPreferences>>('/users/@me/preferences', payload);
    }

    static async updateProfile(payload: { username?: string; displayName: string | null; bio?: string | null; pronouns?: string | null; primaryColor?: string; removeAvatar?: boolean; removeBanner?: boolean }, avatar?: File, banner?: File) {
        if (!avatar && !banner) return api.patch<ApiResponse<User>>('/users/@me/profile', payload);
        const formData = new FormData();
        formData.set('profile', JSON.stringify(payload));
        if (avatar) formData.set('avatar', avatar);
        if (banner) formData.set('banner', banner);
        return api.patch<ApiResponse<User>>('/users/@me/profile', formData, {
            headers: { 'Content-Type': undefined }, timeout: 60000
        });
    }

    static async update(userId: string, payload: Partial<User>) {
        return await api.patch<ApiResponse<User>>(`/users/${userId}`, payload);
    }
}
