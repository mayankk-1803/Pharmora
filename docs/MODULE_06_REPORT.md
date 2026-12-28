# Pharmora — Module 06 Implementation Report

## Executive summary

The three owner management pages replace their placeholders inside the existing admin layout. Profile details come from onboarding. The owner can maintain business details, hours, licence and pharmacist records, assign one primary pharmacist and manage private files. The overview now reports these records and six setup requirements. Sites remain in DRAFT. No public disclosure, regulated verification, commerce, user provisioning or Module 07 functionality was introduced.

## Audit and initial state

The work began on a clean tree at 419beb7 (Module 05). The existing Next and Nest projects already provided a same-origin API, session refresh and revocation, account selection, owner guards, transactional onboarding, six-digit admin routing, shared UI tokens, isolated fixtures and browser tools. The prior dashboard evaluated four steps and displayed tenant-wide history. Existing profiles stored a single shift per day. No Cloudinary provider was present. The baseline passed 128 individual cases, lint, typecheck, builds, service checks and the existing owner browser flow. No unrelated changes were reset or committed.

## Implementation

| Area                              | Owner-facing behavior                                                                                                      | Implementation details                                                                                                     |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [Profile](PHARMACY_PROFILE.md)    | Prefilled identity, hospital details, contacts, address, logo, copyable weekly shifts, discard and unsaved change warnings | Sparse updates, immutable routing identifiers, version checks and legacy shift conversion                                  |
| [Licences](DRUG_LICENCES.md)      | Add, inspect, edit, search, filter, archive, restore and attach documents                                                  | Versioned records, unique normalized number per pharmacy, separate declared and calendar statuses                          |
| [Pharmacists](PHARMACISTS.md)     | Registration, association dates, qualification, private contacts, photo and documents                                      | No identity or membership creation. Single primary pointer updated in a transaction and cleared on archive or deactivation |
| [Private files](MEDIA_STORAGE.md) | File selection, drop, preview, upload, replace, cancel, download and removal                                               | Authenticated raw Cloudinary assets, server-side delivery, validated files, staged association and durable cleanup         |
| [Dashboard](DASHBOARD.md)         | Profile completion, summary cards, active links, progress and recent activity                                              | Aggregated counts and allowlisted activity with pharmacy scope for new events. Historical events carry a workspace label   |

The existing web client handles cookies, rotation, profile binding, binary responses and FormData. React Hook Form and Zod validate edits. Nest independently validates request schemas, identifiers, versions, conditional dates, status transitions and active membership. Shared controls cover form sections, progress states, field errors, file management, record views and pagination. Confirmation prompts use native dialogs. The remaining nine pages still use the existing placeholder.

