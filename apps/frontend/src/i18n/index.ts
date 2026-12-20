import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { supportedLanguages, type Language } from '@deskelio/shared'
import en from './langs/en.json'
import { translationBackend } from './backend'

export const isLanguage = (value: unknown): value is Language => {
    return supportedLanguages.some((lang) => lang === value);
};

export const getGuestLanguage = (): Language => {
    try {
        const stored = localStorage.getItem('language');

        if (isLanguage(stored)) {
            return stored;
        }
    } catch (err) {
        console.log(err);
    }

    if (typeof navigator !== 'undefined') {
        for (const preferred of navigator.languages ?? [navigator.language]) {
            const language = preferred.toLowerCase().split('-')[0];
            if (isLanguage(language)) {
                return language;
            }
        }
    }

    return 'en';
};

export const setGuestLanguage = (lang: Language) => {
    try {
        localStorage.setItem('language', lang);
    } catch (err) {
        console.log(err);
    }

    i18n.changeLanguage(lang);
};

export const i18nReady = i18n.use(translationBackend).use(initReactI18next).init({
    resources: { en: { translation: en } },
    ns: ['translation'],
    defaultNS: 'translation',
    partialBundledLanguages: true,
    lng: getGuestLanguage(),
    fallbackLng: 'en',
    supportedLngs: [...supportedLanguages],
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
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
