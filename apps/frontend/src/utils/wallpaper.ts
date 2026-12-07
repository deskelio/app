import { getHomeWallpaperFilename } from '@deskelio/shared'
import { api } from '@/utils/axios'

export const maxWallpaperBytes = 800 * 1024 * 1024;

export const getWallpaperUrl = (id: string | null): string | null => {
    const filename = getHomeWallpaperFilename(id);
    if (!filename) {
        return null;
    }

    const base = new URL(api.defaults.baseURL ?? '/api', window.location.href);

    return new URL(`/public/images/${filename}`, base.origin).href;
};
