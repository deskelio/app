import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { supportedLanguages, type Language } from '@deskelio/shared'
import { isLanguage } from '@/i18n'

const languageNames: Record<Language, string> = {
    fr: 'Français',
    en: 'English',
    es: 'Español',
    pt: 'Português',
    zh: '简体中文',
    hi: 'हिन्दी',
    ko: '한국어',
    it: 'Italiano',
    de: 'Deutsch',
    ja: '日本語',
};

const LanguageSelect = ({
    value,
    onChange,
}: {
    value: Language;
    onChange: (language: Language) => void;
}) => {
    const id = useId();
    const { t } = useTranslation();

    return (
        <div className='flex flex-wrap items-center justify-between gap-3 cursor-pointer'>
            <label htmlFor={id} className='text-xs uppercase tracking-widest text-theme-muted'>
                {t('common.language')}
            </label>
            <select
                id={id}
                value={value}
                onChange={(event) => {
                    if (isLanguage(event.target.value)) {
                        onChange(event.target.value);
                    }
                }}
                className='border border-theme-border/30 bg-theme-surface px-3 py-2 text-xs text-theme-text outline-none focus:border-theme-accent focus:ring-1 focus:ring-theme-accent/30'
            >
                {supportedLanguages.map((language) => (
                    <option key={language} value={language} lang={language}>
                        {languageNames[language]}
                    </option>
                ))}
            </select>
        </div>
    );
};

export default LanguageSelect;
