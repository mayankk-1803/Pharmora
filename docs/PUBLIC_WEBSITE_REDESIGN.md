# Public website redesign

## Navigation and content

Home, Medicines, About and Contact share route keys across desktop, mobile, footer, preview and sitemap. The old licence, licences, pharmacist and pharmacists segments redirect to About with a group and detail fragment. About is canonical. Owner management routes remain separate.

The About response includes paged licence records in `records` and paged pharmacist records in `professionals`. The group and page query select the active collection. The two Licences & Pharmacy Professionals cards use public totals, approved media or labelled illustrations. Each opens a scrollable list with approved fields, copy actions and image enlargement. Services, facilities and business details stay on About.

## Interaction

The shared expanding card measures the source and native dialog and animates translation, scale and radius over 420 ms. The backdrop dims and content enters separately. Close reverses the transition. The dialog handles focus containment and the selection group coordinates Escape, history, focus restoration and deep links. Reduced motion skips movement.

The public catalogue uses rows even with a legacy grid preference. Studio no longer offers the toggle. Search, filters, sort and pagination continue to use the public inventory projection. A separate track moves inside the row. Horizontal drags beyond 54 px reveal a detail button. Only one index can be open and an outside press dismisses it. Vertical panning remains available. A visible keyboard button opens the same growing detail with composition, packaging, availability and a call or contact link. No inventory cost, supplier or quantity fields were added.

## Why uploaded images can be missing

A successful owner preview reads an authenticated attachment. The public query reads only generated derivatives. Neither a private thumbnail nor approval of the text record proves an image has been approved. The old owner view did not show whether the active website version contained that approval. About also lacked the complete public collections, and the homepage profile block required a primary pharmacist. A supporting document never counts as a portrait.

The owner-only GET `/api/v1/pharmacies/:adminCode/website/credential-status/:asset` checks scope, attachment, record version and eligibility, derivative and live revision. New image approvals need a matching published approval ID. Legacy approved derivatives without an ID keep their prior handling. Withdrawal clears public media, so an older revision alone cannot recover it. Replacement requires fresh approval. Public queries select certificate or photo slots only. The renderer can fall back between approved WebP sizes, uses inline image data without the Next optimizer and requests fresh site data. There was no evidence of a Cloudinary delivery or image-host configuration failure. The follow-up investigation below identifies the exact failed gate using development records.

## Owner steps

1. In Drug Licences or Pharmacists open the existing attachment. Use the certificate or profile photograph slot. Keep supporting documents private. Upload only if missing or replacing. Apply a square crop before saving a new portrait.
2. Check the record is active and valid. In Website Preview → Display preferences approve the current licence or pharmacist details and save. Share holder details only if intended.
3. Return to the record and refresh status. For Uploaded — Private or Hidden from website, open the private image review. Mask sensitive certificate areas and inspect the enlarged result. Confirm permission and choose Approve image for public display or Approve photo for public display. Withdraw an existing approval before changing the approved image.
4. For Approved — Awaiting publication, inspect Website Preview → About, then review and publish the website update through Publishing when authorized. Check Published — Publicly visible and reload About in a signed-out window. No image uploaded means the relevant attachment is missing.
5. To stop sharing use Withdraw public image or Withdraw public photo. Verify a fresh public request omits the derivative. Previously downloaded copies and already open pages cannot be recalled.

## Manual verification checklist

- [ ] At 320, 390, 768, 1024, 1366 and 1920 px check both languages, light and dark, plum and custom Studio themes, long labels, keyboard focus, reduced motion and mobile drawers.
- [ ] Check owner and super-admin tabs, selected underline, sidebar borders and spacing, collapsed navigation, button ticks and hold actions.
- [ ] Check four links throughout, old URLs including pagination, Back, Escape, focus return, card growth and reverse, copy, zoom and multiple pages. Check home flips, curtains, theme wipes and section reveals.
- [ ] In an authorized nonproduction tenant check private, approved, published, expired, replaced and withdrawn images in Preview and signed-out pages. Check cross-tenant denial, masked details and absence of supporting documents.
- [ ] Confirm existing approved medicines, search, filters, sorting, pagination, empty results, vertical touch scroll, short and long swipes, right swipe, outside dismissal, second row, keyboard details, disclaimer and contact. Do not re-import.

## Initial local evidence

Both typechecks, scoped TypeScript ESLint and both production builds passed. In the local production frontend with fictional API data, About and Medicines had no measured document overflow at the six widths. Licence details opened. At 320 px the direct medicine action opened details, Escape restored focus and a pointer drag revealed a working second action. The subsequent no-phone contact fallback was build checked only. Live image processing, owner screens, real touch devices and full checklist remain unverified. No automated suites ran.

