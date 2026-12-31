# Pharmora AWS preparation — Phase 01

## Upload rollout

1. Verify existing backend Cloudinary variables, scoped folder prefix, APP_ENV and outbound HTTPS access from the API and workers. The configured account reported Free and authenticated raw JPG and PNG objects. The [plan comparison](https://cloudinary.com/pricing/compare-plans) lists 10 MB raw and 500 Admin API requests per hour. Each completion needs a metadata lookup. Check actual quotas and the exact 10 MiB document boundary before release.
2. In an isolated environment confirm signed raw upload, Admin lookup, private download and removal for every format. Check PDF and ZIP-related restrictions on this account, including XLSX. Verify ordinary anonymous URLs cannot read files. Keep storage private. If private retrieval is unavailable, pause rollout and evaluate private Amazon S3 with approval.
3. Roll out the Lightsail API and all BullMQ workers together. Confirm startup index creation, health, queue recovery and cleanup. No data reset, historical migration, new secrets or new paid service is required. Avoid reverting workers while intent-backed jobs are pending.
4. Follow the [Amplify release steps](AWS_AMPLIFY_DEPLOYMENT.md). Monitor verification failures, throttling and orphan cleanup. During rollback restore the web client first and retain the compatible API until jobs drain. Legacy uploads can still hit WAF.

Phase 01 covers local production packaging for Linux AMD64. No infrastructure, registry push, database provisioning or deployment is part of this phase. The original checkout contained only the development Compose file and development environment examples. No previous production Dockerfiles, production Compose file or AWS guide appeared in local Git history.

## Reproduce the build

Run from the repository root with Docker Desktop in Linux mode or Docker Engine with the Compose plugin and BuildKit. No credentials are required. Use a clean shell because exported environment variables take precedence over the example file.

```sh
docker compose --env-file .env.production.example -f docker-compose.prod.yml config --quiet
docker compose --env-file .env.production.example -f docker-compose.prod.yml build api web
```

These commands create local images named `pharmora-api:phase01` and `pharmora-web:phase01`. The example origin is deliberately invalid. Do not start a production stack with the example. The API initializes indexes and workers during startup, so pointing it at a real database is a separate operational action.

The build uses a pinned Debian Node 24 base, pnpm 11.25.0 and the frozen workspace lockfile. The web build enables `PHARMORA_STANDALONE` and traces the monorepo root. It copies the standalone server, static assets and public folder. The API uses the Nest TypeScript production configuration and a production-only pnpm deployment. Its runtime contains the compiled server, BullMQ workers, Tesseract English data, PDFium WASM, Sharp, Canvas, Argon2, QR libraries and Latin and Devanagari fonts. Keep the Linux native dependencies and optional platform binaries. Never copy Windows node_modules into these images.

## Network and storage

| Service | Endpoint | Access |
| --- | --- | --- |
| Next.js | 127.0.0.1:3400 | Host Nginx upstream, only published port |
| NestJS | api:3401 | Application bridge, internal requests and /api/v1 rewrites |
| Redis | redis:6379 | Internal queue network shared with the API only |

Redis uses a separate project-scoped volume, append-only persistence with one-second fsync and no eviction for BullMQ. The API requires outbound DNS and access to the designated Atlas cluster, Cloudinary and EmailJS. The browser uses the application origin for API requests and api.cloudinary.com for signed uploads. Keep 3400, 3401 and 6379 closed to public ingress. Never attach untrusted containers to the private queue network. Redis relies on that isolation and has no password configured here. Monitor memory, disk and queue backlogs. Plan backups before live use.

The web and API processes run as node, Redis as redis. Compose drops capabilities, disables privilege escalation, rotates container logs and uses restart unless-stopped. Redis PING gates API startup. API readiness at `/api/v1/health/ready` checks Atlas and Redis before web startup. Web health checks `/login`. An unhealthy status alone does not restart a running container.

## Environment handoff

Keep the real environment outside Git with restricted file permissions or inject it from a secret store. Use `.env.production.example` as a field list. Never print resolved Compose configuration with secrets. Operators with Docker access can read container environment variables.

- Set NEXT_PUBLIC_APP_URL to the exact public HTTPS origin without a trailing slash. This is the only application build argument. Rebuild web when it changes and use the same value at runtime. Compose passes it to the API as FRONTEND_URL. Keep secure cookies enabled.
- Supply MONGODB_URI for the existing designated Atlas SRV cluster with TLS and an authorized restricted account. Compose defaults to APP_ENV=production and MONGODB_DB_NAME=pharmora. The API checks both against the URI database path and enforces the isolated test name. See [Lightsail staging](AWS_AMPLIFY_DEPLOYMENT.md#lightsail-staging) for the separate staging settings. There is no MongoDB container or migration step.
- Supply a fresh high-entropy URL-safe JWT_ACCESS_SECRET of at least 43 characters. Set the existing six-digit SUPER_ADMIN_ROUTE_CODE only on the API. PLATFORM_ROUTE_DIGEST is the lowercase SHA-256 hex digest of the same six ASCII digits with no newline, provided only to the web server at runtime. Protect both values. Authentication and authorization remain mandatory.
- Supply the EmailJS service, public and private keys and both template IDs. Keep EMAILJS_SHARED_INVITATIONS false until the [shared verification template](AUTHENTICATION.md#optional-staff-invitations) supports invitations. Supply all three Cloudinary credentials for media support. Do not use public build variables for credentials.
- Separate the production Compose project from local development. Development keeps its existing loopback bindings, Redis host port 6382 and normal Next.js dev command. Do not run both web servers on the same host port.

## Host Nginx handoff

Example location inside the eventual HTTPS virtual host. Preserve the original paths, cookies, Origin and request headers. No special routing rules are needed for six-digit admin paths, Super Admin, slugs or QR query parameters. Choose a fixed trusted server name and reject unknown hosts. Do not log sensitive query strings.

```nginx
location / {
    client_max_body_size 12m;
    proxy_pass http://127.0.0.1:3400;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header Connection "";
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 120s;
}
```

Before public traffic, validate TLS, forwarded client IP handling for rate limits, request-size boundaries and origin checks through the actual proxy chain. The existing API uses the socket IP unless proxy trust is configured. Clients may share the Next.js proxy rate-limit bucket. Avoid blindly trusting incoming forwarded headers. Do not cache private responses or place credentials or route codes into public configuration.

## Phase 01 evidence and limits

- Docker Engine 29.9.2 and Compose v5.6.1 were available locally. Both Compose files validated. Both production builds and image exports succeeded on Linux AMD64. The standalone web server started with networking disabled.
- Offline inspection found the OCR data, WASM and font files. Native and queue modules loaded without launching the Nest application. The Redis image provides a non-root user with a writable data directory.
- The initial checkout was clean on main at 6e29435, tracking origin/main. The GitHub remote was already configured. Local tracked-path and high-signal content checks found environment examples and a synthetic test URI. These checks are limited and do not establish repository visibility, branch protection or a complete secret audit.
- No automated tests, real data access, live email, media processing, OCR jobs, queue processing, AWS resources or public deployment. Live readiness, backup recovery, dependency vulnerability review and proxy validation remain separate. Phase 02 is GitHub repository preparation.
