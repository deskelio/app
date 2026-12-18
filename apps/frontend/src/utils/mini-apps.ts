import { lazy } from 'react'
import type { MiniAppEntryLoader, MiniAppManifest } from '@deskelio/sdk'
import { hasFlag, UserFlags, type Language, type HomeAppPath } from '@deskelio/shared'
import i18n from '@/i18n'

export interface AppManifest extends Pick<MiniAppManifest, 'Icon'> {
    name: { en: string } & Partial<Record<Language, string>>;
    requiredFlags?: number;
}

interface AppUser {
    flags: number;
}

export const canAccessApp = (app: Pick<AppManifest, 'requiredFlags'>, user: AppUser | null): boolean =>
    !!user && !hasFlag(user.flags, UserFlags.DISABLED) && hasFlag(user.flags, app.requiredFlags ?? 0);

const manifests = import.meta.glob<AppManifest>('../mini-apps/*/manifest.ts', {
    eager: true,
    import: 'default',
});
const entries = import.meta.glob<Awaited<ReturnType<MiniAppEntryLoader>>>('../mini-apps/*/entry.tsx');
const loadTranslations = (id: string) => new Promise<void>((resolve, reject) => {
    i18n.loadNamespaces(id, (error) => {
        if (error) {
            reject(error);
        }
        else {
            resolve();
        }
    });
});

export const appDefinitions = Object.entries(manifests).map(([file, manifest]) => {
    const id = file.split('/')[2];
    const load = entries[`../mini-apps/${id}/entry.tsx`];
    if (!load) {
        throw new Error(`Missing entry.tsx for app: ${id}`);
    }

    return {
        ...manifest,
        id,
        path: `/apps/${id}` as HomeAppPath,
        Component: lazy(async () => {
            const [entry] = await Promise.all([load(), loadTranslations(id)]);
            return entry;
        }),
    };
});

export const getAppDefinition = (id: string | undefined) => appDefinitions.find((app) => app.id === id);
