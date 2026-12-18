import type { BackendModule } from 'i18next'

interface LocaleModule {
    default: Record<string, unknown>;
}

const common = import.meta.glob<LocaleModule>('./langs/*.json');
const site = import.meta.glob<LocaleModule>('./site/*.json');
const apps = import.meta.glob<LocaleModule>('../mini-apps/*/i18n/*.json');

export const translationBackend: BackendModule = {
    type: 'backend',
    init() { },
    async read(lang, namespace, callback) {
        const load = namespace === 'translation'
            ? common[`./langs/${lang}.json`]
            : namespace === 'site'
                ? site[`./site/${lang}.json`]
                : apps[`../mini-apps/${namespace}/i18n/${lang}.json`];
        let resources: Record<string, unknown> | undefined;
        try {
            resources = (await load?.())?.default;
        } catch (error) {
            callback(error instanceof Error ? error : new Error(String(error)), false);
            return;
        }

        if (!resources && lang === 'en') {
            callback(new Error(`Missing English translations for namespace: ${namespace}`), false);
            return;
        }
        callback(null, resources ?? {});
    },
};
