# Public display preferences

## Owner workflow

Open Website Preview → Display preferences → Medicines, or Manage public visibility on a completed import with applied rows. The link opens the full active inventory. Filter to Hidden, search and check the exact selection count. Select all matches includes every matching page, not only the current import. Use individual selection if unrelated records match. Approve & show on website is the single approval step. Hide record or Hide selected withdraws visibility. No separate pending-approval field exists for medicines.

An already published site reads current active inventory on its next request. A draft stays private. Website layout and newly approved credential images still use the existing publishing review. Check Website Preview and go through Publishing to make a draft live or publish a changed image. Withdrawing a record or image removes access from new responses without waiting for publication. Previously downloaded content cannot be recalled.

## API and data

- GET /api/v1/pharmacies/:adminCode/website/medicines accepts page, limit (up to 50), q and optional filter visible or hidden. Totals are pharmacy-wide. Rows expose identifiers and versions for editing plus name, generic, manufacturer, form, status and visibility.
- PATCH on that path accepts visible and rows of id and version. The authenticated owner scope supplies tenant and pharmacy IDs. Each group of up to 50 is transactional. Stale versions, wrong scopes, duplicate transitions and inactive targets abort the group. Earlier groups can remain committed. Refresh after a conflict. Each change emits VISIBILITY_UPDATED.
- Inventory settings share visible. Only an owner may change it. Archiving clears it and restoring starts private. Imports retain their prior persistence and visibility defaults. Admin pages use fresh requests and BroadcastChannel refresh where supported.
- GET /api/v1/public/pharmacies/:slug/medicines resolves the active pharmacy, tenant and published version. The catalogue matches visible, nonarchived scoped inventory with active catalogue records. Search includes name, generic, composition and manufacturer. Category, form and name/recent/reverse sorting remain available. Availability comes from the stock calculation. Public projections exclude purchase prices, supplier, stock quantities, ledger and private files. Public responses use no-store and the web routes render dynamically. Refresh already-open public pages.

## Manual verification

Use an isolated development pharmacy. Compare owner counts and preview, test individual and multiple pages, stale versions, unauthorized access and cross-pharmacy IDs. Verify rejected operations have no effect. Check approved and hidden results on an already published non-production fixture, including name, manufacturer, category, form, sort and expiry-aware availability. Inspect the response for private fields. Verify draft and suspended sites stay inaccessible. Recheck inventory and details in a second tab.

## Release

No new dependencies, environment variables, indexes or data migration. Use the existing connected API, Atlas and private Redis settings. Deploy the API before the web client. See [manual release commands](SMART_IMPORT_FIX.md#manual-redeployment). Do not use frontend-only staging to verify authenticated features.

## File inventory and manual Git commands

The PowerShell list below enumerates files touched in this follow-up. Some already contained local changes. Use a reviewed integration branch with the previous Smart Import, media, UI and publishing changes available. The working tree also includes untracked prerequisites such as action-motion.tsx, portrait-crop.tsx and the existing website preview helper. Do not release a partial checkout missing those dependencies. Review each staged hunk and any existing index entries. A push may trigger Amplify.

~~~powershell
Set-Location D:\Pharmora
git status --short
$files = @(
  'apps/api/src/websites/directory.ts'
  'apps/api/src/websites/display.ts'
  'apps/api/src/websites/module.ts'
  'apps/api/src/inventory/queries.ts'
  'apps/api/src/inventory/rules.ts'
  'apps/api/src/inventory/service.ts'
  'apps/api/src/imports/module.ts'
  'apps/api/src/imports/template.ts'
  'apps/web/app/confirmation.tsx'
  'apps/web/app/layout.tsx'
  'apps/web/app/effects.css'
  'apps/web/app/feedback.tsx'
  'apps/web/app/icon.svg'
  'apps/web/app/landing/interactions.tsx'
  'apps/web/app/[identifier]/_site/directory.tsx'
  'apps/web/app/[identifier]/admin/controls.tsx'
  'apps/web/app/[identifier]/admin/records.tsx'
  'apps/web/app/[identifier]/admin/image-review.tsx'
  'apps/web/app/[identifier]/admin/uploads.tsx'
  'apps/web/app/[identifier]/admin/imports/guidance.tsx'
  'apps/web/app/[identifier]/admin/imports/page.tsx'
  'apps/web/app/[identifier]/admin/imports/review.tsx'
  'apps/web/app/[identifier]/admin/inventory/page.tsx'
  'apps/web/app/[identifier]/admin/inventory/editor.tsx'
  'apps/web/app/[identifier]/admin/inventory/details.tsx'
  'apps/web/app/[identifier]/admin/inventory/pending.tsx'
  'apps/web/app/[identifier]/admin/website-preview/display.tsx'
  'apps/web/app/[identifier]/admin/website-preview/medicines.tsx'
  'apps/web/app/[identifier]/admin/website-preview/page.tsx'
  'apps/web/app/[identifier]/admin/appearance/page.tsx'
  'apps/web/app/[identifier]/admin/compliance/page.tsx'
  'apps/web/app/[identifier]/admin/profile/page.tsx'
  'apps/web/app/[identifier]/admin/publishing/page.tsx'
  'apps/web/app/[identifier]/admin/qr/page.tsx'
  'apps/web/app/[identifier]/admin/settings/page.tsx'
  'apps/web/app/[identifier]/admin/staff/page.tsx'
  'apps/web/app/[identifier]/admin/workspace.css'
  'apps/web/pwa/status.tsx'
  'apps/web/i18n/en.json'
  'apps/web/i18n/hi.json'
  'apps/web/public/manifest.webmanifest'
  'apps/web/public/sw.js'
  'apps/web/public/favicon.ico'
  'docs/SMART_IMPORT_FIX.md'
  'docs/UI_ANIMATION_SYSTEM.md'
  'docs/PUBLIC_DISPLAY_VISIBILITY.md'
  'docs/LICENCE_AND_PHARMACIST_IMAGES.md'
  'PROJECT_STATUS.md'
)
git --literal-pathspecs add -N -- $files
git --literal-pathspecs add -p -- $files
git add -- apps/web/public/favicon.ico
git diff --cached --check
git diff --cached --stat
git diff --cached
git commit -m "Manage medicine visibility, credential image consent and dashboard confirmations"
git push origin HEAD
~~~

Run the production builds from the resulting clean revision before deployment. The checks here ran on the shared workspace.

## Public website redesign

Public navigation now uses Home, Medicines, About and Contact. About provides paginated approved licences and pharmacists. Old credential paths redirect to About. Medicine rows preserve the existing visibility filters. See [the redesign report](PUBLIC_WEBSITE_REDESIGN.md).

## Credential and medicine follow-up

About now returns medicineCount from the shared public inventory and catalogue filter. Display choices include photoState. Publishing status includes pendingCredentialImages. A published website can still have pending image approvals. Review the saved draft and choose Publish updates once to include them. See [development evidence](LICENCE_AND_PHARMACIST_IMAGES.md#development-diagnosis-before-changes).