The API namespace is /api/v1/pharmacies/{adminCode}. GET and PATCH /profile include hours. GET and POST /{kind} list and create records. GET and PATCH /{kind}/{id} read and edit. POST /{kind}/{id}/{action} archives, restores or sets an eligible primary pharmacist. GET and DELETE /{kind}/{id}/media/{mediaId} download and detach. POST /{kind}/{id}/media/{slot} uploads or replaces. See the linked guides for kind values, slots, input and query contracts, and [development Swagger](http://localhost:3401/api/docs).

MongoDB now uses drug_licences, pharmacists and media_assets. The pharmacies and audit_logs schemas gained backward-compatible fields. Compound indexes support scoped uniqueness, listing, status and date queries, media ownership, cleanup and activity. No destructive migration was run. Only the configured development and test environments were used. The test fixtures enforce pharmora_test and local mail.

The API added Cloudinary 2.12.1, Sharp 0.35.6, pdf-lib 1.17.1 and Zod 4.6.7. Sharp and Zod versions match dependencies already present in the workspace. Example environment files document the server-only Cloudinary settings and configurable reminder threshold. Credentials were supplied locally and remain outside tracked files.

## Verification evidence

| Command                                     | Baseline | Final |
| ------------------------------------------- | -------: | ----: |
| pnpm test                                   |       49 |   104 |
| pnpm --filter @pharmora/api test:auth       |       26 |    26 |
| pnpm --filter @pharmora/api test:onboarding |       53 |    82 |
| Individual cases                            |      128 |   212 |

The Node totals include one additional parent per live suite (27 and 83 final). They are excluded above. Service checks, the Cloudinary smoke test and Chrome runs are reported separately. The added checks cover weekly boundaries, date calculations, mass assignment, optimistic concurrency, record conflicts, archive preservation, primary races, revoked sessions, role restrictions, media isolation and orphan recovery. Existing dashboard expectations changed with the new six-step formula. The test separately verifies 100% field completion and 67% setup immediately after onboarding.

- pnpm lint, pnpm typecheck, pnpm build and git diff --check passed. Both application builds succeeded.
- pnpm --filter @pharmora/api test:services verified Redis, BullMQ and authenticated Atlas TLS reads and writes. The test removed its isolated probe.
- pnpm --filter @pharmora/api test:cloud uploaded a generated PNG and blank PDF. Unsigned authenticated paths returned 401. The public upload paths returned 404. Authorized bytes matched for both and both assets were removed. Initial PDF delivery with a signed CDN URL failed. The final adapter uses Cloudinary's time-limited download API internally.
- A malformed business URL initially raised 500. The corrected validator returns 400. A simulated failed attachment also exposed a cleanup delay. The new recovery path immediately reclaims unreferenced staged or retired assets. Mocked failure tests cover provider errors, database association conflicts, refused deletion and retry.
- Development health, proxied readiness, Swagger and the OpenAPI document returned 200. Unauthenticated calls to profile, licence, pharmacist and file routes through the normal web port returned 401 with no-store.
- Chrome used the existing fixture and isolated request forwarding to Nest on 3451. UI tests used real private file transfers, generated assets, a deliberate 503 for retry, fictional owners and local mail. The public regression used the normal application ports. No real patient or pharmacy documents were used.

## Screenshot evidence

| Workflow    | Desktop                                                                                             | Mobile                                           | Details                                                                                                                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Profile     | [Light](screenshots/module06/profile-light.png) · [Dark](screenshots/module06/profile-dark1440.png) | [Dark](screenshots/module06/profile-dark375.png) | [Hours](screenshots/module06/hours.png) · [Logo](screenshots/module06/logo.png)                                                                                                                                         |
| Licences    | [List](screenshots/module06/licences1440.png)                                                       | [List](screenshots/module06/licences375.png)     | [Add](screenshots/module06/licence-form1440.png) · [Mobile form](screenshots/module06/licence-form375.png) · [Documents](screenshots/module06/licence-documents.png)                                                    |
| Pharmacists | [List](screenshots/module06/pharmacists1440.png)                                                    | [List](screenshots/module06/pharmacists375.png)  | [Add](screenshots/module06/pharmacist-form1440.png) · [Mobile form](screenshots/module06/pharmacist-form375.png) · [Details](screenshots/module06/pharmacist-details.png) · [Primary](screenshots/module06/primary.png) |
| Overview    | [Light](screenshots/module06/dashboard1440.png) · [Dark](screenshots/module06/dashboard-dark.png)   | [Mobile](screenshots/module06/dashboard375.png)  | [All captures](screenshots/module06/)                                                                                                                                                                                   |

Chrome checked 320, 375, 768, 1024, 1440 and 1920 px, plus the existing 390 px touch flow. Checks included keyboard dismissal and focus restoration, no page overflow, field validation, saves, cancellation, navigation, multi-workspace selection, sign-out, inventory placeholder, filtering, archival, primary designation and private file download. The public landing checks covered 1440, 390, 1024, 768 and 320 px.

## Limitations and next steps

No automated malware scanner, independent penetration test, formal accessibility assessment, physical-device testing or legal verification was performed. The API validates media conservatively and delivers attachments privately. Confirmation of government requirements and publication preferences remains future work. Delivery and retry policies are documented in the storage guide. No production deployment, commit or push occurred.

[Manual verification](PHARMACY_PROFILE.md#verification) · [Development tracker](../PROJECT_STATUS.md)

Before starting Module 07, agree on inventory identity, unit and pack conventions, duplicate handling, branch scope and visibility rules. Module 07 requires separate authorization.

## File inventory

### New files

- `apps/api/src/management/module.ts`
- `apps/api/src/management/profile.ts`
- `apps/api/src/management/records.ts`
- `apps/api/src/management/rules.ts`
- `apps/api/src/management/schema.ts`
- `apps/api/src/management/scope.ts`
- `apps/api/src/media/cloud.ts`
- `apps/api/src/media/files.ts`
- `apps/api/src/media/module.ts`
- `apps/api/src/media/service.ts`
- `apps/api/test/cloud.live.ts`
- `apps/api/test/management.browser.cjs`
- `apps/api/test/management.live.ts`
- `apps/api/test/management.spec.ts`
- `apps/web/app/[identifier]/admin/controls.tsx`
- `apps/web/app/[identifier]/admin/licences/page.tsx`
- `apps/web/app/[identifier]/admin/pharmacists/page.tsx`
- `apps/web/app/[identifier]/admin/profile/page.tsx`
- `apps/web/app/[identifier]/admin/records.tsx`
- `apps/web/app/[identifier]/admin/uploads.tsx`
- `apps/web/app/[identifier]/admin/use-editor.ts`
- `docs/DRUG_LICENCES.md`
- `docs/MEDIA_STORAGE.md`
- `docs/PHARMACISTS.md`
- `docs/PHARMACY_PROFILE.md`
- `packages/types/management.d.ts`
- `docs/MODULE_06_REPORT.md`
- 19 PNGs in `docs/screenshots/module06/`, linked above

### Modified files

- `.env.example`
- `README.md`
- `apps/api/.env.example`
- `apps/api/package.json`
- `apps/api/src/audit-logs/schema.ts`
- `apps/api/src/auth/store.ts`
- `apps/api/src/common/guards/auth.ts`
- `apps/api/src/common/http.ts`
- `apps/api/src/common/types/auth.ts`
- `apps/api/src/config/validate.ts`
- `apps/api/src/dashboard/module.ts`
- `apps/api/src/dashboard/service.ts`
- `apps/api/src/main.ts`
- `apps/api/src/pharmacies/schema.ts`
- `apps/api/test/dashboard.spec.ts`
- `apps/api/test/fixture.ts`
- `apps/api/test/onboarding.browser.cjs`
- `apps/api/test/onboarding.live.ts`
- `apps/web/app/(auth)/client.ts`
- `apps/web/app/[identifier]/admin/page.tsx`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/private.tsx`
- `docs/ARCHITECTURE.md`
- `docs/DASHBOARD.md`
- `packages/types/dashboard.d.ts`
- `packages/types/index.ts`
- `pnpm-lock.yaml`
- `PROJECT_STATUS.md`
