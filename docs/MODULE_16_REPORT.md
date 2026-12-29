# Module 16 — Super Admin Dashboard

**Implemented in source · Verification deferred**

## Local routing

The development identifier was generated with Node crypto.randomInt in the inclusive range 100000–999999 after checking the configured Atlas development pharmacy collection for collisions. It is persisted as SUPER_ADMIN_ROUTE_CODE in the ignored API environment file. The server-only Next.js proxy uses PLATFORM_ROUTE_DIGEST, the SHA-256 hex digest of the same six digits, in the ignored web environment file. Neither value belongs in public build variables or source control. The code identifies a route and confers no privileges.

For initial local setup, run `node --env-file=.env configure-platform.cjs` from `apps/api` with the existing development environment files present. The script keeps an existing configured code, refuses collisions and mismatched configuration, checks only pharmora_dev and does not write to MongoDB. Keep the configuration across restarts. Restart both development processes after configuration changes. Nest refuses startup on a conflicting pharmacy code. Onboarding excludes the configured value from future random allocations.

The proxy rejects incorrect platform identifiers and the former /super-admin path with HTTP 404 before the loading boundary. The private profile contains platformDestination only for a signed-in super-admin. Login, the landing page, account navigation and installed-app launch use that shared destination. API cookies retain their existing paths. The browser authenticates the private workspace through the API before rendering any records. Routes remain on one origin and use no locale prefixes.

## Frontend routes

| Route | Scope |
| --- | --- |
| /[identifier]/super-admin | Database counts, infrastructure availability and recent activity |
| /[identifier]/super-admin/pharmacies | Pharmacy and tenant directories, owners, membership, onboarding and website status |
| /[identifier]/super-admin/users | Verification, onboarding, account state, memberships and session revocation |
| /[identifier]/super-admin/websites | Canonical addresses, status, last publication, version count and three recent versions |
| /[identifier]/super-admin/compliance-rules | Latest supported rules and paginated revision history |
| /[identifier]/super-admin/audit-logs | Read-only activity with actor or affected user, tenant, pharmacy, event and India date filters |
| /[identifier]/super-admin/settings | Live dependency health and a link to existing account security controls |

Navigation collapses on desktop and scrolls horizontally on mobile. The interface uses existing cards, theme controls, bilingual labels, India date formatting, paginated tables and confirmation dialogs. Record values, audit codes and custom descriptions retain their source text.

## API and permissions

All listed routes use the /api/v1/admin prefix and the existing verified, active user and session guards. The SUPER_ADMIN role and X-Platform-Code header are required on every endpoint. The web client also sends the expected profile ID. Existing same-origin mutation checks, throttling and no-store responses apply. Strict Zod input validation and Swagger metadata cover the administrative interface.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /overview | Live counts, recent events and service health |
| GET | /health | MongoDB and Redis reachability with check time |
| GET | /pharmacies, /tenants, /users, /websites | Searchable directories with 12 rows per page |
| GET | /compliance-rules | Latest rules, or history by rule code using the history parameter |
| GET | /audit-logs | Restricted metadata filtered by q, userId, tenantId, pharmacyId, event, from and to |
| POST | /pharmacies/:id/actions, /tenants/:id/actions | Activate or suspend |
| POST | /users/:id/actions | Activate, suspend or revoke sessions |
| POST | /websites/:id/actions | Suspend or restore with publication revision matching |
| POST | /compliance-rules/:id/revisions | Append a validated revision against the latest version |

All changes require explicit confirmation and a reason. Status changes check the expected state. The server rechecks and locks the acting account inside the transaction, including a live-session check. Self-suspension and removal of the final active verified administrator are blocked. Suspension revokes account sessions and invalidates unused password resets. There is no role editor, impersonation, destructive deletion or direct publication action.

## Data and lifecycle

- No new MongoDB collections or bulk migrations. Directory queries project limited metadata. Password hashes, tokens, private assets, published design snapshots and arbitrary audit payload fields are excluded.
- Administrative mutations append audit events in the same transaction. The audit schema adds an optional immutable reason excluded from normal selections. The viewer exposes event metadata only. Model hooks reject edits and deletions of existing logs. Database-level access policy remains an infrastructure responsibility.
- Pharmacy and tenant suspension use existing active-state checks in private and public services. Lifting the restriction leaves publication state untouched. A previously published site can become reachable again. An unpublished site remains unpublished.
- Direct website suspension increments publicationRevision. Restoration leaves the website UNPUBLISHED and requires the ordinary owner publication flow. Existing versions, addresses, aliases and disclosure approvals remain intact.
- Rule edits append a new compliance_rules document under the existing unique ruleCode/version index. The latest revision controls future evaluation. Previous assessments are preserved. Edits are limited to supported evaluators, descriptions, weights, severity, eligibility and supported pharmacy types. Baseline critical rules and WEB_BUSINESS cannot be disabled or narrowed. Baseline critical severity cannot be lowered. Readiness is an internal checklist and provides no government certification.

## Files created

- `apps/api/configure-platform.cjs`
- `apps/api/src/platform/actions.ts`
- `apps/api/src/platform/directory.ts`
- `apps/api/src/platform/input.ts`
- `apps/api/src/platform/module.ts`
- `apps/web/app/[identifier]/super-admin/[[...section]]/page.tsx`
- `apps/web/app/[identifier]/super-admin/model.ts`
- `apps/web/app/[identifier]/super-admin/console.tsx`
- `apps/web/app/[identifier]/super-admin/confirm.tsx`
- `apps/web/app/[identifier]/super-admin/records.tsx`
- `docs/MODULE_16_REPORT.md`

## Files modified

- `apps/api/.env.example`
- `apps/web/.env.example`
- `apps/web/proxy.ts`
- `apps/web/app/(auth)/client.ts`
- `apps/web/app/(auth)/protected.tsx`
- `apps/web/app/(auth)/account/security/page.tsx`
- `apps/web/app/landing/interactions.tsx`
- `apps/web/i18n/en.json`
- `apps/web/i18n/hi.json`
- `apps/api/src/config/security.ts`
- `apps/api/src/auth/dto.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/onboarding/identifiers.ts`
- `apps/api/src/main.ts`
- `apps/api/src/audit-logs/schema.ts`
- `PROJECT_STATUS.md`

Local ignored configuration files also updated include `apps/api/.env` and `apps/web/.env.local`. The previous `apps/web/app/(auth)/super-admin/page.tsx` was removed.

## Limitations and deferred verification

No administrator was provisioned or promoted. Access requires an existing active, verified SUPER_ADMIN account. Health reports current dependency availability and does not retain monitoring history. Website oversight displays a recent history summary. Detailed owner publishing controls remain in the existing owner workspace. Audit filters use record IDs and exact event codes. The viewer intentionally excludes stored reasons and free-form audit fields.

The development collision lookup was part of configuration. No automated tests were generated or executed. Compilation, startup, authorization and 404 behavior, session invalidation, concurrent mutations, lifecycle and rule-history behavior, mobile layouts and translations remain deferred. No public deployment, analytics, notifications or Module 17 work was performed.

