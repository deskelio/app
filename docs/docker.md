# Docker images and GHCR

## Images and workflow

- API: ghcr.io/<repository-owner>/nodus-api:sha-<full-commit>
- Web: ghcr.io/<repository-owner>/nodus-web:sha-<full-commit>
- Initial platform: linux/amd64. ARM servers require an additional build target.
- Pull requests run application checks and build/verify both images without publishing.
- Pushes to main automatically publish both private images after application checks and both container verifications succeed.
- Manual workflow_dispatch runs on main also publish automatically after both images pass. Other branches and pull requests only build and verify; no registry authentication or publication runs there.

ci.yml declares Application checks, Back-end image, Front-end image and Publish images as separate top-level jobs. Steps use English names with small emojis.
The backend/frontend jobs run in parallel after checks, using step-build-image.yml without a matrix. Each job builds and verifies its image on the same runner. Docker layer caches use separate api/web scopes.
Publish images calls step-images.yml only after both build-and-verify jobs succeed on main. A single publication job loads both images and checks both package visibilities before any push. If either image fails verification, neither image is published.
Container smoke checks live in scripts/ci/smoke-api.sh and scripts/ci/smoke-web.sh; GHCR privacy checks live in scripts/ci/package-visibility.mjs.
Build jobs have read-only repository access. Only the publication job receives packages: write. Steps use English names with small emojis; Docker build summaries and .dockerbuild record uploads are disabled.
Only verified images intended for publication are exported as short-lived workflow artifacts. Pull requests and runs on other branches do not transfer images between runners. The publication job loads and pushes the same tested images without a second build. These intermediate artifacts inherit the repository Actions access; they are not public releases. Artifacts are retained for one day.
The sha tag identifies the source commit. For a later deployment, record and use the image digest: a tag can be overwritten, including when a workflow is re-run with updated base images.
Docker and artifact actions are pinned to commit SHAs. Base images follow maintained Node 24 / Nginx tags; pin their digests later if byte-for-byte reproducibility is required.

## Privacy and authentication

GHCR packages are private on first publication. Before pushing, the workflow refuses any existing package whose visibility is not private and aborts on unexpected API errors. A 404 can mean a new package or one unavailable to this token; pushing to an unavailable existing package should fail rather than widen its visibility.
The two registry pushes are sequential, not atomic: a registry failure during the second push can leave the first image published. Both images always pass their tests and pre-publication privacy checks before either push starts.
After publication, the workflow verifies private visibility again. It never changes package visibility or access rights automatically. If this check fails, inspect the package settings before deploying.

Publication uses GITHUB_TOKEN, not a personal token. No secrets are passed into Docker builds. The first publication will create packages under the repository owner; labels connect them to the source repository.
If GHCR returns 403, check the repository/organization Actions policy and package Actions access. An already existing package may need to be connected to this repository. Do not make the package public to bypass this error.
A VPS pulling private images will need separate read-only package access later. No VPS deployment or automatic release creation is included here.

## Build locally

Run from the repository root with Docker running in Linux-container mode:

    docker build -f apps/backend/Dockerfile -t nodus-api:local .
    docker build -f apps/frontend/Dockerfile -t nodus-web:local .

The context must be the root because both apps depend on packages/shared.

To run the same container smoke checks locally, use Bash with Docker and Node.js 24 available:

    IMAGE=nodus-api:local bash scripts/ci/smoke-api.sh
    IMAGE=nodus-web:local bash scripts/ci/smoke-web.sh

These checks create disposable containers named db/backend/web on nodus-smoke and bind ports 3000/8080. Use a disposable Docker environment without conflicting containers. After each check, inspect logs and remove its containers and network (the workflow always performs this cleanup).
The builders install the lockfile with pnpm 12.15.0. Generated output, installed modules, uploads and .env files are excluded from the build context.
The API runtime contains compiled JavaScript and production dependencies only. tsc-alias resolves ESM imports after compilation. Native argon2/sharp dependencies are installed for the Linux build platform, not copied from Windows.

## Backend runtime

The API runs as the node user and listens on port 3000 by default. Required runtime configuration:

- NODE_ENV=production (image default)
- PORT=3000 (image default)
- DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD, DB_DATABASE
- DB_AUTO_SYNC=false
- JWT_SECRET: a strong runtime secret
- WEB_ORIGINS: the exact browser origin, for example https://nodus.example.com
- TRUST_PROXY: only the actual trusted proxy IPs/CIDRs; leave empty for direct access

Supply these through an external, untracked environment file or the hosting platform. Do not add secrets as Docker build arguments or Vite variables. NODE_ENV=production keeps secure cookies; browser authentication therefore requires HTTPS in a real deployment.

