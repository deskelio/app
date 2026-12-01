# Docker images and GHCR

## Images and workflow

- API: ghcr.io/<repository-owner>/nodus-api:sha-<full-commit>
- Web: ghcr.io/<repository-owner>/nodus-web:sha-<full-commit>
- Initial platform: linux/amd64. ARM servers require an additional build target.
- Pull requests run application checks and build/verify both images without publishing.
- Pushes to main automatically publish both private images after application checks and both container verifications succeed.
- Manual workflow_dispatch runs on main also publish automatically after both images pass. Other branches and pull requests only build and verify; no registry authentication or publication runs there.

ci.yml runs these stages: Checks -> Back-end/Front-end images -> Tests (Back-end / Front-end / Security in parallel) -> Publish. After checkout and tool setup, Checks first audits production dependencies with pnpm audit --prod --audit-level=high, then installs dependencies, builds the shared package, checks types and runs frontend lint. High/critical vulnerabilities or registry errors block the pipeline; the audit does not modify dependencies. The compiled shared package is reused by later test jobs.
Each image has separate Build and Verify jobs. Docker caches use separate api/web scopes. Both images are always transferred between their own build and verification runners, including on pull requests.
Tests contains three parallel jobs on isolated runners: Back-end (unit tests), Front-end (unit/React tests), and Security (the existing HTTP/PostgreSQL suite, renamed without changing its coverage). Each job installs dependencies and restores shared. A failed job blocks publication and requests cancellation of running siblings. HTTP tests load the already verified nodus-api artifact from the current run and start that image with --pull=never; no additional API build or backend-build artifact is needed. PostgreSQL starts only when the Security job begins. Publish depends only on the complete Tests group; image verification is a transitive prerequisite.
Publication on main requires both image verifications, both application test suites and HTTP tests to succeed. It pushes the tested images without rebuilding, after both private visibility checks. Only the publication job receives packages: write.
All workflow jobs default to read-only repository access plus actions: write for cancellation/cleanup. Failed checks, builds, verifications or test jobs request cancellation of the current run after local cleanup. Cancellation is asynchronous and cannot stop a parallel process instantly. Fork PR tokens may lack write permission; in that case downstream work and publication are still blocked, but running siblings may finish.
Container cleanup runs on the runner that owns the containers. The final Clean-up step in Publish removes only shared-package, backend-build, nodus-api and nodus-web artifacts from the current run, even if publication fails. If Publish never starts or write access is unavailable, the artifacts expire after one day. There is no separate artifact-cleanup node in the graph. GitHub-managed Post action hooks still execute automatically and cannot be merged into this explicit cleanup job.
Docker build summaries, .dockerbuild uploads and Vitest job summaries are disabled. Test results remain available in console logs and GitHub annotations.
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
The CI runs both suites after both Docker images have been built and verified, reusing the shared package compiled by Checks. A failed suite blocks both image builds and their publication. The frontend suite also renders TodoRow and TodoDateField with React Testing Library/user-event in jsdom, using the real English translations and controls. These component tests complement the real HTTP/PostgreSQL suite and container smoke checks; they do not replace browser end-to-end tests.

### HTTP tests with disposable PostgreSQL

With HTTP_TEST_API_IMAGE set on Linux, the suite starts the loaded commit image using Docker host networking, forwarding only explicit API settings and removing its uniquely named container afterward. Without that variable, local tests still start build/app.js and require a backend build.

The CI starts a PostgreSQL 18 service with a dedicated nodus_test account and nodus_http_test maintenance database. The HTTP suite creates a uniquely named nodus_http_test_* database, starts the compiled API on a temporary loopback port, sends real HTTP requests, and verifies persisted data with SQL. It stops the API and drops only that generated database afterward. Automatic schema synchronization is enabled only in the child test API, never in the production process.

After building shared and backend, run the suite against a disposable local PostgreSQL instance with HTTP_TEST_DB_HOST=127.0.0.1, HTTP_TEST_DB_PORT, HTTP_TEST_DB_USERNAME=nodus_test, HTTP_TEST_DB_PASSWORD and HTTP_TEST_DB_DATABASE=nodus_http_test:

    pnpm --filter @nodus/backend test:http

The dedicated test account must be able to create databases. The suite rejects non-loopback hosts, other account/database names and missing credentials. It does not read the normal DB_* variables for its database connection. Do not point these settings at a production PostgreSQL instance.
The HTTP tests cover registration/login, rejected credentials, unauthenticated requests, todo CRUD and persistence, input validation, user isolation, cookie/CSRF checks and logout revocation. They run after the backend build; any failure blocks publication.

## Verification performed by GitHub

1. Checks: audit production dependencies (high/critical) before installing with frozen lockfile; build shared package; type-check frontend/backend; lint frontend.
2. Build and then verify each image, in separate jobs, without registry authentication.
3. Tests: Back-end, Front-end and Security run in parallel; Publish waits for all three jobs to succeed.
4. Security: the renamed HTTP/PostgreSQL job runs the verified backend image against disposable PostgreSQL; verify authentication, CRUD, persistence, isolation and CSRF.
5. Publish both private images automatically on main only after every preceding stage succeeds.
6. Clean-up containers on their owning runner; remove temporary artifacts in the final Publish step when that job runs.

The web proxy check uses a mock server; it does not replace full browser or API integration tests. Docker smoke checks require Docker and execute on GitHub-hosted Linux runners. A successful local TypeScript build alone does not establish that Docker images have been tested.

## References

- https://pnpm.io/docker
- https://pnpm.io/cli/deploy
- https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images
- https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
- https://typeorm.io/docs/help/faq/#how-to-use-typeorm-in-esm-projects
