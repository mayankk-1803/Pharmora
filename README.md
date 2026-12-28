# Pharmora

The Digital Era of Pharmacy.

A multi-tenant pharmacy information, inventory display and compliance platform. Module 01 supplies a development welcome page and infrastructure only.

## Local setup

Use Node 24.12 or newer within 24, pnpm 11.25.0, Git, Docker Desktop with Compose and access to the existing Atlas cluster. Run from the repository root in PowerShell.

```powershell
pnpm install --frozen-lockfile
if (!(Test-Path apps/api/.env)) { Copy-Item apps/api/.env.example apps/api/.env }
if (!(Test-Path apps/web/.env.local)) { Copy-Item apps/web/.env.example apps/web/.env.local }
docker compose up -d --wait
```

Set MONGODB_URI privately in apps/api/.env. Use the complete Atlas SRV URI with URL-encoded credentials and no database path. Keep the example database names. The root .env.example is a reference only. The API reads apps/api/.env and Next reads apps/web/.env.local. API_INTERNAL_URL is server-only. Restart after configuration changes and rebuild Next after changing public values or rewrites.

```powershell
pnpm dev
```

Open [web](http://localhost:3400), [API health](http://localhost:3401/api/v1/health), or [development Swagger](http://localhost:3401/api/docs). Redis listens on 127.0.0.1 port 6382. Stop dev with Ctrl+C and Redis with `docker compose stop redis`.

## Stack and checks

Next.js App Router, React, Tailwind, local shadcn/ui-style Radix components, Lucide and Motion share strict TypeScript with NestJS REST, Mongoose, ioredis and BullMQ. Turborepo coordinates pnpm workspaces.

- `pnpm test` runs Jest and Supertest with isolated service doubles.
- `pnpm --filter @pharmora/api test:services` checks Redis and BullMQ, pings Atlas and writes and reads a marker in a unique pharmora_test collection before dropping that collection. Missing credentials fail this check.
- `pnpm typecheck`, `pnpm lint`, `pnpm format` and `pnpm build` check types, lint, format and compile both apps.
- To reproduce the degraded proxy test, build first, start `pnpm --filter @pharmora/web start` alone with Redis running and port 3401 free. In another terminal run `pnpm --filter @pharmora/api exec node -r ts-node/register test/proxy.ts`. The temporary Nest server simulates a failed database and closes on completion.

## Troubleshooting

If startup fails, check required variables and database names against the app examples. Check the Atlas IP access list, DNS SRV resolution and database user permissions for a failed ping. Check Redis with `docker compose ps` and `docker compose exec redis redis-cli ping`. For a proxy error, compare /api/v1/health/live on both ports and check API_INTERNAL_URL. If ports conflict, adjust the app scripts, environment URLs and Compose mapping together. Leave unrelated processes running. Use pnpm.cmd if PowerShell blocks pnpm.ps1.

See [status](PROJECT_STATUS.md) and [architecture](docs/ARCHITECTURE.md).
