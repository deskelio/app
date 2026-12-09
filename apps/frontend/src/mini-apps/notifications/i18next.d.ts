import type en from './i18n/en.json'
import '@/types/i18next'

declare module '@/types/i18next' {
    interface AppTranslationResources {
        notifications: typeof en;
    }
}
