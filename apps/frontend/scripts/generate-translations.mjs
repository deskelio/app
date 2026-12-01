import { createHash } from 'node:crypto';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const frontend = fileURLToPath(new URL('../', import.meta.url));
const root = path.resolve(frontend, '../..');
const langs = path.join(frontend, 'src/i18n/langs');
const model = 'Xenova/m2m100_418M';
const version = `${model}:q8:segments-v1`;
const cacheFile = path.join(langs, '.translations-cache.json');
const protectedParts = /(\{\{[^}]+\}\}|<[^>]+>)/g;

export function flatten(value, prefix = '') {
    return Object.entries(value).flatMap(([key, item]) => {
        const name = prefix ? `${prefix}.${key}` : key;
        if (typeof item === 'string') return [[name, item]];
        if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`Invalid translation: ${name}`);
        return flatten(item, name);
    });
}

export function unflatten(entries) {
    const result = {};
    for (const [key, text] of entries) {
        const parts = key.split('.');
        let parent = result;
        for (const part of parts.slice(0, -1)) parent = parent[part] ??= {};
        parent[parts.at(-1)] = text;
    }
    return result;
}

export function validate(source, translated) {
    if (typeof translated !== 'string' || !translated.trim()) throw new Error('Empty translation');
    const tokens = (text) => [...text.matchAll(protectedParts)].map(([token]) => token);
    if (JSON.stringify(tokens(source)) !== JSON.stringify(tokens(translated))) {
        throw new Error(`Modified interpolation or markup: ${source}`);
    }
    return translated;
}

// Translate text segments only: interpolation variables and markup never enter the model.
export async function translateProtected(text, translate) {
    const parts = text.split(protectedParts);
    for (let i = 0; i < parts.length; i += 2) {
        const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(parts[i]);
        const [, before, body, after] = match;
        if (/\p{L}/u.test(body)) parts[i] = before + await translate(body) + after;
    }
    return validate(text, parts.join(''));
}

async function json(file, fallback) {
    try { return JSON.parse(await readFile(file, 'utf8')); }
    catch (error) {
        if (error.code === 'ENOENT' && fallback !== undefined) return fallback;
        throw error;
    }
}

async function save(file, value) {
    const temporary = `${file}.tmp`;
    await writeFile(temporary, JSON.stringify(value, null, 2) + '\n');
    await rename(temporary, file);
}

export async function main() {
    const source = flatten(await json(path.join(langs, 'en.json')));
    // Read the shared source so generation also works before the shared package is built.
    const preferences = await readFile(path.join(root, 'packages/shared/src/user-preferences.ts'), 'utf8');
    const declaration = preferences.match(/supportedLanguages\s*=\s*\[([^\]]+)\]/);
    if (!declaration) throw new Error('Cannot read supportedLanguages');
    const targets = [...declaration[1].matchAll(/'([^']+)'/g)].map((match) => match[1]).filter((lang) => lang !== 'en');
    const previous = await json(cacheFile, {});
    const cache = previous.version === version ? previous : { version, translations: {} };
    let translator;
    const check = process.argv.includes('--check');
    const hash = (text) => createHash('sha256').update(text).digest('hex');

    try {
        for (const language of targets) {
            const entries = [];
            const remembered = cache.translations[language] ??= {};
            let generated = 0;
            for (const [key, text] of source) {
                const id = hash(text);
                if (!remembered[id]) {
                    if (check) throw new Error(`Outdated ${language} translations. Run pnpm i18n:generate.`);
                    if (!translator) {
                        console.log('[i18n] Loading free CPU translation model (first download may take a while)…');
                        const { pipeline, env } = await import('@huggingface/transformers');
                        env.cacheDir = path.join(root, '.cache/translation-models');
                        translator = await pipeline('translation', model, {
                            dtype: 'q8', device: 'cpu',
                            session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 },
                        });
                    }
                    remembered[id] = await translateProtected(text, async (segment) => {
                        const result = await translator(segment, { src_lang: 'en', tgt_lang: language, max_new_tokens: 256 });
                        return result[0].translation_text;
                    });
                    generated++;
                    if (generated % 20 === 0) {
                        console.log(`[i18n] ${language}: ${generated} texts translated`);
                        await save(cacheFile, cache);
                    }
                }
                entries.push([key, validate(text, remembered[id])]);
            }
            const output = unflatten(entries);
            const file = path.join(langs, `${language}.json`);
            if (check) {
                if (JSON.stringify(await json(file, {})) !== JSON.stringify(output)) throw new Error(`Missing or outdated ${file}`);
            } else {
                await save(file, output);
                await save(cacheFile, cache);
            }
            console.log(`[i18n] ${language}: ready (${generated} new texts)`);
        }
    } finally {
        await translator?.dispose();
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    await mkdir(langs, { recursive: true });
    main().catch((error) => {
        console.error('[i18n]', error.message);
        process.exitCode = 1;
    });
}
