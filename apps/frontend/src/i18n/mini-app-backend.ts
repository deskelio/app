import type { BackendModule } from 'i18next'

const locales = import.meta.glob<{ default: Record<string, unknown> }>('../mini-apps/*/i18n/*.json');

export const miniAppBackend: BackendModule = {
    type: 'backend',
    init() {},
    read(language, namespace, callback) {
        const load = locales[`../mini-apps/${namespace}/i18n/${language}.json`];
        if (!load) {
            if (language === 'en' && namespace !== 'translation') {
                callback(new Error(`Missing English translations for app: ${namespace}`), false);
            } else {
                callback(null, {});
            }
        } else {
            load().then(
                ({ default: resources }) => callback(null, resources),
                (error: unknown) => callback(error instanceof Error ? error : new Error(String(error)), false),
            );
        }
    },
};
