import { use } from 'react'
import { useTranslation } from 'react-i18next'
import type english from '@/i18n/legal/en.json'

type LegalContent = typeof english;

const translations = import.meta.glob<{ default: LegalContent }>('../i18n/legal/*.json');
const cache = new Map<string, Promise<LegalContent>>();
const loadContent = (language: string) => {
    const cached = cache.get(language);
    if (cached) {
        return cached;
    }
    const promise = translations[`../i18n/legal/${language}.json`]().then((module) => module.default);
    cache.set(language, promise);
    return promise;
};

const TermsContent = () => {
    const { i18n } = useTranslation();
    const requestedLanguage = (i18n.resolvedLanguage || i18n.language || 'en').toLowerCase().split('-')[0];
    const language = translations[`../i18n/legal/${requestedLanguage}.json`] ? requestedLanguage : 'en';
    const content = use(loadContent(language));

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