GET /health reports initialized database connection state. It does not validate the complete schema or all business operations. Initialization failure causes a non-zero process exit.
Entity and migration paths follow the executing module: src/*.ts in development, build/*.js in production.

### Database preparation

No schema migrations were present when this setup was prepared. Do not enable automatic synchronization in production as a replacement. Create/review an initial migration and apply it to a backed-up target database before exposing business endpoints.
The migration command is node node_modules/typeorm/cli.js migration:run -d build/db.js inside the API container. Run it explicitly as a one-off operation; container startup does not automatically change the schema.
The image startup check in GitHub uses a disposable empty PostgreSQL database with synchronization disabled. It verifies imports, native dependencies, TypeORM metadata and startup, not authenticated CRUD or production migrations.

### Persistent files

Mount a persistent volume at /app/uploads for user images. The container user must retain write access. PostgreSQL needs its own persistent storage and backups. Neither data nor user uploads belong in the application images.

## Frontend runtime

Nginx runs unprivileged on port 8080. It serves the SPA and proxies to backend:3000 on the same Docker network:

- /api and /api/*: API routes, preserving the original path
- /public/images/*: uploaded files
- WebSocket upgrades at /, including query parameters
- /health: static frontend health endpoint
- Other paths: SPA fallback

The backend name is resolved through Docker DNS. The frontend health endpoint works without a running API; it is not an end-to-end readiness check.
Use the default same-origin /api URL: no host-specific VITE_API_URL is baked into this image.

After preparing an external production environment file and a database, a deployment can use a shared Docker network with the API container named backend, and the uploads volume attached. A TLS reverse proxy should expose the frontend; proxy trust and client-IP forwarding must be configured for that topology.
No production Compose file, domain or TLS certificate is provisioned by these changes.

## Application tests

Install dependencies and build the shared package before running the test suites:

    pnpm install --frozen-lockfile
    pnpm --filter @nodus/shared build
    pnpm --filter @nodus/backend test
    pnpm --filter @nodus/frontend test

Use test:watch instead of test for interactive development. Vitest runs backend policy, todo validation and validation-middleware tests, plus frontend grid and todo-date tests. Date cases use explicit local dates and do not depend on the current clock. No database or running server is required.
The CI runs both suites after building the shared package, before Docker builds. A failed suite blocks both image builds and their publication. The frontend suite also renders TodoRow and TodoDateField with React Testing Library/user-event in jsdom, using the real English translations and controls. These component tests complement the real HTTP/PostgreSQL suite and container smoke checks; they do not replace browser end-to-end tests.

### HTTP tests with disposable PostgreSQL

The CI starts a PostgreSQL 18 service with a dedicated nodus_test account and nodus_http_test maintenance database. The HTTP suite creates a uniquely named nodus_http_test_* database, starts the compiled API on a temporary loopback port, sends real HTTP requests, and verifies persisted data with SQL. It stops the API and drops only that generated database afterward. Automatic schema synchronization is enabled only in the child test API, never in the production process.

After building shared and backend, run the suite against a disposable local PostgreSQL instance with HTTP_TEST_DB_HOST=127.0.0.1, HTTP_TEST_DB_PORT, HTTP_TEST_DB_USERNAME=nodus_test, HTTP_TEST_DB_PASSWORD and HTTP_TEST_DB_DATABASE=nodus_http_test:

    pnpm --filter @nodus/backend test:http

The dedicated test account must be able to create databases. The suite rejects non-loopback hosts, other account/database names and missing credentials. It does not read the normal DB_* variables for its database connection. Do not point these settings at a production PostgreSQL instance.
The HTTP tests cover registration/login, rejected credentials, unauthenticated requests, todo CRUD and persistence, input validation, user isolation, cookie/CSRF checks and logout revocation. They run after the backend build; any failure blocks both image builds and publication.

## Verification performed by GitHub

1. Install with frozen lockfile; build shared package; run backend and frontend tests; type-check/build backend; run HTTP tests against disposable PostgreSQL; lint/build frontend.
2. Build each Docker image without registry authentication.
3. API: load native modules, start disposable PostgreSQL, start the image and check /health.
4. Web: validate nginx configuration; check health, SPA fallback, API/image proxy paths and WebSocket handshake against a disposable mock backend.
5. For pushes and manual runs on main, only after both images pass: transfer and load both tested images, check both package visibilities, log in, push both images, and verify private visibility.

The web proxy check uses a mock server; it does not replace full browser or API integration tests. Docker smoke checks require Docker and execute on GitHub-hosted Linux runners. A successful local TypeScript build alone does not establish that Docker images have been tested.

## References

- https://pnpm.io/docker
- https://pnpm.io/cli/deploy
- https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images
- https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
- https://typeorm.io/docs/help/faq/#how-to-use-typeorm-in-esm-projects
