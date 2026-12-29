FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS base
WORKDIR /srv

FROM base AS tools
RUN npm install -g pnpm@11.25.0 --no-audit --no-fund
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/config/package.json packages/config/
COPY packages/types/package.json packages/types/
COPY packages/validation/package.json packages/validation/
COPY packages/ui/package.json packages/ui/
RUN --mount=type=cache,id=pharmora-pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store

FROM tools AS build
COPY packages/ packages/
COPY apps/api/ apps/api/
RUN pnpm --filter @pharmora/api build
RUN --mount=type=cache,id=pharmora-pnpm,target=/pnpm/store \
    pnpm --store-dir=/pnpm/store --filter @pharmora/api deploy --legacy --prod /release

FROM base AS runtime
ENV NODE_ENV=production PORT=3401 API_BIND_HOST=0.0.0.0
COPY --from=build /release/node_modules ./node_modules
COPY --from=build /srv/apps/api/dist ./dist
USER node
EXPOSE 3401
HEALTHCHECK --interval=30s --timeout=8s --start-period=60s --retries=3 \
  CMD ["node","-e","fetch('http://127.0.0.1:3401/api/v1/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","dist/main.js"]
