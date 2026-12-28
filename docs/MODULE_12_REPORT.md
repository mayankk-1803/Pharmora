# Module 12 — Website Publishing Engine

**Implemented in source. Verification deferred.**

## Owner workflow

Open Publishing at `/[identifier]/admin/publishing` with the permanent six-digit admin code. The owner dashboard shows the canonical address, copy and visit controls, current state, last publication date, saved revision, pending design changes, readiness checklist, recommendations and history. Save edits in Website Studio first. Review optional information and media through Display preferences.

Open the private preview, navigate the six pages, acknowledge review and explicitly confirm publication. The API requires the reviewed configuration fingerprint, expected publication revision and confirmation. It reevaluates readiness before activation. Unpublish, rollback, address changes and image withdrawal also require confirmation.

The publication policy uses active internal readiness rules for profile, website, licences and pharmacists. Website business details and critical findings in those categories block activation. Other findings are recommendations. Additional prerequisites are a usable address and lifecycle state, complete required business fields, validated design, available selected images, at least one current display-approved active licence and one current display-approved active pharmacist. This last minimum is a product policy choice for the disclosure sections. No score threshold or government certification is implied.

## Lifecycle and versioning

| State | Behaviour |
| --- | --- |
| DRAFT | Default. Owner preview only. |
| PUBLISHED | Six public pages use the current version when its publication time has arrived and the pharmacy and tenant are active. |
| UNPUBLISHED | Public access stops. The last version and Studio draft remain available for owner review and republication. |
| SUSPENDED | No public content or owner activation. Suspension is a platform-controlled state. No platform management interface was introduced. |

The website, linked theme, approved image references and immutable version are scoped to the owner’s pharmacy. Activation uses an Atlas transaction for the theme write lock, media approval, append-only version, website pointer, status, revision and audit entry. Concurrent publication or stale review conflicts require a refresh. Unpublishing keeps history. Rollback requires a previous eligible version of a currently published website, rechecks current conditions and appends a new version. It leaves Studio edits intact.

The snapshot contains validated design tokens, preset, fonts, typography sizes, header, hero, page and directory layouts, section settings, footer and Studio image references. Saving or resetting a draft retains previously approved Studio assets. Public requests resolve only attached, approved WebP thumbnails with the correct scope, theme, kind and slot. Public design data omits asset IDs. Owners can withdraw a Studio image across versions. A version with an unavailable image cannot be restored. Replace revoked images before publishing a draft that uses them.

Profile fields, permitted logo and portraits, services, facilities, current credentials, medicine visibility and stock availability remain request-time data. Their changes do not require republishing. Active and current credential checks include display approval version, issue and due dates and pharmacist association dates. Removed or ineligible records disappear on subsequent reads. A later readiness change does not automatically unpublish the entire site. Rollback never restores balances, approvals, credentials or previous slugs.

## URLs and cache behaviour

The six browser paths are `/[slug]`, `/[slug]/medicines`, `/[slug]/licence`, `/[slug]/pharmacist`, `/[slug]/about` and `/[slug]/contact`. Existing Next.js metadata, canonical URLs, structured data and the information-only disclaimer apply. Public reads use the existing same-origin architecture. The API sends private no-store responses. Next.js uses request-scoped memoization and no-store fetches. The dynamic sitemap includes active canonical slugs with matching version pointers. There is no persistent page cache to purge. Already open pages need a new request to reflect changes.

Onboarding and renames use the same globally unique current and historical slug registry and existing reserved-name rules. Existing pharmacy slugs remain protected by the pharmacies unique index and availability checks. Their initial registry entry is created on rename. Renaming retires the old address and claims the new one in one transaction with the pharmacy update, website revision and audit. Previous names remain reserved permanently. For eligible websites the public API resolves an alias by pharmacy identity and returns the canonical slug. Next.js redirects to that address, preserving the section and supported query parameters. No redirect reveals a private destination. Admin codes do not change.

## NestJS owner API

All paths are relative to `/api/v1/pharmacies/:adminCode/publishing`. Owner session, active membership, tenant, pharmacy and role guards apply. Mutations retain origin checks. Strict input schemas and Swagger metadata describe the actions.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /status | Lifecycle, draft comparison and slug history |
| GET | /readiness | Checklist, saved preview and review fingerprint |
| POST | /publish | First publication or republication |
| POST | /updates | Activate a saved design on a live site |
| POST | /unpublish | Disable public access |
| GET | /versions | Paginated history and current marker |
| GET | /versions/:id | Details, preview and rollback eligibility |
| POST | /versions/:id/rollback | Append a restored publication |
| POST | /versions/:id/revoke-image | Withdraw a Studio logo or hero approval |
| GET | /slug?slug=… | Check address availability |
| PATCH | /slug | Confirm an address change |

## MongoDB

- `website_versions` stores tenantId, pharmacyId, websiteId, versionNumber, publishedConfiguration, publishedBy, publishedAt, previousVersionId, restoredFrom, draftRevision and timestamps. Unique compound index on tenantId, pharmacyId, websiteId and descending versionNumber. Application model hooks reject modifications and deletion.
- `slug_aliases` stores tenantId, pharmacyId, slug, retiredAt and timestamps. Unique global slug index and a scoped descending retirement index.
- Existing websites gain currentVersionId, versionNumber, publicationRevision and extended statuses. Themes gain a publication lock counter. Media assets gain a publication approval flag. Existing audit logs record publication, updates, unpublishing, restoration, image withdrawal and address changes. Index creation uses existing Store initialization. No data migration was executed.

## Created files

- `apps/api/src/publishing/configuration.ts`
- `apps/api/src/publishing/schema.ts`
- `apps/api/src/publishing/module.ts`
- `apps/api/src/publishing/service.ts`
- `apps/web/app/[identifier]/admin/publishing/page.tsx`
- `apps/web/app/[identifier]/admin/publishing/review.tsx`
- `docs/MODULE_12_REPORT.md`

## Modified files

- `apps/api/src/auth/store.ts`
- `apps/api/src/compliance/service.ts`
- `apps/api/src/dashboard/module.ts`
- `apps/api/src/dashboard/service.ts`
- `apps/api/src/main.ts`
- `apps/api/src/management/schema.ts`
- `apps/api/src/onboarding/identifiers.ts`
- `apps/api/src/onboarding/service.ts`
- `apps/api/src/themes/module.ts`
- `apps/api/src/themes/schema.ts`
- `apps/api/src/websites/schema.ts`
- `apps/api/src/websites/service.ts`
- `apps/web/app/[identifier]/_site/public.tsx`
- `apps/web/app/[identifier]/_site/renderer.tsx`
- `apps/web/app/[identifier]/_site/website.module.css`
- `apps/web/app/[identifier]/admin/page.tsx`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/sitemap.ts`
- `packages/types/dashboard.d.ts`
- `packages/types/website.d.ts`
- `docs/PUBLIC_WEBSITES.md`
- `PROJECT_STATUS.md`

## Deferred verification and limitations

No test cases were generated or run. Lint, type checking, builds, browser and accessibility review, Atlas index creation and transaction concurrency, role isolation, media revocation, redirects, SEO, sitemap and lifecycle behaviour remain unverified. No public deployment, live publication or QR Studio work was performed. Existing records were not migrated. A legacy PUBLISHED record without a valid version pointer would remain inaccessible until an owner publishes a version through the new workflow.

