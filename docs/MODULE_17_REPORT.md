# Module 17 — Notifications, Analytics & Audit Logs

**Implemented in source · Verification deferred**

## Owner experience

The workspace bell displays the unread count and four recent entries. The full center supports paging, severity and unread filters, read and unread actions, mark-all-read and preferences for six topics. A visible workspace refreshes the inbox every minute and on visibility changes. Topic preferences belong to the current owner's tenant membership. Following an alert opens the related protected section. English and Hindi controls follow the existing theme and mobile navigation.

| Owner route | Purpose |
| --- | --- |
| `/[identifier]/admin/notifications` | In-app alerts and preferences |
| `/[identifier]/admin/analytics` | Public traffic, publication activity and current inventory |
| `/[identifier]/admin/activity` | Searchable pharmacy audit history |

## Alert production

The existing database-specific Redis prefix isolates the BullMQ owner-reminders queue. The API registers one hourly-india scheduler at five minutes past each hour in Asia/Kolkata outside test mode. A dispatcher enumerates active pharmacies and creates a check job per pharmacy and hour using deterministic job IDs. Check jobs use two worker slots, four attempts, exponential backoff starting at 15 seconds and bounded job history. No additional scheduler process or external messaging service is required.

- Active pharmacy, tenant, verified account and owner membership checks precede delivery. Due and past-due licence and pharmacist reminders use India business dates. Archived records, cancelled or surrendered licences and inactive pharmacists are excluded.
- Inventory reminders reuse the existing stock summary, low-stock thresholds and batch warning windows. Overdue updates use the last stock update or item creation date. Counts summarize stock conditions and readiness issues. The live compliance engine provides the checklist summary.
- An unchanged open reminder retains its read state. Increased counts or escalation to critical reopen it for attention. Resolved or muted reminders close, allowing a later recurrence to create a separate entry. Open reminders renew their retention while the condition continues.
- Import completion, partial completion, failure and staging expiry, website publication, updates, rollback, unpublication, suspension and restoration use audit-linked notifications in the corresponding transactions. The event ID prevents duplicate delivery for an audit entry.
- Delivery is in-app only. EmailJS templates, mail credentials and the PWA worker are unchanged.

## Reporting and attribution

Reports accept inclusive India dates covering at most 366 days. The client groups daily observations into days, Monday-based weeks or calendar months. Metric cards select the chart. Empty periods and sections have explicit empty states. Inventory is a snapshot at report time. Publication counts come from website versions, including updates and rollbacks. Owner unpublication counts come from the audit log.

Public traffic is counted when a visible public page redeems a five-minute random Redis ticket. A successful published render grants only its authorized scope, current website version, canonical slug, section, QR flag and a Boolean indicating a first-page medicine search. The browser submits only the ticket with credentials omitted and an origin-only referrer. Redis atomically consumes the ticket. The API checks publication, version ownership, active tenant and pharmacy status again. Existing request guards and a 300-redemption per pharmacy per minute limit constrain abuse. Preview, sitemap and metadata rendering alone do not increment counters. No raw IP addresses, search terms, visitor IDs, patient details or fingerprints are stored by analytics.

New QR symbols encode `?source=qr`. Canonical links and printed address text remain clean. The existing slug redirect carries the marker to the new homepage. QR visits are a subset of visible website page views. They cannot establish physical scans, unique people or the source of previously distributed untagged codes. Shared tagged URLs also count. JavaScript blocking, ticket expiry, connectivity failures and rate limiting can reduce counts. A reload can create a new impression. Traffic has no historical backfill.

The existing `/[identifier]/super-admin` overview includes aggregate visits, QR attribution, medicine searches, pharmacy registrations, publication versions, import and notification statistics and active tenant trends. Tenant totals are reconstructed backwards from current active counts and recorded creation, activation and suspension events. Accuracy depends on complete lifecycle history. Weekly and monthly tenant counts use the final day in each period. Import failures and unread notifications reflect current status grouped by creation date.

## Audit and authorization

Owner history uses the authenticated tenant and pharmacy together. It exposes event codes, category, human-readable summary, resource type and timestamp. It omits audit payload fields, reasons and user details. Search, exact event, category and date filters are available with 15 records per page. The platform audit viewer retains existing user, tenant, pharmacy, event and date filters and adds categories and summaries. Original audit records remain append-only. Topic changes and expired staging failures add audit events.