## Manual rollout

Review the working tree first. Earlier uncommitted media, publishing, animation and inventory work includes prerequisites outside this inventory. Include those reviewed changes in the release before deploying this update. Follow the existing AWS runbooks. Update the Lightsail API first from the reviewed revision on the intended host, using its existing Compose project and environment. For the production configuration the commands are

```sh
docker compose --env-file .env.production -f docker-compose.lightsail.yml config --quiet
docker compose --env-file .env.production -f docker-compose.lightsail.yml up -d --build --no-deps api
docker compose --env-file .env.production -f docker-compose.lightsail.yml ps
```

Verify readiness, then rebuild Amplify Hosting from the same revision with its existing API origin. Check preview and signed-out routes before promoting. No dependency, environment, database migration, Redis reset, media backfill or automatic publication is required.

## Initial file inventory and optional Git commands

The report itself is new. All other entries were edited locally, including previously untracked work. Run from the repository root in PowerShell after reviewing prerequisites. Select only intended hunks and inspect the entire staged diff before committing.

```powershell
$files = @(
  'apps/api/src/themes/design.ts'
  'apps/api/src/websites/display.ts'
  'apps/api/src/websites/module.ts'
  'apps/api/src/websites/service.ts'
  'packages/types/website.d.ts'
  'apps/web/app/[identifier]/_site/components.tsx'
  'apps/web/app/[identifier]/_site/directory.tsx'
  'apps/web/app/[identifier]/_site/directory-visual.tsx'
  'apps/web/app/[identifier]/_site/expand.tsx'
  'apps/web/app/[identifier]/_site/gallery.tsx'
  'apps/web/app/[identifier]/_site/public.tsx'
  'apps/web/app/[identifier]/_site/renderer.tsx'
  'apps/web/app/[identifier]/_site/routes.ts'
  'apps/web/app/[identifier]/_site/directory.module.css'
  'apps/web/app/[identifier]/admin/appearance/page.tsx'
  'apps/web/app/[identifier]/admin/appearance/customize.tsx'
  'apps/web/app/[identifier]/admin/publishing/page.tsx'
  'apps/web/app/[identifier]/admin/publishing/review.tsx'
  'apps/web/app/[identifier]/admin/website-preview/page.tsx'
  'apps/web/app/[identifier]/admin/website-preview/display.tsx'
  'apps/web/app/[identifier]/admin/qr/page.tsx'
  'apps/web/app/[identifier]/admin/controls.tsx'
  'apps/web/app/[identifier]/admin/image-review.tsx'
  'apps/web/app/[identifier]/admin/uploads.tsx'
  'apps/web/app/[identifier]/admin/welcome.tsx'
  'apps/web/app/[identifier]/admin/workspace.css'
  'apps/web/app/[identifier]/super-admin/records.tsx'
  'apps/web/app/interactions.tsx'
  'apps/web/app/effects.css'
  'apps/web/i18n/en.json'
  'apps/web/i18n/hi.json'
  'docs/UI_ANIMATION_SYSTEM.md'
  'docs/PUBLIC_DISPLAY_VISIBILITY.md'
  'docs/LICENCE_AND_PHARMACIST_IMAGES.md'
  'PROJECT_STATUS.md'
  'docs/PUBLIC_WEBSITE_REDESIGN.md'
)
git status --short
git --literal-pathspecs add -N -- $files
git --literal-pathspecs add -p -- $files
git diff --cached --check
git diff --cached
git commit -m "Clarify credential visibility and redesign pharmacy navigation and medicine rows"
git push origin main
```

## Credential and medicine follow-up

### Diagnosis and release requirement

