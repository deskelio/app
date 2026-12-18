FROM node:24-bookworm-slim AS build

COPY --from=ghcr.io/pnpm/pnpm:12.15.0 /opt/pnpm /opt/pnpm

RUN ln -s /opt/pnpm/pnpm /usr/local/bin/pnpm
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/frontend/package.json ./apps/frontend/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/sdk/package.json ./packages/sdk/package.json

RUN pnpm install --frozen-lockfile

COPY packages/shared ./packages/shared
COPY apps/backend ./apps/backend

RUN pnpm --filter @deskelio/shared build \
    && pnpm --filter @deskelio/backend build \
    && pnpm --filter @deskelio/backend --prod deploy /out \
    && cp -R apps/backend/build /out/build

FROM node:24-bookworm-slim AS runtime

ENV NODE_ENV=production PORT=3000

WORKDIR /app

COPY --from=build --chown=node:node /out/package.json ./package.json
COPY --from=build --chown=node:node /out/node_modules ./node_modules
COPY --from=build --chown=node:node /out/build ./build

RUN mkdir -p uploads/images data && chown -R node:node uploads data

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then((r) => {if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "build/app.js"]