All owner routes use the existing session, membership and PHARMACY_OWNER guards. Notification queries also constrain userId. Platform reports use the existing SUPER_ADMIN and configured route-code guards. The public POST is limited to ticket redemption and uses existing origin and request-header protections.

## API additions

All routes use the existing `/api/v1` prefix.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/pharmacies/:adminCode/notifications` | Inbox with page, severity and unread filters, unread total and topic preferences |
| PATCH | `/pharmacies/:adminCode/notifications/:id/read` | Set read state. Use all with read true for bulk marking |
| PATCH | `/pharmacies/:adminCode/notifications/preferences` | Save muted topics |
| GET | `/pharmacies/:adminCode/analytics` | Scoped report with from and to dates |
| GET | `/pharmacies/:adminCode/activity` | Scoped activity with page, q, category, event, from and to |
| POST | `/public/pharmacies/activity/view` | Redeem a single impression ticket |
| GET | `/admin/analytics` | Platform report with from and to dates |
| GET | `/admin/audit-logs` | Existing directory extended with category filtering and summaries |

## Storage and configuration

- `notifications` stores tenantId, pharmacyId, userId, topic type, severity, messageKey, safeMetadata containing count or due date, readAt, resolvedAt, deduplicationKey, createdAt and expiresAt. Unique recipient and deduplication key, chronological inbox, read/severity and TTL indexes support delivery.
- `analytics_events` stores daily counts with a unique compound index over tenantId, pharmacyId, date, eventType, section and source. A date/event index supports platform aggregation. expiresAt has a TTL index.
- Existing memberships gain optional mutedNotifications. The existing audit_logs collection is reused. No record migration or historical rewriting is required. Store initialization registers the new indexes.
- RECORD_REMINDER_DAYS defaults to 30. INVENTORY_STALE_DAYS defaults to 7. ANALYTICS_RETENTION_DAYS defaults to 365 and NOTIFICATION_RETENTION_DAYS to 90. The three new settings accept whole days from 1 through 1095. MongoDB TTL cleanup is asynchronous. Historical reports reflect retained data. Changing retention affects newly assigned expiry dates.

## Files created

- `apps/api/src/activity/events.ts`
- `apps/api/src/activity/history.ts`
- `apps/api/src/activity/module.ts`
- `apps/api/src/activity/notifications.ts`
- `apps/api/src/activity/reminders.ts`
- `apps/api/src/activity/reports.ts`
- `apps/api/src/activity/schema.ts`
- `apps/api/src/activity/traffic.ts`
- `apps/web/app/[identifier]/_reports/analytics.tsx`
- `apps/web/app/[identifier]/_reports/category.tsx`
- `apps/web/app/[identifier]/_site/impression.tsx`
- `apps/web/app/[identifier]/admin/activity/page.tsx`
- `apps/web/app/[identifier]/admin/analytics/page.tsx`
- `apps/web/app/[identifier]/admin/notifications/inbox.tsx`
- `apps/web/app/[identifier]/admin/notifications/page.tsx`
- `docs/MODULE_17_REPORT.md`

## Files modified

- `apps/api/.env.example`
- `apps/api/src/auth/store.ts`
- `apps/api/src/config/validate.ts`
- `apps/api/src/memberships/schema.ts`
- `apps/api/src/redis/redis.ts`
- `apps/api/src/qr/module.ts`
- `apps/api/src/websites/service.ts`
- `apps/api/src/websites/module.ts`
- `apps/api/src/management/scope.ts`
- `apps/api/src/platform/actions.ts`
- `apps/api/src/imports/service.ts`
- `apps/api/src/main.ts`
- `apps/api/src/platform/module.ts`
- `apps/api/src/platform/input.ts`
- `apps/api/src/platform/directory.ts`
- `packages/types/website.d.ts`
- `apps/web/app/[identifier]/_site/public.tsx`
- `apps/web/app/[identifier]/admin/sections.ts`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/[identifier]/super-admin/console.tsx`
- `apps/web/app/[identifier]/super-admin/model.ts`
- `apps/web/app/[identifier]/super-admin/records.tsx`
- `apps/web/i18n/en.json`
- `apps/web/i18n/hi.json`
- `PROJECT_STATUS.md`

## Deferred verification

No automated tests were generated or executed. Compilation, startup, MongoDB index creation, Redis scheduling and retries, deduplication, owner isolation, QR redirects, aggregate accuracy, TTL cleanup and responsive bilingual behavior remain unverified. No public deployment or Module 18 work was performed.

