import 'i18next'
import type en from '../i18n/langs/en.json'
import type site from '../i18n/site/en.json'
// Apps extend this registry from their own directories.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Declaration-merging extension point.
export interface AppTranslationResources {}

declare module 'i18next' {
    interface CustomTypeOptions {
        defaultNS: 'translation';
        resources: AppTranslationResources & {
            translation: typeof en;
            site: typeof site;
        };
    }
}
