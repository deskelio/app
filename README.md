# Nodus

Nodus is a self-hosted personal workspace built around a customizable home screen and a collection of mini-apps. It combines everyday tools, account settings and a small rhythm game in a single web interface, backed by a REST API, PostgreSQL and a real-time WebSocket gateway.

The repository is a TypeScript monorepo managed with pnpm workspaces and Turborepo. Its GitHub repository still uses the historical name `todo-rest-api`.

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Requirements](#requirements)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Database management](#database-management)
- [Commands](#commands)
- [Testing and quality checks](#testing-and-quality-checks)
- [Docker and production](#docker-and-production)
- [API and authentication](#api-and-authentication)
- [Translations and mini-apps](#translations-and-mini-apps)
- [GitHub Actions](#github-actions)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Customizable home screen:** move and resize tiles, organize pages, change wallpapers and choose interface colors, including colors extracted from an image.
- **Widgets:** clock, weather and images, including animated GIFs.
- **Todos:** create, edit, complete and delete tasks, organize them by date and duplicate tasks from a date.
- **Account settings:** edit your profile, change your password, manage active sessions and delete your account.
- **Administration:** search users, manage permissions and disable accounts through an admin-only mini-app.
- **Rythm:** a rhythm mini-game with audio, difficulty settings and modifiers.
- **Real-time updates:** the WebSocket gateway synchronizes user, session and todo changes.
- **Localization:** ten bundled interface languages, with English as the default and fallback.

Weather search and forecasts are requested from Open-Meteo by the browser. These features need internet access; there is no weather API key in the current configuration.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, i18next |
| Backend | Node.js, Express, TypeScript, WebSockets (`ws`), Zod |
| Persistence | PostgreSQL, TypeORM |
| Authentication | JWT sessions, Argon2 password and session-token hashing, HTTP-only cookies |
| Images | Sharp, Multer |
| Tests | Vitest, React Testing Library, jsdom |
| Tooling | pnpm workspaces, Turborepo, ESLint, GitHub Actions |
| Containers | Docker, PostgreSQL image, unprivileged Nginx frontend |

## Project structure

```text
nodus/
├── apps/
│   ├── backend/
│   │   ├── src/                 # API, entities, services, policies and gateway
│   │   ├── tests/               # Backend tests
│   │   ├── .env.example         # Local configuration template
│   │   ├── docker-compose.yml   # Local PostgreSQL only
│   │   └── Dockerfile
│   └── frontend/
│       ├── src/
│       │   ├── apps/            # Todos, Settings, Admin and Rythm mini-apps
│       │   └── i18n/langs/      # Bundled base translations
│       ├── tests/               # Frontend and translation tests
│       ├── nginx.conf           # Production SPA, API and WebSocket routing
│       └── Dockerfile
├── packages/shared/             # Shared types, preferences, flags and protocol
├── .github/workflows/           # PR validation, checks, tests and image builds
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

## Requirements

- **Node.js 24** — the version used by CI and the Docker builders.
- **pnpm 12.15.0** — pinned in the root `package.json`.
- **Docker with Compose v2**, using Linux containers, for the supplied local database setup.
- **Git**.

You can use an existing PostgreSQL server instead of Docker. The supplied Compose file uses **PostgreSQL 18**. Docker is not needed to run tests or compile the application.

Install the expected pnpm version if necessary:

```sh
npm install --global pnpm@12.15.0
```

Native packages such as Argon2 and Sharp normally use prebuilt binaries on supported platforms. If installation falls back to compilation, follow the package's platform-specific build requirements. The Docker builders install their own native build tools.

## Getting started

Run commands from the repository root unless noted otherwise.

### 1. Clone and install

```sh
git clone https://github.com/shuurei/todo-rest-api.git nodus
cd nodus
pnpm install --frozen-lockfile
```

### 2. Configure the backend

Copy the configuration template:

```sh
cp apps/backend/.env.example apps/backend/.env
```

In PowerShell, use:

```powershell
Copy-Item apps/backend/.env.example apps/backend/.env
```

Generate a secret:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Edit `apps/backend/.env` and paste the generated value into `JWT_SECRET`. Do not leave it empty or commit it.

For the supplied local database, retain these development settings:

```dotenv
NODE_ENV=DEV
PORT=3000
JWT_SECRET=replace-with-your-generated-secret
WEB_ORIGINS=http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173
TRUST_PROXY=

DB_HOST=127.0.0.1
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=todo_dev_password
DB_DATABASE=TODO_DEV
DB_AUTO_SYNC=true
```

**`NODE_ENV=DEV` is case-sensitive.** The current code uses this exact value for local HTTP cookies and development-only schema synchronization. It also relaxes new-password validation; never use it for an exposed production instance.

The example database password is for local development only. Replace it for any other environment.

### 3. Start PostgreSQL

```sh
pnpm db:up
```

This starts the database, waits for its health check and binds PostgreSQL to `127.0.0.1:5432` by default. It does not start the application.

With `NODE_ENV=DEV` and `DB_AUTO_SYNC=true`, TypeORM creates or updates the local schema when the backend starts. This is a development convenience, not a production migration strategy.

### 4. Start the application

```sh
pnpm dev
```

Turborepo builds the shared package and starts the development tasks for the workspace.

| Service | Default address |
| --- | --- |
| Web interface | <http://localhost:5173> |
| REST API | <http://localhost:3000/api> |
| Backend health | <http://localhost:3000/health> |

Open the web interface and create an account through the registration form. Registration requires accepting the terms of use. There are no seeded accounts or default application credentials.

Keep the frontend and backend on the same hostname during local development: do not mix `localhost` and `127.0.0.1` when testing cookie authentication.

### 5. Optional: grant administrator access

New accounts are regular users; the first account is **not** automatically an administrator. To bootstrap an administrator on your own instance, update the intended account directly in PostgreSQL.

For the example local database:

```sh
docker compose --env-file apps/backend/.env -f apps/backend/docker-compose.yml exec db psql -U postgres -d TODO_DEV
```

Adjust the database user and name if you changed the example configuration. In `psql`, run:

```sql
UPDATE "user"
SET "flags" = "flags" | 1
WHERE "username" = 'your_username'
RETURNING "id", "username", "flags";
```

The admin flag is `1`, defined in `packages/shared/src/user-flags.ts`. Check that exactly the intended account was updated, then sign out and back in. Only grant this permission to trusted users.

## Configuration

The backend loads `apps/backend/.env` when started through its package scripts. Production deployments can supply environment variables directly instead. A frontend `.env` file is optional for the default development setup.

### Backend environment

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Use exactly `DEV` locally. Use `production` for a deployment. |
| `PORT` | Backend HTTP and WebSocket port; defaults to `3000`. |
| `JWT_SECRET` | Required strong, private signing secret of at least 32 characters. Changing it invalidates existing tokens. |
| `WEB_ORIGINS` | Comma-separated, exact browser origins allowed by CORS and cookie-authenticated mutations. Include scheme and port, without a trailing slash. Wildcards are not accepted. |
| `TRUST_PROXY` | Comma-separated trusted reverse-proxy IPs/CIDRs. Leave empty for direct access. Do not trust arbitrary forwarded headers. |
| `DB_HOST` | PostgreSQL host; `127.0.0.1` for the supplied local setup. Inside a container, use a reachable database hostname, not the container's own loopback address. |
| `DB_PORT` | PostgreSQL port; defaults to `5432`. Also controls the local Compose host port. |
| `DB_USERNAME` | PostgreSQL username. Used by the local Compose database too. |
| `DB_PASSWORD` | PostgreSQL password. Used by the local Compose database too. |
| `DB_DATABASE` | PostgreSQL database name. Used by the local Compose database too. |
| `DB_AUTO_SYNC` | Defaults to `false`. Schema synchronization requires `NODE_ENV=DEV` and an explicit value of `true` or `1`; enabling it in any other environment is rejected. |

`src/config.ts` validates configuration before startup, including required DB credentials, port ranges, exact HTTP(S) origins and trusted proxy IPs/CIDRs. Invalid settings stop startup with field names only, without printing secret values. An explicitly empty `WEB_ORIGINS` permits native-only deployments.

Indexes for todo owner/date reads and session expiry are declared in the entities. They are applied only when schema synchronization is explicitly enabled, or when you apply the equivalent schema changes yourself. No migrations are added or run automatically.

Use a new, strong password of at least eight characters even in development. Outside `DEV`, the backend enforces that minimum for new passwords.

### Frontend API URL

By default, the frontend uses:

- **Development:** `http://<browser-hostname>:3000/api`.
- **Production builds:** same-origin `/api`.

To use a different backend, create `apps/frontend/.env.local`:

```dotenv
VITE_API_URL=http://localhost:3000/api
```

The value must include `/api`. The WebSocket client derives its server origin from this URL and connects at `/`, using `ws:` or `wss:` according to the HTTP scheme. There is no separate WebSocket URL variable.

Restart Vite after changing its environment. Vite values are baked into production assets at build time, not read from the Nginx container at runtime. Never put secrets in `VITE_*` variables: they are public browser configuration.

If you access Vite from another device, add that device-facing frontend origin to `WEB_ORIGINS` and make the backend reachable from that device. Vite's `--host` option does not configure backend CORS or cookies for you.

## Database management

The repository's Compose file manages **PostgreSQL only**. Its data is kept in a named volume.

```sh
pnpm db:up       # Start the database and wait until healthy
pnpm db:down     # Stop it without deleting data
pnpm db:restart  # Restart the database
pnpm db:logs     # Follow database logs
pnpm db:remove   # Remove the Compose container/network; retain the data volume
```

Changing `DB_USERNAME`, `DB_PASSWORD` or `DB_DATABASE` does not reinitialize an existing PostgreSQL volume. Update the existing database appropriately, or deliberately create a new development volume.

**Destructive local reset:** the following removes the database volume and all its data. Back up anything you need first.

```sh
docker compose --env-file apps/backend/.env -f apps/backend/docker-compose.yml down --volumes
pnpm db:up
```

The backend defines migration commands:

```sh
pnpm --filter @nodus/backend db:migrate
pnpm --filter @nodus/backend db:migrate:prod
```

The production command expects compiled files in `apps/backend/build`. No migration files are currently committed. Before production use, create and review schema migrations against the appropriate database state, build the backend and apply them explicitly. Neither production startup nor `DB_AUTO_SYNC=false` creates the schema automatically.

## Commands

| Command, from the repository root | Description |
| --- | --- |
| `pnpm dev` | Start workspace development tasks. |
| `pnpm build` | Build shared, backend and frontend packages in dependency order. |
| `pnpm test` | Build shared as needed, then run backend and frontend tests via Turbo. Test results are not cached. |
| `pnpm --filter @nodus/shared build` | Build the shared package on its own. |
| `pnpm --filter @nodus/backend dev` | Run only the backend watcher. Build shared first. |
| `pnpm --filter @nodus/frontend dev` | Run only Vite. Build shared first. |
| `pnpm --filter @nodus/backend start` | Start the compiled backend from `build/`. Supply the correct runtime environment. |
| `pnpm --filter @nodus/frontend preview` | Preview the frontend build locally; this is not the production Nginx server. |
| `pnpm --filter @nodus/frontend lint` | Run frontend ESLint checks. |
| `pnpm --filter @nodus/backend test` | Run all backend tests once. |
| `pnpm --filter @nodus/frontend test` | Run all frontend tests once. |

`pnpm build` does not start services or run tests. Use `pnpm test` for both test suites, or `pnpm test --filter=@nodus/backend` to select the backend. There is no root `pnpm start` script.

The build outputs are `packages/shared/dist`, `apps/backend/build` and `apps/frontend/dist`. Turborepo caches build results in `.turbo`.

## Testing and quality checks

Install dependencies and build shared before running checks or tests independently:

```sh
pnpm install --frozen-lockfile
pnpm --filter @nodus/shared build

pnpm audit --prod --audit-level=high
pnpm --filter @nodus/backend exec tsc --noEmit
pnpm --filter @nodus/frontend lint
pnpm --filter @nodus/frontend exec tsc -b --noEmit

pnpm --filter @nodus/backend test
pnpm --filter @nodus/frontend test
```

For interactive development:

```sh
pnpm --filter @nodus/backend test:watch
pnpm --filter @nodus/frontend test:watch
```

Both Vitest configurations discover `.test` and `.spec` files under `tests/` and `src/`, including JavaScript/TypeScript modules and JSX/TSX. In CI, a focused `.only` test causes a failure rather than silently skipping the rest of the suite. Finding no tests also causes a failure.

Existing coverage includes permission policies, request validation, todo dates, home-grid behavior, bundled-language consistency and frontend component interactions. The suites do not require a live database or running server. They do **not** replace HTTP/database integration tests, container smoke tests or browser end-to-end testing.

## Docker and production

> The development quick start is not a production deployment recipe. Production needs a prepared database schema, strong runtime secrets, persistent storage, HTTPS and a correctly configured reverse proxy.

### Build images

Use the repository root as the build context because both applications depend on the shared package:

```sh
docker build -f apps/backend/Dockerfile -t nodus-backend:local .
docker build -f apps/frontend/Dockerfile -t nodus-frontend:local .
```

The builders use Node.js 24, pnpm 12.15.0 and the frozen lockfile. Translations are already versioned and included in the frontend build. No translation generation, AI download or extra build argument is needed.

### Prepare the runtime

1. Provision PostgreSQL with persistent storage and backups, and make it reachable from the backend container.
2. Create and apply reviewed migrations. See [Database management](#database-management); the repository currently has no committed migrations.
3. Prepare an external, untracked environment file for the backend. Set `NODE_ENV=production`, `DB_AUTO_SYNC=false`, database credentials, a strong `JWT_SECRET` and your exact HTTPS `WEB_ORIGINS`.
4. Provide a persistent volume for `/app/uploads`, writable by the backend's `node` user. Uploaded files and database contents must not be stored only in ephemeral containers.
5. Put both application containers on the same Docker network. The frontend expects the API hostname **`backend`** and backend port **`3000`**.
6. Expose the frontend through a TLS reverse proxy. Configure trusted proxies and client-IP forwarding for your actual topology.

For example, **after** preparing the database, schema and runtime environment file:

```sh
docker network create nodus
docker volume create nodus-uploads

docker run -d --name backend --network nodus \
  --env-file /path/to/backend.env \
  --mount source=nodus-uploads,target=/app/uploads \
  nodus-backend:local

docker run -d --name frontend --network nodus \
  -p 127.0.0.1:8080:8080 \
  nodus-frontend:local
```

These multiline commands use POSIX shell syntax. In PowerShell, put each `docker run` command on one line or use PowerShell continuation syntax. The database is provisioned separately in this example; `DB_HOST` must resolve to it from the `nodus` network. TLS termination is also external to these commands.

There is no production Compose file, automatic migration runner, domain setup, TLS provisioning or automatic server deployment in the repository.

### Container routing and health

The frontend runs unprivileged Nginx on port `8080`. Its default configuration provides:

| Path | Behavior |
| --- | --- |
| `/api` and `/api/*` | Proxy to `backend:3000`, retaining the original path. |
| `/public/images/*` | Proxy uploaded images from the backend. |
| `/` with a WebSocket upgrade | Proxy the real-time gateway, including query parameters. |
| `/health` | Static frontend health response. |
| Other paths | SPA fallback to `index.html`. |

The backend runs as the `node` user on port `3000` by default. Its `/health` endpoint reports whether the database connection has initialized. It does not validate the full schema or all business operations. Database initialization failure exits the application with an error.

Frontend health can succeed while the API is unavailable. Neither container health endpoint is a complete end-to-end readiness check.

Production cookie authentication requires HTTPS because cookies are marked secure outside `NODE_ENV=DEV`. The supplied Nginx configuration is an internal HTTP hop; it does not terminate TLS. Do not trust arbitrary `X-Forwarded-For` headers, and do not expose the database publicly.

Uploaded images are accessible to anyone with their URL. Treat them as public-by-link, not private file storage. Keep database and upload backups outside the application containers.

### Published images

Successful main-branch CI publishes to GHCR:

```text
ghcr.io/<owner>/<repository>-backend:sha-<full-commit>
ghcr.io/<owner>/<repository>-frontend:sha-<full-commit>
```

For this repository, the image names are `ghcr.io/shuurei/todo-rest-api-backend` and `ghcr.io/shuurei/todo-rest-api-frontend`. CI currently targets `linux/amd64`; ARM deployments need another build target.

Package visibility and pull permissions are managed in GitHub settings. Private-image pulls need read access to the package. Tags can be replaced by a rerun; deploy by image digest when immutable references are required. The two pushes are sequential, not an atomic release.

Never put secrets in image build arguments, frontend variables or tracked files. Runtime environment files are not baked into the images. Review the image contents before making a package public.

## API and authentication

The API uses the `/api` prefix. Main route groups include:

| Route | Purpose |
| --- | --- |
| `GET /health` | Backend database-connection health. |
| `POST /api/auth/register` | Register an account; requires matching password confirmation and `acceptedTerms: true`. |
| `POST /api/auth/login` | Create a session. |
| `POST /api/auth/logout` | Revoke the current session. |
| `PATCH /api/auth/password` | Change the account password. |
| `GET /api/auth/sessions` | List active sessions. |
| `DELETE /api/auth/sessions` | Revoke all sessions. |
| `DELETE /api/auth/sessions/:sessionId` | Revoke a specific session. |
| `/api/users/@me` | Read, update or delete the current user's account. |
| `PATCH /api/users/@me/preferences` | Update preferences, with JSON or supported image uploads. |
| `/api/users/@me/todos` | List and create the current user's todos. |
| `/api/users/@me/todos/:todoId` | Update or delete a todo. |
| `POST /api/users/@me/todos/duplicate-date` | Duplicate todos from a date. |
| `/api/admin/users` | Administrator-only user search and management. |

See `apps/backend/src/routes` and `apps/backend/src/validators` for methods, payload constraints and authorization policies. `@me` resolves to the authenticated user; numeric user IDs also exist where policies permit access.

### Todo pagination

`GET /api/users/@me/todos?page=1&limit=50` returns `{ data, meta: { page, limit, total, totalPages } }`, ordered by `createdAt DESC, id DESC`. Pages start at 1; the default limit is 50 and the maximum is 100. Invalid queries return `422 / INVALID_QUERY`.

The frontend uses pages of 50 tasks and the `todo-changes` WebSocket topic. This topic sends `TODO_LIST_INVALIDATED` with a `null` payload on subscription and after changes, prompting the client to reload only its current HTTP page. Stale HTTP requests are aborted, and the page is corrected when deletions remove the last page.

For backward compatibility, omitting both HTTP pagination parameters retains the existing `{ data }` full-list response. The legacy `todos` WebSocket topic still serves full snapshots; the current frontend no longer subscribes to it.

`GET /api/users/@me/todos/count?scope=all` counts all tasks. With `scope=date`, supply ISO `start` and `end` parameters for an inclusive-start/exclusive-end local-day range (at most 26 hours, allowing DST).

`DELETE /api/users/@me/todos` accepts an explicit JSON body `{ "scope": "all" }` or `{ "scope": "date", "start": "...", "end": "..." }` and returns `{ data: { deleted } }`. These are single owner-scoped database operations, not loops over the visible page. The confirmation dialog fetches the complete scope count before enabling deletion. Groups and progress describe the displayed page; date actions affect the whole day across all pages.

### Sessions and errors

The browser frontend uses an HTTP-only `session` cookie. Cookie-authenticated mutations require an allowed `Origin`; use the frontend instead of disabling those checks. Sessions expire after seven days and can be revoked. Expired session rows are deleted at startup and once per hour.

Account disabling and session revocation share a transaction; session creation checks the locked account before committing. Service events are published after successful commits. The in-memory event bus isolates synchronous exceptions and asynchronous listener rejections, logging failures without failing an already-committed request. It does not persist or retry events.

Unexpected HTTP errors return `500 / SERVER_ERROR`, without exposing internal error messages. Deliberate client errors retain their public codes; malformed JSON and oversized JSON bodies return `INVALID_JSON` (400) and `PAYLOAD_TOO_LARGE` (413).

Non-browser clients can request bearer authentication by sending `X-Auth-Mode: bearer` to login or registration **without** browser `Origin` or `Sec-Fetch-Site` headers. For example, after creating an account:

```sh
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -H "X-Auth-Mode: bearer" \
  -d '{"username":"your_username","password":"your_password"}'
```

The response contains the token at `data.token`. Send it as `Authorization: Bearer <token>` on subsequent requests. Browser JavaScript cannot opt into this native-client mode by bypassing origin checks.

The real-time gateway is on the backend's `/` WebSocket endpoint, not `/api`. Its packet types, opcodes and close codes are defined in `packages/shared/src/gateway.ts`.

Frontend components select only the Gateway fields they consume. During transient connection loss, an authenticated screen stays mounted with a reconnection banner so local form input is preserved. Actual session revocation still clears authentication. Render and lazy-module failures display a translated recovery screen; reloading also clears cached failed module imports.

## Translations and mini-apps

### Base interface

All base language JSON files in `apps/frontend/src/i18n/langs/` are tracked in Git and bundled by Vite:

**English, French, Spanish, Portuguese, German, Simplified Chinese, Hindi, Japanese, Korean and Italian.**

English is the reference, default and fallback language. Saved preferences and supported browser languages can override the default. Translations are edited directly; there is no generator, translation service, AI model or special installation step.

When adding text, update English and the other language files. Preserve keys, interpolation names such as `{{name}}`, occurrence counts and markup tags. Use i18next plural suffixes where needed. `apps/frontend/tests/langs.test.ts` checks bundled files against English for key parity, non-empty values, interpolation and markup; native-speaker review is still needed for linguistic quality.

Keep `packages/shared/src/user-preferences.ts` and the names in `LanguageSelect.tsx` in sync when adding a language.

### Mini-apps

Mini-apps live under `apps/frontend/src/apps/<id>/` and expose a lightweight `manifest.ts` plus an `entry.tsx`. Their implementation is loaded lazily. Available app paths are also declared in `packages/shared/src/home-grid.ts`.

Each mini-app provides versioned JSON translations under its own `i18n/` folder. English is required; other languages are optional and fall back to the mini-app's English namespace. Manifest names follow the same rule. JSON resources need no TypeScript compilation themselves, but the React mini-app code is built with Vite.

## GitHub Actions

### Pull requests

`.github/workflows/pr.yml` runs for PRs, new commits pushed to them and merge-queue groups:

```text
Checks → Backend + frontend tests → ✅ Validation
```

It reuses `step-checks.yml` and `step-tests.yml`. Checks include the production dependency audit, frozen-lockfile installation, shared build, TypeScript checks and frontend lint. Both complete test suites must pass. PRs do not build or publish Docker images.

`✅ Validation` runs even when upstream jobs fail or are skipped. It is green only when both the checks and test workflows succeed.

### Main branch

`.github/workflows/ci.yml` runs on pushes to `main` and manual dispatch:

```text
Checks → Backend + frontend tests → Backend + frontend images → Publish
```

It reuses the same checks/tests and calls `step-build-image.yml` for two parallel image builds with fixed job names. Only the publish job has package-write permission. Publishing happens only on `main`, uses the images built by the current run and does not rebuild them. Artifacts expire after one day.

### Require validation before merging

The workflow alone does **not** prevent a merge. A repository administrator must configure GitHub after `✅ Validation` has appeared in a run:

1. Open **Settings → Rules → Rulesets**, create or edit an active branch ruleset targeting `main` (or use classic branch protection under **Settings → Branches**).
2. Enable **Require a pull request before merging** and **Require status checks to pass**.
3. Require **`✅ Validation`**, selecting GitHub Actions as its source where offered.
4. Require the branch to be up to date, or use a merge queue; the PR workflow supports `merge_group`.
5. Restrict bypass permissions if administrators must follow the same rules.

There are no path filters that skip validation for particular changes. Failed, skipped or cancelled dependencies cannot produce a green validation status.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| PostgreSQL connection refused | Start Docker and run `pnpm db:up`. Check `pnpm db:logs`, port availability and the `DB_*` values. |
| Database authentication fails after changing `.env` | Existing PostgreSQL volumes keep their original accounts and passwords. Changing Compose variables does not rewrite them. |
| Missing tables or relations | For a new local database, verify exactly `NODE_ENV=DEV` and `DB_AUTO_SYNC=true`. For production, apply reviewed migrations; do not enable synchronization as a shortcut. |
| Login fails with a secret/signing error | Set a non-empty `JWT_SECRET` in `apps/backend/.env` and restart the backend. |
| `ORIGIN_REQUIRED` or `ORIGIN_NOT_ALLOWED` | Check `WEB_ORIGINS` against the exact frontend scheme, hostname and port. Native clients must use the documented bearer mode. |
| Login succeeds but the session does not persist | Avoid mixing hostnames locally; verify cookies are allowed. Use `DEV` for local HTTP and HTTPS for production secure cookies. |
| API calls point to the wrong port | Check `VITE_API_URL`, including `/api`, then restart Vite or rebuild the production frontend. |
| WebSocket stays disconnected | Check that the backend is running and `/` supports WebSocket upgrades through every proxy. The gateway derives its origin from the API URL. |
| Vite preview cannot reach `/api` | Preview is only a static build preview, without Nginx's production proxy. Use `pnpm dev` locally or the configured production frontend container. |
| Shared package cannot be resolved | Run `pnpm --filter @nodus/shared build` before starting an individual package or running tests. |
| Container image uploads disappear after restart | Mount persistent storage at `/app/uploads` and ensure the backend user can write to it. |
| Weather is unavailable | Check browser network access to Open-Meteo and try again later. |
| Ports `3000`, `5173` or `5432` are already used | Stop the conflicting service or change ports and the corresponding API/origin configuration. Vite may choose another port if its default is busy. |

## Contributing

Keep changes focused, add or update tests, and run the quality checks before opening a PR. Update all base translations when changing UI text. Changes to shared types or gateway packets should account for both backend and frontend consumers.

Do not commit `.env` files, secrets, database data, user uploads or build outputs. Production schema changes should include reviewed migrations. Passing unit tests is necessary, but it does not prove a deployment is production-ready.

## License

The repository does not currently include a root `LICENSE` file. The backend package metadata declares MIT; check the applicable licensing before redistributing the project. Third-party dependencies and bundled assets retain their own licenses.
