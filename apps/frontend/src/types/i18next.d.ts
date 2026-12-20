import 'i18next'
import type en from '../i18n/langs/en.json'
import type site from '../i18n/site/en.json'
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
