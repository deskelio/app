import { lazy, type ComponentType } from 'react'
import { hasFlag, UserFlags, type Language, type HomeAppPath } from '@deskelio/shared'
import i18n from '@/i18n'
import type { IconType } from 'react-icons'

export interface AppManifest {
    name: { en: string } & Partial<Record<Language, string>>;
    Icon: IconType;
    // Bitmask: all specified flags must be present. Omit for any signed-in user.
    requiredFlags?: number;
    redirects?: Record<string, string>;
}

type AppUser = { flags: number };

export const canAccessApp = (app: Pick<AppManifest, 'requiredFlags'>, user: AppUser | null): boolean =>
    !!user && !hasFlag(user.flags, UserFlags.DISABLED) && hasFlag(user.flags, app.requiredFlags ?? 0);

// Only lightweight metadata is eager. Entry points and their dependencies stay lazy.
const manifests = import.meta.glob<AppManifest>('../mini-apps/*/manifest.ts', {
    eager: true,
    import: 'default',
});
const entries = import.meta.glob<{ default: ComponentType }>('../mini-apps/*/entry.tsx');
const loadTranslations = (id: string) => new Promise<void>((resolve, reject) => {
    // loadNamespaces registers the app for subsequent language changes as well.
    i18n.loadNamespaces(id, (error) => {
        if (error) reject(error);
        else resolve();
    });
});

export const appDefinitions = Object.entries(manifests).map(([file, manifest]) => {
    const id = file.split('/')[2];
    const load = entries[`../mini-apps/${id}/entry.tsx`];

    if (!load) throw new Error(`Missing entry.tsx for app: ${id}`);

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
