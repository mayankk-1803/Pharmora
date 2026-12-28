# Architecture

apps/web serves the App Router and rewrites relative /api/v1 requests to NestJS in apps/api using API_INTERNAL_URL. Both servers bind to loopback locally. A future deployment can route the same prefix at the public edge. Swagger is available directly on the development API. No browser-facing API hostname is required.

packages/ui provides theme, layout and component sources. packages/types holds response contracts, packages/validation checks web settings and packages/config holds the strict TypeScript base. Root ESLint, Prettier defaults and Turbo tasks cover the workspace.

Nest validates configuration before listening. GET /api/v1/health/live checks HTTP liveness. GET /api/v1/health and /api/v1/health/ready concurrently ping the selected Atlas database and Redis. A failed dependency returns 503 with an opaque request ID. Mongoose opens lazily, sharing the initial connection attempt. Compose persists Redis data in a named volume. BullMQ receives connection settings without queues, workers or scheduled tasks.

## Reserved future routes on pharmora.in

- /sharma-medical-store resolves a readable public slug. Reject reserved segments and six-digit numeric slugs.
- /583921/admin resolves a six-digit routing identifier, preserving leading zeroes. Require a verified tenant membership and role before accessing private records.
- /super-admin is reserved for platform administration.

Resolve both pharmacy identifiers to a canonical tenant ObjectId. Scope queries, indexes, cache keys and future jobs to that tenant. These routes and business entities remain unimplemented.
