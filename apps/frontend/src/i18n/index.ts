import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { supportedLanguages, type Language } from '@nodus/shared';
import en from './en';
import fr from './fr';
import ko from './ko';
import it from './it';
import de from './de';
import ja from './ja';

export function isLanguage(value: unknown): value is Language {
    return supportedLanguages.some((language) => language === value);
}

export function getGuestLanguage(): Language {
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
    return 'fr';
}

export function setGuestLanguage(language: Language) {
    try {
        localStorage.setItem('language', language);
    } catch {
        // Keep changing the current language when persistence is unavailable.
    }

    void i18n.changeLanguage(language);
}

void i18n.use(initReactI18next).init({
    resources: {
        en: {
            translation: en,
        },
        fr: { translation: fr },
        ko: { translation: ko },
        it: { translation: it },
        de: { translation: de },
        ja: { translation: ja },
    },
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

export function translateError(code: string): string {
    const key = Object.hasOwn(en.errors, code) ? (code as keyof typeof en.errors) : 'SERVER_ERROR';

    return i18n.t(`errors.${key}`);
}

export default i18n;
