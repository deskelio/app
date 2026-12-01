# Docker images and GHCR

## Images and workflow

Image names use the lowercase GitHub owner/repository followed by the component:

- Backend: ghcr.io/<owner>/<repository>-backend:sha-<full-commit>
- Frontend: ghcr.io/<owner>/<repository>-frontend:sha-<full-commit>
- For this repository: ghcr.io/shuurei/todo-rest-api-backend and ghcr.io/shuurei/todo-rest-api-frontend.
- Platform: linux/amd64. ARM deployments require another build target.

Checks -> parallel Back-end/Front-end builds -> parallel Back-end/Front-end tests -> Publish.
The CI calls the build workflow once, just like the tests workflow. Both use fixed Back-End/Front-End job names so graph labels do not depend on evaluating inputs at runtime. Shared image-building steps live in `.github/actions/build-image/action.yml`.
Checks audits production dependencies before installation, then builds shared, checks types and runs frontend lint. High/critical vulnerabilities and audit registry errors block the pipeline.
Both images must build and both test suites must pass before publication. Pull requests never publish; pushes and manual runs on main publish automatically. Publish loads the images built by this run without rebuilding. Only Publish has packages: write; other jobs have contents: read.
There are no HTTP/PostgreSQL tests or container smoke checks. A successful build does not verify application startup or HTTP behavior. Failures block downstream jobs but do not actively cancel siblings.
Docker build summaries, build-record uploads and Vitest summaries are disabled. The shared-package and image-backend/image-frontend artifacts expire after one day; there is no custom artifact cleanup.
The sha tag identifies source but can be overwritten by a rerun; deploy by digest when immutable references are needed. Registry pushes are sequential, not atomic: a second push failure can leave only the first image published.
Existing nodus-api/nodus-web packages are not renamed or deleted automatically.

## Visibility and authentication

The workflow accepts private or public GHCR packages and does not check or change their visibility. Publication uses GITHUB_TOKEN. Package access and visibility are managed in GitHub settings.
Public images expose their bundled code, dependencies and configuration. Supply credentials at runtime. The Docker context excludes .env files, .npmrc, common private-key formats and uploads; no build secrets or credential build arguments are configured. These exclusions are not a guarantee that source code never contains embedded secrets. Inspect the built image and its history before making it public.
Private-image pulls from a deployment host require read-only package access. No VPS deployment or release creation is included.

## Build locally

Run at the repository root with Docker in Linux-container mode:

    docker build -f apps/backend/Dockerfile -t todo-rest-api-backend:local .
    docker build -f apps/frontend/Dockerfile -t todo-rest-api-frontend:local .

Both apps depend on packages/shared, so the build context must be the repository root.
Frontend translations are versioned JSON files included directly in the build. No generation step, translation artifact, external model or extra build argument is needed. See [translations.md](translations.md).
The builders use pnpm 12.15.0 and the frozen lockfile. Backend runtime includes compiled JavaScript and production dependencies. tsc-alias resolves ESM imports; native argon2/sharp are built for Linux.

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
The CI runs both suites after both Docker images have been built, reusing the shared package compiled by Checks. A failed suite blocks publication. The frontend suite also renders TodoRow and TodoDateField with React Testing Library/user-event in jsdom, using the real English translations and controls. These tests do not replace HTTP integration or browser end-to-end tests.

## References

- https://pnpm.io/docker
- https://pnpm.io/cli/deploy
- https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images
- https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
- https://typeorm.io/docs/help/faq/#how-to-use-typeorm-in-esm-projects
