# Translations

## Base interface

The source of truth is `apps/frontend/src/i18n/langs/en.json`. English is the default and fallback language. Other JSON files in that directory, and its `.translations-cache.json`, are generated and ignored by Git.

Supported languages are defined in `packages/shared/src/user-preferences.ts`: English, French, Spanish, Portuguese, German, Chinese, Hindi, Japanese, Korean and Italian. Keep the native labels in `LanguageSelect.tsx` in sync when changing this list. The model accepts `zh` for Chinese; it does not explicitly enforce simplified/traditional script.

```sh
pnpm i18n:generate
pnpm i18n:check
pnpm --filter @nodus/frontend i18n:test
```

Both root and frontend `pnpm dev` / `pnpm build` run generation automatically. The root build generates before Turbo computes its cache key; frontend builds also work independently.

### Free, local AI

Generation uses Transformers.js with the quantized `Xenova/m2m100_418M` translation model, running on CPU with two inference threads. There is no API key, account, hosted inference quota, Python script, or paid translation service. The first run downloads roughly 611 MiB into `.cache/translation-models`; subsequent runs work offline if that model is still cached. Initial generation of all nine languages can take tens of minutes on a CPU. Only modified/new English strings are translated on later runs. Identical texts are translated once per language.

This does not make GitHub Actions unlimited or free for every account: runner minutes, storage and cache remain subject to GitHub's plan/quota. Public repositories normally have free standard hosted runners. Use an eligible runner/quota or your own machine if avoiding any GitHub bill is a hard requirement.

Interpolation variables (`{{name}}`) and markup are preserved by translating text segments around them. This small, non-contextual model can produce awkward or incorrect UI wording, particularly for short labels and split sentences. Generated translations need human review; structural validation does not validate linguistic quality. Mini-app human translations are not replaced.

Failed downloads, inference errors or invalid output fail the command rather than silently publishing incomplete languages. Progress is checkpointed every 20 new texts and after each language. Restart the command to resume. To regenerate everything after changing the algorithm/model, remove `.translations-cache.json` (or change the script cache version).

### CI and Docker

The `translations` job restores the downloaded model and text cache, generates base JSON, validates it and uploads the complete `langs` directory as an artifact, including its hidden text cache. The frontend image job downloads it before Docker builds. Its build finds every text in cache and does not download or run the model again. No AI files are shipped in the nginx runtime image: only compiled frontend assets.

A direct local Docker build also works without pre-generation, but will download/run the model inside its build stage. Run `pnpm i18n:generate` on the host first to avoid this. `.cache` is excluded from Docker context; generated `langs` files and the text cache are intentionally included.

CI checks and ordinary frontend tests can run against the English JSON without generating anything. Pull requests do not need secrets. The extra translation job still uses runner time on uncached changes.

## Mini-apps

Mini-apps ship their own versioned JSON under `apps/frontend/src/apps/<id>/i18n/`. These files are never sent through the generator and are never ignored by Git. Each mini-app must provide `en.json`; other languages are optional and fall back to its English namespace. Manifest names follow the same rule: English is required, other names are optional.

The JSON resources themselves no longer need TypeScript compilation. The existing React mini-app code is still built with Vite, and its resources are loaded lazily when the mini-app opens.
