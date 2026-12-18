import { LanguageSelect as UILanguageSelect } from '@deskelio/ui'
import { supportedLanguages, type Language } from '@deskelio/shared'
import { useTranslation } from 'react-i18next'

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

const options = supportedLanguages.map((value) => ({ value, label: languageNames[value] }));

interface Props {
    value: Language;
    showLabel?: boolean;
    onChange: (language: Language) => void;
}

export default function LanguageSelect(props: Props) {
    const { t } = useTranslation();
    return <UILanguageSelect {...props} options={options} label={t('common.language')} />;
}
