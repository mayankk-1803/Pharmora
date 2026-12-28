# Modules 05–06 — Pharmacy Owner Dashboard

## Routing and access

Sign in at /login. A pending account resumes onboarding. Completion sends the owner to /[identifier]/admin. An owner with one authorized pharmacy goes there directly on later logins. Owners with multiple pharmacies choose an active workspace in /account/security. Zero choices also lead to account security. Platform administrators retain /super-admin. Existing admin codes are immutable, random six-digit strings in 100000–999999. All new paths sit under the existing admin route, so no top-level slug reservations changed.

The overview and shared layout use the existing private client, session refresh lock, profile binding and same-origin requests. The client reads the current profile and then one dashboard aggregate. Changing sections reuses the loaded layout. Changing pharmacies remounts it. Only the empty shell and module descriptions can render before authorization. Private responses use no-store. Browser history restoration reloads the page and visibility changes recheck access.

[Profile](PHARMACY_PROFILE.md), [licences](DRUG_LICENCES.md) and [pharmacists](PHARMACISTS.md) now have static management routes under the same layout. [Medicine Inventory](INVENTORY.md) is available from navigation and quick actions. [Compliance Readiness](COMPLIANCE.md) is available from navigation and quick actions. The remaining seven suffixes (imports, appearance, publishing, qr, analytics, staff and settings) retain the generic planned page.

## Read contract

GET /api/v1/pharmacies/{adminCode}/dashboard uses pa authentication. See the development [OpenAPI document](http://localhost:3401/api/docs-json) and [shared response](../packages/types/dashboard.d.ts). Invalid sessions receive 401. Malformed, unknown and unauthorized codes share an opaque 403 for authenticated API clients. Malformed admin page identifiers receive 404.

The existing guard checks a verified active account, live refresh session, active pharmacy, membership, tenant and PHARMACY_OWNER role. The controller passes only the guard-resolved tenant and authenticated user to the service. The service checks completed onboarding and active pharmacy again, then reads the website and theme by tenant and pharmacy, checks the theme reference, and returns up to five tenant events in newest-first order. Only allowlisted descriptions and timestamps leave the API. Module 06 events include pharmacy attribution. The query matches the authorized pharmacy plus a small allowlist of historical tenant events explicitly labelled Workspace. Audit payloads, private details and file delivery links stay internal.

The pharmacy name identifies the draft because websites have no independent name. A missing website returns null. A missing or mismatched theme returns null for the preset. The reserved https://pharmora.in/{slug} address can be copied. Preview website opens the protected [website preview](PUBLIC_WEBSITES.md) at `/[identifier]/admin/website-preview`. The owner can switch viewport, refresh, navigate all six pages and manage display approvals without publishing. The internal readiness panel shows the current score, assessment coverage, classification, critical findings, recommendations, upcoming licence and registration dates and most recent saved assessment. If readiness is unavailable, the rest of the dashboard remains accessible. This assessment does not establish legal or regulatory compliance. The inventory summary includes active items, separate in-stock, low-stock and out-of-stock counts, expiring and expired batches with stock, and the latest inventory edit. Stock activity descriptions exclude quantities, prices and reasons.

Setup counts registration, email verification, completed onboarding, all 11 required profile fields as one step, at least one non-archived licence and at least one non-archived ACTIVE pharmacist. An onboarded owner with a complete profile and no records starts at 4/6 (67%). Optional files and primary designation do not change the denominator. Inventory, customization and publication are excluded. Setup makes no regulatory assessment. The summary includes the private logo ID, field completion, recorded licence dates and active and primary pharmacist information.

## Verification and manual review

1. With local mail and the designated test fixture, register, verify, sign in and complete onboarding. Confirm the assigned code and business details match the overview.
2. Copy the reserved URL and check the public page remains unavailable. Inspect the activity list and setup breakdown.
3. Collapse the desktop sidebar. At mobile width open the drawer, dismiss with Escape and confirm focus returns. Open Pharmacy Profile, check its active state and return to the overview. Open Medicine Inventory and check a planned section such as Smart Imports as well.
4. Use account security to choose a different authorized workspace if available. Sign out and reload a private URL. Confirm the login redirect. A different owner's valid code must reveal no data.

Run pnpm lint, pnpm typecheck, pnpm test and pnpm build at the root. Run pnpm --filter @pharmora/api with test:auth, test:onboarding and test:services individually. Node counts one parent per live suite. The tracker counts only individual cases.

Chrome checks use the existing local Playwright Core installation under .turbo/browser and Chrome. From apps/api run node test/landing.browser.cjs against the normal servers. For the isolated owner run, start the built Next app on 127.0.0.1 port 3450, set DASHBOARD_BROWSER=1 for the test process and run node -r ts-node/register test/onboarding.browser.cjs from apps/api. The script forwards relative API traffic through Playwright to the test Nest server on 3451. This avoids touching the running development API. It uses local mail and pharmora_test, removes fixture records and simulates one 503 to test loading and retry. The normal Next rewrite is checked separately with health and anonymous dashboard requests.

[320](screenshots/module05/dashboard320.png) · [375](screenshots/module05/dashboard375.png) · [768](screenshots/module05/dashboard768.png) · [1024](screenshots/module05/dashboard1024.png) · [1440](screenshots/module05/dashboard1440.png) · [1920](screenshots/module05/dashboard1920.png)

## Module 06 handoff

See [management verification](PHARMACY_PROFILE.md) for test storage requirements, updated browser checks and screenshots.
