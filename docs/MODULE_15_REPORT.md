# Module 15 — Progressive Web App

**Implemented in source · Verification deferred**

## Installation and launch

The Next.js root layout links the standalone manifest, standard PNG icons, a maskable icon and an Apple touch icon. The application ID and scope are root-relative. Launching `/?launch=app` uses the landing session check and existing destination logic for signed-in users. Signed-out launches go to login. No account or tenant identifier appears in installation metadata. All new static filenames contain dots and cannot match the pharmacy slug grammar.

The shared status control offers installation when a browser supplies beforeinstallprompt, including eligible Android and desktop browsers. Safari on iOS receives manual Share and Add to Home Screen instructions when the standalone indicator is available. Display mode, the iOS flag and appinstalled control the installed state. Browsers decide install eligibility. Production requires HTTPS. Development uses browser-recognized secure contexts such as localhost.

The dashboard keeps its responsive navigation with a sticky standalone header, safe-area padding and larger touch targets. Inventory dialogs accommodate short screens and mobile keyboards. The Smart Import camera input requests a rear-facing image on small screens. The existing upload action, file restrictions, OCR and review flow still apply. Some browsers open a file chooser. Camera files are never queued offline. Status, actions and stock draft copy support English and Hindi and follow the existing theme.

## Connectivity, caching and updates

- The client watches network and visibility events and checks the uncached API liveness endpoint. A persistent warning marks displayed stock as unconfirmed when disconnected and asks for refresh after reconnection. Liveness indicates API reachability, not inventory freshness.
- The root service worker precaches only the generic bilingual offline page, four icons and manifest using credential-free requests. It serves only the exact allowlisted static paths from Cache Storage. Same-origin page navigations use the network with a generic offline fallback on network failure. API traffic, mutations and ordinary Next.js data requests pass through.
- No page snapshots, recovery links, session material, owner data, private media or medicine availability enter the worker cache. A cold offline launch can show only the generic shell after successful installation. Existing protected pages still require authentication.
- Increment the shell version in `sw.js` when changing cached files. A waiting worker can be activated with user confirmation and reload. Activation deletes obsolete Pharmora shell versions only. The worker script revalidates and performs no background writes, sync or push.

## Stock drafts and security

1. While online, an owner enables local drafts in Inventory on a trusted device. This preference applies to that account on that browser. The feature requires IndexedDB, Web Crypto and usable browser storage.
2. The new owner-only `GET /api/v1/pharmacies/:adminCode/inventory/draft-key` uses the existing authenticated tenant guard, current owner scope, profile check and no-store response. Domain-separated HKDF derives an AES key from the existing server secret and user, tenant and pharmacy IDs. The browser imports it as non-exportable and keeps it in memory. Rotation of that secret makes previous drafts unreadable.
3. An already loaded movement form can save a proposed change locally, including item and optional batch versions, reason, quantity and a stable idempotency key. AES-GCM encrypts the draft with a fresh IV in IndexedDB. Only an opaque account marker is placed in localStorage. No local change adjusts stock balances. Pending counts and local-only labels distinguish drafts from server entries.
4. Reconnecting can refresh the pending count. Review requires a fresh authenticated key request. Each apply action requires confirmation, renewed authorization and a check that the draft remains pending. The normal same-origin API client sends the original request protections and profile header.
5. The existing movement POST accepts optional expectedVersion and expectedBatchVersion. Inside the existing transaction an identical replay returns the first result before version checks. Stale versions reject the change. Existing movement validation, batch restrictions, balance updates, uniqueness constraints and audit logic remain in force. No new MongoDB collection or migration is required.
6. A failed submission leaves the draft for retry with the same key. A conflict requires reviewing current inventory and creating a new draft. Successful submission removes the local draft. Owners can discard drafts or disable storage. Explicit logout, current-session revocation, password changes and detected account switches clear local drafts. Other inventory tabs observe account marker removal. Session expiry alone allows recovery after the same owner signs in again.

## Limits and deferred verification

Offline work covers stock movements for previously opened records. There is no offline catalogue, private dashboard cache, offline sign-in, background reconciliation or offline import. Multiple proposals against one version can conflict. Browser eviction, storage restrictions, clearing site data, key rotation and device loss can prevent recovery. A browser cannot receive remote revocation while disconnected. Server authorization is required again for recovery and application.

No tests were generated or executed. Type checking, builds, installability, actual browser and device behavior, camera capture, offline transitions, cache inspection, owner isolation, logout cleanup, conflicts, replay and update handling remain deferred. No public deployment, notifications, reminders or Module 16 work was performed.

## Created files

- `apps/web/pwa/status.tsx`
- `apps/web/pwa/drafts.ts`
- `apps/web/app/[identifier]/admin/inventory/pending.tsx`
- `apps/web/public/sw.js`
- `apps/web/public/offline.html`
- `apps/web/public/manifest.webmanifest`
- `apps/web/public/apple-touch-icon.png`
- `apps/web/public/pharmora-192.png`
- `apps/web/public/pharmora-512.png`
- `apps/web/public/pharmora-maskable.png`
- `docs/MODULE_15_REPORT.md`

## Modified files

- `apps/web/next.config.ts`
- `apps/web/app/layout.tsx`
- `apps/web/app/globals.css`
- `apps/web/app/landing/interactions.tsx`
- `apps/web/app/(auth)/client.ts`
- `apps/web/app/(auth)/protected.tsx`
- `apps/web/i18n/language.tsx`
- `apps/web/i18n/en.json`
- `apps/web/i18n/hi.json`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/[identifier]/admin/inventory/page.tsx`
- `apps/web/app/[identifier]/admin/inventory/editor.tsx`
- `apps/web/app/[identifier]/admin/imports/page.tsx`
- `apps/api/src/inventory/service.ts`
- `apps/api/src/inventory/module.ts`
- `apps/api/src/inventory/rules.ts`
- `PROJECT_STATUS.md`

