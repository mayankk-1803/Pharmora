# Module 18 — Security & Performance Hardening

**Implemented in source. Comprehensive verification deferred to Module 19.**

## Security review

- Access tokens now require ObjectId-shaped subject and session claims, an issue time and a positive lifetime within the configured limit. Existing HS256, issuer, audience, expiry, live session and verified active account checks remain. Guard reads select the current role only. Refresh cookies must match the generated 32-byte base64url format. Revoking a selected session now targets its user-scoped family so an intervening rotation does not leave the replacement live. Reuse invalidation also filters by user.
- Retained Argon2id, dummy verification, transactional rotation, hashed refresh storage, HttpOnly SameSite cookies with scoped paths, production HTTPS and secure cookie requirements. Cross-site mutation metadata is rejected alongside the exact origin and custom header checks. Parsed query and body objects reject operator, dotted and prototype keys and nesting beyond 24 levels before controllers. Multipart handlers retain their separate file and field limits.
- Both admin paths retain six-digit validation. Owner access still needs active pharmacy, tenant, membership and role. An explicit tenant conflicting with the resolved pharmacy fails closed. The platform route digest and code are routing checks. Nest independently checks SUPER_ADMIN against the current account.
- Next sends a fresh script nonce through request and response CSP and the theme provider. Production omits unsafe-eval. Inline styles remain for themes and motion. Object embedding, framing by other sites, base overrides and unrelated browser permissions are restricted. Same-origin camera access remains. Verify hydration, QR printing and install flows in browsers.
- Public rendering skips the mutable theme query. Published design values come from the scoped validated version with fixed fallback colors. Reviewed alias resolution, active tenant and pharmacy checks, publication revision recheck, credential disclosure versions, approved attached theme thumbnails and the medicine response allowlist. Stock quantities, supplier data and Cloudinary signatures stay outside that mapping. Live permission changes during rendering still need concurrency checks.

## Uploads and processing

- Validated ZIP directory boundaries and local entry headers before bounded XML repacking. Reject merged cells, hyperlinks and embedded objects, cap worksheet cells and reject oversized CSV before delimiter detection. Existing signature, strict UTF-8, formula, row and decompression checks remain. Complex workbooks may need conversion to plain values.
- PDF inspection now walks nested dictionaries and arrays with depth and object budgets. OCR closes each PDF page even on failure and retains document, library and worker cleanup. Image transformations have a ten-second Sharp timeout and recognition a 45-second deadline per image or page. Images are re-encoded without original metadata. Authenticated Cloudinary downloads reject invalid expected lengths or sizes above 10 MiB before fetching. Existing fixed HTTPS provider origin, redirect denial and exact byte checks remain.
- No antivirus or content disarm service. Original PDF metadata may remain. Structural checks run after PDF parsing and cannot bound every native allocation or parser stall. OCR initialization and synchronous parsing lack a process-wide deadline. Keep files private and assess isolated processing and malware scanning before production. No new temporary files or remote input sources.

## Data and queues

- Session index now includes descending creation time after user and revocation state. Audit history adds descending _id after tenant, pharmacy and descending creation time. Added event and descending creation time for lifecycle reports. Added notification owner/read-state/descending creation time/descending _id and global creation time/read-state indexes, plus import creation time/status for platform counts. Existing startup createIndexes is additive. No database access, collection drops or index removal performed. Check query plans, write cost and any redundant prefix indexes before rollout.
- Removed a duplicate unread count and unused category and form aggregations on featured medicines. Bounded MongoDB pool waits at three seconds. Existing scoped inventory, compliance, date-range analytics, publication, TTL and movement idempotency indexes remain. Deep skip pagination and substring searches can still be expensive.
- Restored missing five-minute Redis view grants with atomic single-use redemption. Fixed the audit helper's missing async declaration. Redis attempts graceful quit with disconnect fallback. Scheduled reminder checks retain at most 10,000 successful jobs for up to two hours and failures up to 100 for seven days, subject to BullMQ cleanup on job completion. Retained scheduler upsert, hourly job IDs, backoff, Smart Import revision IDs, retry limits and database outcome tracking. Check high-volume deduplication, restart and shutdown behavior live.
- Reviewed Atlas hostname, TLS and explicit environment database selection, EmailJS and Cloudinary credential handling, development-only Swagger, request IDs, generic errors, private no-store headers and Redis throttles. No secrets changed. Shared proxy addresses can pool rate limits. Configure trusted edge limits and private Redis networking before deployment.

