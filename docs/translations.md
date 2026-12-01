# Translations

## Bundled languages

Base translations live in `apps/frontend/src/i18n/langs/*.json`. All ten languages are versioned in Git and bundled into the frontend by Vite: English, French, Spanish, Portuguese, German, Simplified Chinese, Hindi, Japanese, Korean and Italian.

English (`en.json`) is the reference language, default language and fallback. An existing user preference or supported browser language takes precedence over that default.

Translations are edited directly in the JSON files. There is no generation script, AI model, API key, license acknowledgement, download, translation cache or separate translation workflow. `pnpm dev` and `pnpm build` work normally without extra setup, including offline once project dependencies are installed. Docker builds copy the versioned JSON files with the frontend sources.

The previous AI-generated files were replaced: the original French, German, Italian, Japanese and Korean resources were restored from repository history, and Spanish, Portuguese, Simplified Chinese and Hindi resources were authored separately from the English reference. The removed model's outputs are not used in the bundled resources. Native-speaker review is still recommended for language quality.

When adding or changing text:

1. Update `en.json` and each other base language JSON.
2. Preserve translation keys and `{{variables}}` exactly. Variables may move to fit the target language, but do not rename, add or drop them. Preserve markup tags too.
3. Keep the `_one` and `_other` plural keys used by i18next. Use additional language-specific forms if the application requires them.
4. Run `pnpm --filter @nodus/frontend test`. `tests/langs.test.ts` checks the bundled files, key parity, non-empty values, interpolation and markup against English. These checks do not prove linguistic correctness.

The supported language list is in `packages/shared/src/user-preferences.ts`; native language labels are in `LanguageSelect.tsx`. Keep both in sync with the JSON files when adding a language.

## Mini-apps

Mini-apps ship their own versioned JSON under `apps/frontend/src/apps/<id>/i18n/`. Each mini-app must provide `en.json`; other languages are optional and fall back to its English namespace. Manifest names follow the same rule: English is required, other names are optional.

The JSON resources themselves do not need TypeScript compilation. React mini-app code is still built with Vite, and its resources are loaded lazily when the mini-app opens.
