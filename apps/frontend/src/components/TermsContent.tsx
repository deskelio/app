import { useTranslation } from 'react-i18next'
import english from '@/i18n/legal/en.json'

type LegalContent = typeof english;

const translations = import.meta.glob<{ default: LegalContent }>('../i18n/legal/*.json', { eager: true });

const TermsContent = () => {
    const { i18n } = useTranslation();
    const requestedLanguage = (i18n.resolvedLanguage || i18n.language || 'en').toLowerCase().split('-')[0];
    const translated = translations[`../i18n/legal/${requestedLanguage}.json`]?.default;
    const content = translated ?? english;
    const language = translated ? requestedLanguage : 'en';

    return (
        <article lang={language} className='space-y-6 p-5 text-sm leading-relaxed wrap-break-words sm:p-6'>
            <p role='note' className='border-l-2 border-theme-accent pl-3 text-theme-muted'>
                {content.notice}
            </p>
            {content.sections.map(({ title, paragraphs }) => (
                <section key={title} className='space-y-3'>
                    <h3 className='font-bold text-theme-highlight'>{title}</h3>
                    {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </section>
            ))}
        </article>
    );
};

export default TermsContent;
