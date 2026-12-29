# Phase 03 | Pharmora on Amplify Hosting

Local preparation only. No AWS resources have been created in this phase. Follow these steps only after deployment approval.

## Frontend-only staging on AWS Amplify Gen 3

Use the existing Gen 3 console settings for the GitHub monorepo. Set Root directory to `apps/web`, Node.js 24 and Output directory to `.amplify` relative to the app root. No static export, custom API redirect or SPA fallback. The [Gen 3 Next.js adapter](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html) and [classic Hosting settings](https://docs.aws.amazon.com/amplify/latest/userguide/migrate-app.html) use different artifacts. Gen 3 ignores amplify.yml. Use the following console commands, or the equivalent deploy.install, deploy.build and deploy.output_directory settings if using amplify.jsonc.

Install command (runs the frozen workspace install from repository root in a subshell)

```sh
(cd ../.. && npm install --global pnpm@11.25.0 --no-audit --no-fund && (test -e .npmrc || printf 'node-linker=hoisted\n' > .npmrc) && pnpm install --frozen-lockfile --node-linker=hoisted --store-dir=.pnpm-store)
```

Build command

```sh
cd ../.. && node apps/web/lib/amplify.mjs --gen3
```

The wrapper checks the selected mode and invokes npx --yes @aws-amplifygen3/adapter-nextjs@1.1.1 from apps/web. It requires .amplify/deployment-manifest.json. Use a clean checkout. Set only these variables in the intended staging environment before triggering a build.

| Variable | Staging value |
| --- | --- |
| PHARMORA_DEPLOY_MODE | frontend-only-staging |
| NEXT_PUBLIC_APP_NAME | Pharmora |
| NEXT_PUBLIC_APP_URL | Actual assigned frontend HTTPS origin without a trailing slash, path or query |
| NEXT_PUBLIC_API_BASE_URL | /api/v1 |

Remove API_INTERNAL_URL entirely, including any inherited empty value. Omit PLATFORM_ROUTE_DIGEST. Leave NODE_ENV under Next.js control. The explicit mode is embedded at build time. Marketing, privacy, terms, static files and public metadata remain available. The sitemap lists only public marketing/legal pages. Backend pages return a localized 503 and API requests receive JSON 503. There is no session fallback. Confirm live CDN behavior and client navigation on AWS before sharing the staging URL.

For connected production, set PHARMORA_DEPLOY_MODE=production or remove the flag and supply both server variables from the table below at build and runtime. Rebuild. A missing or malformed backend origin fails the deployment. Keep the staging flag scoped to staging. Validate HTTPS rewrite support, cookies, uploads, SSR and the assigned origins before switching to production. The classic Hosting limits and reverse proxy options below are specific to that service.

## Classic Amplify Hosting only

Use AWS Amplify Hosting (WEB_COMPUTE), with a custom SSR deployment bundle. Pharmora uses Next.js 16.5.3 and Node-based proxy.ts. [AWS distinguishes Hosting's built-in Next.js 12–15 support from Amplify Gen 3](https://docs.aws.amazon.com/amplify/latest/userguide/amplify-gen3-vs-amplify-hosting.html). This integration keeps Next 16 and uses the [Hosting deployment specification](https://docs.aws.amazon.com/amplify/hosting/userguide/ssr-deployment-specification.html). AWS acceptance and full Next behavior remain live verification gates.

### Classic console setup

1. In Amplify Hosting choose Create new app, GitHub, and authorize access to mayankk-1803/Pharmora. Choose main, enable monorepo and enter `apps/web` as app root. Use app name Pharmora. Leave preview branches disabled until each has an isolated backend and matching origins.
2. Select SSR hosting (WEB_COMPUTE), Amazon Linux 2023, Node 24 and a service role for SSR logging. Use the checked-in root `amplify.yml` as build settings. Override any detected static or native .next output with the repository configuration. No Amplify backend provisioning or static export.
3. Confirm [monorepo settings](https://docs.aws.amazon.com/amplify/hosting/userguide/monorepo-configuration.html). Build path is `/` (repository root). Prebuild selects Node 24, installs pnpm 11.25.0 and performs a frozen hoisted workspace install. Cache .pnpm-store and apps/web/.next/cache only. Build command is `node apps/web/lib/amplify.mjs`. It enables standalone output and invokes Turbo for @pharmora/web with its workspace dependencies. Use a clean checkout without local env files or previous output.
4. Publish `apps/web/.amplify-hosting` relative to the build path with `**/*`. Include hidden .next files. The v1 deploy-manifest maps static chunks, public files and image optimization before forwarding all other requests to compute/default/server.js (nodejs24.x, port 3000 inside Hosting). No SPA index fallback or additional API redirect. Use [Amplify-Default with cookies](https://docs.aws.amazon.com/amplify/hosting/userguide/cache-configuration-type.html). Do not override private or no-store headers.
5. Set branch variables below. If the branch URL is unknown during creation, leave the required origin unset so packaging stops. Copy the assigned HTTPS branch origin from the console, configure both services, then rebuild. Restrict access during commissioning. Review the artifact and live gates before opening access.

### Connected classic branch variables

See [the sanitized example](../apps/web/.env.amplify.example). Set values in Hosting environment variables. Use bare HTTPS origins without paths, ports at their default, or trailing slashes. Rebuild for any change.

| Name | Scope | Value |
| --- | --- | --- |
| AMPLIFY_MONOREPO_APP_ROOT | Build only | apps/web |
| NEXT_PUBLIC_APP_NAME | Public build and SSR | Pharmora |
| NEXT_PUBLIC_APP_URL | Public build and SSR | Assigned branch origin, typically https://main.<app-id>.amplifyapp.com |
| NEXT_PUBLIC_API_BASE_URL | Public build and SSR | /api/v1 |
| API_INTERNAL_URL | Server build and compute | Distinct Lightsail HTTPS origin with trusted certificate, reachable from Hosting |
| PLATFORM_ROUTE_DIGEST | Compute, supplied at packaging | Existing lowercase SHA-256 hex digest of the six-digit platform route, 64 characters |

The adapter sets PHARMORA_STANDALONE itself. Only allowlisted runtime configuration is written into the compute entry point. Treat the bundle and build access as private. The digest is a routing hint with limited entropy. Nest authentication and authorization remain mandatory. Keep raw platform codes, Atlas and Redis credentials, signing keys, Cloudinary and EmailJS credentials exclusively on the backend. Never upload a production env file to Hosting.

## Lightsail handoff

Use [Phase 01](AWS_DEPLOYMENT.md) for the existing Docker prerequisites and backend configuration. Keep its full-stack Compose option separate. For a new backend-only host use docker-compose.lightsail.yml alone from the repository root alongside docker-compose.prod.yml, which supplies inherited services. Validate without secrets locally with

```sh
docker compose --env-file .env.production.example -f docker-compose.lightsail.yml config --quiet
```

On the approved host provision a private .env.production from the root example. Set NEXT_PUBLIC_APP_URL to the exact Amplify branch origin, which Compose passes to Nest as FRONTEND_URL. Configure existing Atlas TLS access and IP allowlisting, Cloudinary, EmailJS and other API-only settings there. The backend startup command for a later approved deployment is `docker compose --env-file .env.production -f docker-compose.lightsail.yml up -d --build`. The separate project uses its own Redis volume. Plan migration before switching an existing queue.

Terminate trusted HTTPS on Lightsail with Nginx. Expose only HTTPS for application traffic. Proxy /api/v1/ to http://127.0.0.1:3401 without stripping the URI or query. Set client_max_body_size 12m, disable caching, forward original Origin, cookies and security headers, preserve separate Set-Cookie responses and set trusted forwarding headers at the proxy. Keep Redis 6379 private for BullMQ. Verify client IP handling and rate limits before launch. Local web/API ports remain 3400/3401.

## Classic Hosting routing and live release gates

- Browser requests use /api/v1 through the existing Next rewrite. SSR pharmacy data and dynamic sitemap requests use API_INTERNAL_URL directly. Confirm TLS, latency, query strings, all HTTP methods, Origin, Sec-Fetch-Site and X-Pharmora, X-Profile, X-Replace and X-Platform-Code forwarding. Confirm host-only Secure HttpOnly SameSite=Lax cookies, distinct /api/v1 and /api/v1/auth paths, refresh rotation and logout. Check authenticated responses never cross users via caching.
- [Hosting compute limits responses to 5.72 MB](https://docs.aws.amazon.com/amplify/hosting/userguide/troubleshooting-SSR.html). A permitted 10 MiB document download through compute can fail with 504. Check multipart request limits separately for 5 MiB images/imports and 10 MiB documents, binary downloads and timeouts. Block release of affected flows until a working transport is verified. A candidate is a [Hosting HTTPS reverse proxy](https://docs.aws.amazon.com/amplify/hosting/userguide/redirect-rewrite-examples.html) with source `/api/v1/<*>`, target `https://<backend-host>/api/v1/<*>` and status 200 before compute. It is disabled pending confirmation of headers, multiple cookies, no caching, verbs, payload sizes and binary integrity. Avoid cross-origin redirects or relaxed origin checks.
- Confirm dynamic pharmacy slugs, draft restrictions, six-digit admin routes, platform route digest and Super Admin protection, QR links, nonce CSP and noindex headers. Check English/Hindi cookie selection, local fonts, GSAP and Toastify hydration, optimized images, manifest, service-worker updates and offline fallback. Keep APIs outside offline caches. Confirm canonical URLs, robots and sitemap reflect the assigned origin and published sites only.

## Local evidence

Frontend type generation and TypeScript passed. Parsed the YAML and ran its install and build commands on Linux with Node 24 already installed and synthetic origins. The production bundle contained 39,741,354 bytes of compute files. The packaged non-root server started offline on a read-only filesystem with writable /tmp. No synthetic backend hostname or digest variable name was found in public text assets. Backend-only Compose configuration resolved to api and redis. AWS build-image setup, artifact ingestion, CDN behavior and live backend interactions remain unverified.