## Web and PWA

Studio splits the preview renderer into a separate chunk. Owner reads can be cancelled before dispatch. Analytics results are keyed by request function and date range. Narrow inventory cards can defer offscreen layout. Updated table labeling, focus visibility, reduced-motion scrolling, Hindi line height and translation callback stability. Retained local fonts, Next image handling and request-scoped public rendering. No measured speedup claimed.

The new shell cache keeps the static allowlist and excludes API routes. Navigation bypasses HTTP cache with offline fallback. Draft reads recheck the owner after decryption and other tabs react to storage clearing. Service worker update listeners are removed on cleanup. Existing nonextractable AES-GCM keys, owner checks, logout cleanup, expected stock versions and movement idempotency keys remain. Verify account switching, offline conflict recovery, cache contents, keyboard navigation and Hindi layouts on real devices.

## Dependencies and evidence

Reviewed local manifests and lockfile for the authentication, Next, Nest, MongoDB, Redis, upload and parser stack. No dependency upgrades. The npm advisory request failed DNS resolution. Automatic approval review rejected the network retry because dependency metadata would be sent to the public npm registry without explicit authorization. Vulnerability status remains unknown. Run an authorized advisory review before release.

Web type-checking now regenerates Next route declarations to avoid stale deleted routes. No automated tests generated or run. No server startup, load measurements, external service verification or deployment. Module 19 requires separate approval.

Final pnpm lint exited successfully without diagnostics. pnpm typecheck passed both tasks. pnpm build passed both tasks, with one cached on the final rerun. An earlier build completed both uncached. These checks establish compilation only.

## File inventory

Created docs/MODULE_18_REPORT.md and updated PROJECT_STATUS.md. Modified source and configuration files follow.

- `apps/api/src/activity/notifications.ts`
- `apps/api/src/activity/reminders.ts`
- `apps/api/src/activity/schema.ts`
- `apps/api/src/audit-logs/schema.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/auth/store.ts`
- `apps/api/src/common/guards/auth.ts`
- `apps/api/src/config/security.ts`
- `apps/api/src/database/database.ts`
- `apps/api/src/imports/extract.ts`
- `apps/api/src/imports/schema.ts`
- `apps/api/src/management/scope.ts`
- `apps/api/src/media/cloud.ts`
- `apps/api/src/media/files.ts`
- `apps/api/src/platform/directory.ts`
- `apps/api/src/redis/redis.ts`
- `apps/api/src/websites/directory.ts`
- `apps/api/src/websites/service.ts`
- `apps/web/app/[identifier]/_reports/analytics.tsx`
- `apps/web/app/[identifier]/admin/appearance/page.tsx`
- `apps/web/app/[identifier]/admin/controls.tsx`
- `apps/web/app/[identifier]/admin/inventory/editor.tsx`
- `apps/web/app/[identifier]/admin/inventory/page.tsx`
- `apps/web/app/[identifier]/admin/inventory/pending.tsx`
- `apps/web/app/globals.css`
- `apps/web/app/layout.tsx`
- `apps/web/app/onboarding/wizard.tsx`
- `apps/web/i18n/copy.ts`
- `apps/web/next.config.ts`
- `apps/web/package.json`
- `apps/web/proxy.ts`
- `apps/web/public/sw.js`
- `apps/web/pwa/drafts.ts`
- `apps/web/pwa/status.tsx`
