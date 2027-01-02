# Architecture

## Direct upload boundary

All browser uploads use POST under /api/v1/pharmacies/:adminCode. Append /intent and /complete to each of these paths.

- imports/upload/:mode
- :kind/:id/media/:slot
- theme/images/:slot

The existing tenant guards, mutation limits, profile and session headers apply to both requests. Send filename and bytes, optionally repeatOf for an intentional stock repeat. Supply X-Replace on both media requests for replacements. The API returns intent, expiry, endpoint and signed fields. Only those fields and the file go to the Cloudinary raw upload endpoint. The client submits intent and assetId to complete. Nest resolves storage from its own scoped record, checks Admin API metadata and privately reads bounded bytes. No client-provided URL, hash or MIME controls processing. The application never retries through the binary proxy.

[Media lifecycle](MEDIA_STORAGE.md) covers signing and deletion. [Smart Import](SMART_IMPORT_FIX.md) covers queue ownership and retries. Deploy all worker instances before enabling the new web client. Retain the previous guarded multipart routes for older clients during migration.

apps/web serves the App Router and rewrites relative /api/v1 requests to NestJS in apps/api using API_INTERNAL_URL. Both servers bind to loopback locally. A future deployment can route the same prefix at the public edge. Swagger is available directly on the development API. No browser-facing API hostname is required.

packages/ui provides theme, layout and component sources. packages/types holds response contracts, packages/validation checks web settings and packages/config holds the strict TypeScript base. Root ESLint, Prettier defaults and Turbo tasks cover the workspace.

Nest validates configuration before listening. GET /api/v1/health/live checks HTTP liveness. GET /api/v1/health and /api/v1/health/ready concurrently ping the selected Atlas database and Redis. A failed dependency returns 503 with an opaque request ID. The auth store opens Mongoose and establishes its indexes at startup. Atlas is required for a cold start. After startup the health module checks dependencies independently. Compose persists Redis data in a named volume. BullMQ receives connection settings without queues, workers or scheduled tasks.

## Single-domain routes on pharmora.in

The public marketing surface consists of /, /privacy and /terms. The landing page renders server content with client interactions for session-aware actions, a fictional sample, anchored navigation and FAQs. No sample page is registered as a tenant. See [landing architecture and tests](LANDING_PAGE.md).

- /sharma-medical-store resolves a readable public slug. Reject reserved segments and six-digit numeric slugs.
- /583921/admin resolves a six-digit routing identifier, in the range 100000–999999. Require a verified tenant membership and role before accessing private records.
- /super-admin is reserved for platform administration.

Resolve both pharmacy identifiers to a canonical tenant ObjectId. Scope queries, indexes, cache keys and future jobs to that tenant. The super-admin route now confirms access only. Next serves /[identifier]/admin with noindex metadata. NestJS returns private pharmacy details through the existing context endpoint and the [owner dashboard aggregate](DASHBOARD.md). Readable slugs resolve through the website module. See [onboarding](ONBOARDING.md) and [multi-tenancy](MULTI_TENANCY.md).

## Module 02

The App Router auth route group shares the clinical split layout, React Hook Form and Zod forms, and a same-origin client. Protected pages initially render a shell and load authorized data from Nest. The Nest auth module wires global JWT, platform, membership and tenant role guards, the mail module and a shared Mongoose store. User, membership and audit schemas are grouped by domain. Account creation, credential changes and refresh rotation use Atlas transactions. Mail is sent after a successful commit. See [authentication](AUTHENTICATION.md).

## Module 06

ManagementModule provides branch-scoped profile and record operations. DashboardModule consumes its summary service. MediaModule encapsulates signed upload intents, legacy multipart handlers, MongoDB lifecycle state and the server-only Cloudinary adapter. The existing Store initializes the new indexes. Strict Zod schemas validate sparse and conditional request bodies alongside the existing Nest guards and global pipes. The shared web client converts file selections into two same-origin JSON calls around a credential-free direct transfer to Cloudinary. Downloads remain authenticated API responses. See [management architecture and manual review](PHARMACY_PROFILE.md) and [storage](MEDIA_STORAGE.md).

## Module 08

Next renders published sites on request using the configured internal API origin without forwarding owner credentials. Browser requests stay on the existing same-origin API. WebsiteModule separates anonymous GET handlers from owner-only preview and display operations. Both use the same scoped rendering service and web components. Website eligibility precedes all page data. Public and preview reads bypass shared caches.

The directory joins visible inventory to active catalogue records in the same tenant and pharmacy. It reuses inventory balance calculations and projects only public fields. Approval versions bind optional details to their source records. A separate attached-asset thumbnail allows display without disclosing the provider key. The existing Store creates indexes. See [website contracts](PUBLIC_WEBSITES.md).

## Module 09

ComplianceModule reads scoped pharmacy, credential and media metadata, reuses inventory balance calculations and website preferences, and selects the newest version of each internal rule. Typed evaluators run on the server. Live reads do not persist findings. Assessment creation uses the existing Redis limiter, unique scoped request and time-window indexes and an Atlas transaction for report and audit creation. DashboardService consumes a limited readiness summary. No public website service consumes assessment data. See the [readiness API](COMPLIANCE.md) and [scoring](COMPLIANCE_RULES.md).


## Unified owner experience

All routes below live under /api/v1. Existing session, origin, tenant and role guards remain in place. Under pharmacies/:adminCode/dashboard, GET catalogue searches active shared products, and GET/POST assistance reads and updates the current owner's requests. The optional tenant.serviceModel returns advisory capabilities for BASIC (site, availability and self-service), PROFESSIONAL (also inventory, studio, reports and guided setup) and FULLY_MANAGED (also managed setup and assisted lists). These are configuration metadata only. No entitlement or billing changes.

Platform GET/POST admin/catalogue and admin/assistance use the existing Super Admin and platform route guards. The catalogue stores only manually submitted, source-attributed products with an administrator rights acknowledgement. Use revision 0 to create, the current revision for same-identity updates, and retire an entry to remove it from results. Search uses normalized text, returns up to eight products and has no external data feed. Review large-catalogue search costs before scaling. Selection copies data into the tenant form. No tenant catalogue is used as a shared source.

New collections are master_medicines (unique identity) and assistance_requests (state + expiresAt, and tenantId + pharmacyId + userId + descending createdAt). Startup creates the indexes. Expiry closes access and preserves history. Support sees a ticket ID, topic, state and deadline. An assigned administrator can suggest a predefined destination. Owner acceptance does not change records. No password, impersonation, media grant or delegated editing is involved. Assignment, answer, request, acceptance and revocation use audit events. See PROJECT_STATUS.md for rollout constraints.

The dashboard no longer consumes a presentation preference. Existing membership values can remain in MongoDB. No migration is needed. Website configuration and publication count toward progress when a website exists. The licence active count is owner-declared. Readiness and publication rules stay independent. See [private credential staging](MEDIA_STORAGE.md).
