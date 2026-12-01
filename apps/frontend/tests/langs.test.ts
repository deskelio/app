import { describe, expect, it } from 'vitest';
import { supportedLanguages } from '@nodus/shared';

const resources = import.meta.glob<Record<string, unknown>>('../src/i18n/langs/*.json', {
    eager: true,
    import: 'default',
});
const readLanguage = (language: string) => resources[`../src/i18n/langs/${language}.json`];

function flatten(value: Record<string, unknown>, prefix = ''): Record<string, string> {
    return Object.fromEntries(Object.entries(value).flatMap(([key, item]): [string, string][] => {
        const name = prefix ? `${prefix}.${key}` : key;
        if (typeof item === 'string') return [[name, item]];
        if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`Invalid translation: ${name}`);
        return Object.entries(flatten(item as Record<string, unknown>, name));
    }));
}

const english = flatten(readLanguage('en'));
const variables = (text: string) => [...text.matchAll(/\{\{[^}]+\}\}/g)].map(([token]) => token).sort();
const tags = (text: string) => [...text.matchAll(/<[^>]+>/g)].map(([token]) => token);

describe('bundled base translations', () => {
    it('ships one JSON file for every supported language', () => {
        expect(Object.keys(resources).map((file) => file.split('/').pop()).sort())
            .toEqual(supportedLanguages.map((language) => `${language}.json`).sort());
    });

    it.each(supportedLanguages)('%s matches English keys and preserves interpolation and markup', (language) => {
        const translated = flatten(readLanguage(language));
        expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
        for (const [key, text] of Object.entries(translated)) {
            expect(text.trim(), `${language}/${key}`).not.toBe('');
            expect(variables(text), `${language}/${key}`).toEqual(variables(english[key]));
            expect(tags(text), `${language}/${key}`).toEqual(tags(english[key]));
        }
        expect(translated['common.seconds']).toBe('{{value}} s');
    });
});