Read-only inspection of the scoped development pharmacy established that the live version predates both PNG attachments. See [the exact dates and snapshot evidence](LICENCE_AND_PHARMACIST_IMAGES.md#development-diagnosis-before-changes). Both approvals exist. No new consent, upload or approval is needed for these unchanged derivatives. A single owner publication is necessary. Rewriting the old version or treating a missing list as unrestricted would disclose media uploaded after publication.

The owner draft uses current approved attachments. The live renderer intersects the active version with eligible attached derivatives. The two queries previously returned different results before HTTP serialization. Both images use inline WebP. Next accepts data images under CSP and skips optimization for these derivatives. API and dynamic page responses use no-store, and the service worker does not persist them as offline assets. The new same-origin refresh signal contains no image data. It updates matching public tabs after media and publication changes, with a fresh router request on back-forward cache restoration. Other clients must reload to see a change.

Publication now collects IDs only from the tenant's eligible records and correct slots. Existing IDs survive an identical approved derivative. New versions retain the approval list, while rollback uses its source list. The owner sees the pending count and individual image state. The current site remains unchanged until owner publication.

### Content and interaction

The new About sequence is introduction, public totals, credential cards, pharmacy contacts and affiliation, configured stories and gallery, services and facilities, hours and location, contact action, footer. The introduction includes approved business details, contact and medicines links and a scaled image or illustration. Approximate years use the approved establishment year. Totals exclude archived and hidden data. The four-link navigation remains intact.

Medicine details use an overview, information, labelled packaging and availability with a contact action. Quantity conversion follows inventory semantics. A stored positive tablet or capsule strip size makes boxSize a count of strips. Otherwise boxSize counts base units. No strip is assumed from a form name. The sheet uses a separate scrollable body, persistent controls and directional arrows.

### Verification and outstanding checks

Both TypeScript checks, scoped ESLint and production builds passed. The final sample hero measured 335 px at 1024 and 349 px at 1366 and 1920. The detail grid showed two columns at 390 and no dialog overflow at 320. No automated tests were created or run.

- Development public service returned 10 medicines, 1 licence and 1 pharmacist. The owner preview service supplied both derivatives. The current live service supplied neither. The candidate approval filter returned a 1200 × 900 certificate and 600 × 585 portrait. Both full and small images decoded. The same query with an empty list excluded both. This was a read-only service check without a database mutation.
- Local production frontend with fictional records and sample WebPs rendered both covers and expanded images. Inspected About and Medicines at 320, 390, 768, 1024, 1366 and 1920 px. Confirmed desktop hero sizing, tablet and bottle packaging, Previous and Next, pointer reveal, dark presentation and Hindi packaging. This was not an authenticated browser check.
- In development, open Website Preview and verify both images in About. Under Publishing review the saved draft, open the final preview, select About, confirm the review and choose Publish updates. Check pending count clears. Reload signed out and inspect both cards, certificate zoom and homepage. Check that the public About response includes WebP data in records.items and professionals.items without keys, originals or supporting documents.
- Still pending are authenticated browser verification, actual public rendering after publication, withdrawal and replacement on a disposable authorized record, physical touch gestures, cross-tenant HTTP checks and full theme coverage. No production environment was accessed.

### Follow-up file inventory and manual release

All entries below were edited in place. No new source files, libraries, environment variables or migrations are needed. Earlier uncommitted dependencies must accompany the release. Review those separately. Do not commit unrelated staged changes.

```powershell
$files = @(
  'apps/api/src/publishing/service.ts'
  'apps/api/src/websites/directory.ts'
  'apps/api/src/websites/display.ts'
  'apps/api/src/websites/service.ts'
  'packages/types/website.d.ts'
  'apps/web/app/[identifier]/_site/components.tsx'
  'apps/web/app/[identifier]/_site/directory.tsx'
  'apps/web/app/[identifier]/_site/expand.tsx'
  'apps/web/app/[identifier]/_site/impression.tsx'
  'apps/web/app/[identifier]/_site/public.tsx'
  'apps/web/app/[identifier]/_site/renderer.tsx'
  'apps/web/app/[identifier]/_site/directory.module.css'
  'apps/web/app/[identifier]/_site/website.module.css'
  'apps/web/app/[identifier]/admin/controls.tsx'
  'apps/web/app/[identifier]/admin/image-review.tsx'
  'apps/web/app/[identifier]/admin/uploads.tsx'
  'apps/web/app/[identifier]/admin/publishing/page.tsx'
  'apps/web/app/[identifier]/admin/publishing/review.tsx'
  'apps/web/app/[identifier]/admin/website-preview/display.tsx'
  'apps/web/app/effects.css'
  'docs/LICENCE_AND_PHARMACIST_IMAGES.md'
  'docs/PUBLIC_DISPLAY_VISIBILITY.md'
  'docs/UI_ANIMATION_SYSTEM.md'
  'docs/PUBLIC_WEBSITE_REDESIGN.md'
  'PROJECT_STATUS.md'
)
git status --short
git --literal-pathspecs add -N -- $files
git --literal-pathspecs add -p -- $files
git diff --cached --check
git diff --cached
git commit -m "Track credential publication and redesign pharmacy About and medicine details"
git push origin main
```

Follow the manual rollout instructions above for Lightsail API and then Amplify Hosting. Publishing a pharmacy version is a separate owner action. Do not re-import inventory or modify Atlas directly.
