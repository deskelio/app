import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { supportedLanguages, type Language } from '@deskelio/shared'
import en from './langs/en.json'
import { miniAppBackend } from './mini-app-backend'
import siteEn from './site/en.json'
import siteFr from './site/fr.json'

const siteResources: Record<string, { site: typeof siteEn }> = { en: { site: siteEn }, fr: { site: siteFr } };
const languages = import.meta.glob<{ default: Record<string, unknown> }>('./langs/*.json', { eager: true });
const resources = Object.fromEntries(Object.entries(languages).map(([file, module]) => [
    file.split('/').pop()!.replace('.json', ''),
    { translation: module.default, ...siteResources[file.split('/').pop()!.replace('.json', '')] },
]));

export const isLanguage = (value: unknown): value is Language => {
    return supportedLanguages.some((language) => language === value);
};

export const getGuestLanguage = (): Language => {
    try {
        const stored = localStorage.getItem('language');

        if (isLanguage(stored)) {
            return stored;
        }
    } catch {
        // Storage may be unavailable; use the browser language below.
    }

    if (typeof navigator !== 'undefined') {
        for (const preferred of navigator.languages ?? [navigator.language]) {
            const language = preferred.toLowerCase().split('-')[0];
            if (isLanguage(language)) return language;
        }
    }
    return 'en';
};

export const setGuestLanguage = (language: Language) => {
    try {
        localStorage.setItem('language', language);
    } catch {
        // Keep changing the current language when persistence is unavailable.
    }

    i18n.changeLanguage(language);
};

i18n.use(miniAppBackend).use(initReactI18next).init({
    resources,
    partialBundledLanguages: true,
    lng: getGuestLanguage(),
    fallbackLng: 'en',
    supportedLngs: [...supportedLanguages],
    interpolation: {
        escapeValue: false,
    },
    react: {
        useSuspense: false,
    },
});

const updateDocumentLanguage = (language: string) => {
    if (typeof document !== 'undefined') {
        document.documentElement.lang = language;
    }
};

updateDocumentLanguage(i18n.language);

i18n.on('languageChanged', updateDocumentLanguage);

export const translateError = (code: string): string => {
    const key = Object.hasOwn(en.errors, code) ? (code as keyof typeof en.errors) : 'SERVER_ERROR';

    return i18n.t(`errors.${key}`);
};

export default i18n;
