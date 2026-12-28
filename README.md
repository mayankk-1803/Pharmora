# Pharmora

The Digital Era of Pharmacy.

The [landing website](http://localhost:3400) includes a fictional pharmacy preview. [Privacy](http://localhost:3400/privacy) and [terms](http://localhost:3400/terms) are drafts. See [landing page documentation](docs/LANDING_PAGE.md) for routing, SEO, browser checks and limitations.

A multi-tenant pharmacy information, inventory display and compliance platform. Module 02 adds [sign-in](http://localhost:3400/login), [registration](http://localhost:3400/register) and account security. Verified users can [set up a pharmacy](http://localhost:3400/onboarding) and open its private [owner dashboard](docs/DASHBOARD.md). Websites stay in draft. See [onboarding](docs/ONBOARDING.md) and [tenant boundaries](docs/MULTI_TENANCY.md).

Module 06 adds [profile and hours](docs/PHARMACY_PROFILE.md), [drug licences](docs/DRUG_LICENCES.md), [pharmacist records](docs/PHARMACISTS.md) and [private Cloudinary storage](docs/MEDIA_STORAGE.md). Configure storage only in the API environment. Documents and photos stay private.

Module 07 adds private [inventory management](docs/INVENTORY.md), the [medicine catalogue](docs/MEDICINE_CATALOG.md) and [stock ledger](docs/STOCK_MANAGEMENT.md). Open Medicine Inventory from the owner dashboard. Implementation is complete. Testing and verification are deferred. See the [implementation report](docs/MODULE_07_REPORT.md).

Module 08 adds [pharmacy websites](docs/PUBLIC_WEBSITES.md) and a protected **Preview website** action in the owner dashboard. Existing drafts remain private. See the [implementation report](docs/MODULE_08_REPORT.md) for scope and deferred verification.

Module 09 adds [internal readiness](docs/COMPLIANCE.md) with [versioned rules](docs/COMPLIANCE_RULES.md), live findings and assessment history. These internal indicators do not establish legal or regulatory compliance. [Implementation report](docs/MODULE_09_REPORT.md). Verification is deferred.

## Local setup

Use Node 24.12 or newer within 24, pnpm 11.25.0, Git, Docker Desktop with Compose and access to the existing Atlas cluster. Run from the repository root in PowerShell.

```powershell
pnpm install --frozen-lockfile
if (!(Test-Path apps/api/.env)) { Copy-Item apps/api/.env.example apps/api/.env }
if (!(Test-Path apps/web/.env.local)) { Copy-Item apps/web/.env.example apps/web/.env.local }
docker compose up -d --wait
```

Module 02.1 uses the official EmailJS Node SDK. In apps/api/.env, explicitly select `MAIL_PROVIDER=local` for private development capture or set `MAIL_PROVIDER=emailjs` and supply five values in the API environment file. Use `EMAILJS_SERVICE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY`, `EMAILJS_VERIFICATION_TEMPLATE_ID` and `EMAILJS_RESET_PASSWORD_TEMPLATE_ID`. Each template uses `to_email`, `to_name`, `expiry_minutes` and exactly one of `verification_url` or `reset_url`. The API generates links from FRONTEND_URL. Only verification and recovery links use email. Password changes and completed resets revoke sessions and record audit events without sending notifications. See [dashboard and template setup](docs/AUTHENTICATION.md#emailjs-setup). Production accepts EmailJS only. Automated authentication tests force local delivery.

Follow [authentication setup](docs/AUTHENTICATION.md) to generate JWT_ACCESS_SECRET once, find verification messages in the private mailbox when using local mode and provision an administrator. Set MONGODB_URI privately in apps/api/.env. Use the complete Atlas SRV URI with URL-encoded credentials and no database path. Keep the example database names. The root .env.example is a reference only. The API reads apps/api/.env and Next reads apps/web/.env.local. API_INTERNAL_URL is server-only. Restart after configuration changes and rebuild Next after changing public values or rewrites.

```powershell
pnpm dev
```

Open [web](http://localhost:3400), [API health](http://localhost:3401/api/v1/health), or [development Swagger](http://localhost:3401/api/docs). Redis listens on 127.0.0.1 port 6382. Stop dev with Ctrl+C and Redis with `docker compose stop redis`.

## Stack and checks

Next.js App Router, React, Tailwind, local shadcn/ui-style Radix components, Lucide and Motion share strict TypeScript with NestJS REST, Mongoose, ioredis and BullMQ. Turborepo coordinates pnpm workspaces.

- `pnpm --filter @pharmora/api test:onboarding` checks drafts, identifiers, transaction rollback, concurrent completion and access control on Atlas with local mail. It includes owner management and mocked storage failures.
- `pnpm --filter @pharmora/api test:cloud` checks real private delivery using generated test assets. This requires Cloudinary credentials.
- `pnpm --filter @pharmora/api test:auth` runs live authentication tests in pharmora_test with isolated fixtures and Redis.
- `pnpm test` runs Jest and Supertest with isolated service doubles.
- `pnpm --filter @pharmora/api test:services` checks Redis and BullMQ, pings Atlas and writes and reads a marker in a unique pharmora_test collection before dropping that collection. Missing credentials fail this check.
- `pnpm typecheck`, `pnpm lint`, `pnpm format` and `pnpm build` check types, lint, format and compile both apps.
- To reproduce the degraded proxy test, build first, start `pnpm --filter @pharmora/web start` alone with Redis running and port 3401 free. In another terminal run `pnpm --filter @pharmora/api exec node -r ts-node/register test/proxy.ts`. The temporary Nest server simulates a failed database and closes on completion.

## Troubleshooting

If startup fails, check required variables and database names against the app examples. Check the Atlas IP access list, DNS SRV resolution and database user permissions for a failed ping. Check Redis with `docker compose ps` and `docker compose exec redis redis-cli ping`. For a proxy error, compare /api/v1/health/live on both ports and check API_INTERNAL_URL. If ports conflict, adjust the app scripts, environment URLs and Compose mapping together. Leave unrelated processes running. Use pnpm.cmd if PowerShell blocks pnpm.ps1.

See [status](PROJECT_STATUS.md) and [architecture](docs/ARCHITECTURE.md).
