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
COPY apps/web/ apps/web/
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL NEXT_PUBLIC_API_BASE_URL=/api/v1 \
    NEXT_PUBLIC_APP_NAME=Pharmora API_INTERNAL_URL=http://api:3401 \
    PHARMORA_STANDALONE=true NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @pharmora/web build

FROM base AS runtime
ENV NODE_ENV=production PORT=3400 HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1 API_INTERNAL_URL=http://api:3401
COPY --from=build /srv/apps/web/.next/standalone/ ./
COPY --from=build /srv/apps/web/.next/static/ ./apps/web/.next/static/
COPY --from=build /srv/apps/web/public/ ./apps/web/public/
WORKDIR /srv/apps/web
RUN mkdir -p .next/cache && chown node:node .next/cache
USER node
EXPOSE 3400
HEALTHCHECK --interval=30s --timeout=8s --start-period=30s --retries=3 \
  CMD ["node","-e","fetch('http://127.0.0.1:3400/login',{redirect:'manual'}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server.js"]
