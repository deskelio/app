import { lazy, type ComponentType } from 'react';
import { hasFlag, supportedLanguages, type Language, type HomeAppPath } from '@nodus/shared';
import i18n from '@/i18n';
import type { IconType } from 'react-icons';

export interface AppManifest {
    name: { en: string } & Partial<Record<Language, string>>;
    Icon: IconType;
    // Bitmask: all specified flags must be present. Omit for any signed-in user.
    requiredFlags?: number;
}

type AppUser = { flags: number; isDisabled: boolean };

export const canAccessApp = (app: Pick<AppManifest, 'requiredFlags'>, user: AppUser | null): boolean =>
    !!user && !user.isDisabled && hasFlag(user.flags, app.requiredFlags ?? 0);

// Only lightweight metadata is eager. Entry points and their dependencies stay lazy.
const manifests = import.meta.glob<AppManifest>('../apps/*/manifest.ts', {
    eager: true,
    import: 'default',
});
const entries = import.meta.glob<{ default: ComponentType }>('../apps/*/entry.tsx');
const locales = import.meta.glob<{ default: Record<string, unknown> }>('../apps/*/i18n/*.json');

const loadTranslations = async (id: string) => {
    await Promise.all(
        supportedLanguages.map(async (language) => {
            const load = locales[`../apps/${id}/i18n/${language}.json`];
            if (!load) {
                if (language === 'en') throw new Error(`Missing English translations for app: ${id}`);
                return; // Mini-apps ship their own translations; missing languages fall back to English.
            }
            const { default: resources } = await load();
            i18n.addResourceBundle(language, id, resources, true, true);
        }),
    );
};

export const appDefinitions = Object.entries(manifests).map(([file, manifest]) => {
    const id = file.split('/')[2];
    const load = entries[`../apps/${id}/entry.tsx`];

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
