import type { BackendModule } from 'i18next'

interface LocaleModule {
    default: Record<string, unknown>;
}

const common = import.meta.glob<LocaleModule>('./langs/*.json');
const site = import.meta.glob<LocaleModule>('./site/*.json');
const apps = import.meta.glob<LocaleModule>('../mini-apps/*/i18n/*.json');

export const translationBackend: BackendModule = {
    type: 'backend',
    init() {},
    read(language, namespace, callback) {
        const load = namespace === 'translation' ? common[`./langs/${language}.json`]
            : namespace === 'site' ? site[`./site/${language}.json`]
                : apps[`../mini-apps/${namespace}/i18n/${language}.json`];
        if (!load) {
            if (language === 'en') {
                callback(new Error(`Missing English translations for namespace: ${namespace}`), false);
            }
            else {
                callback(null, {});
            }
            return;
        }
        load().then(
            ({ default: resources }) => callback(null, resources),
            (error: unknown) => callback(error instanceof Error ? error : new Error(String(error)), false),
        );
    },
};
