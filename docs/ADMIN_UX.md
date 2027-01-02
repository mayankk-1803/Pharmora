# Admin UX and animation refinement

## Error recovery

Use the shared English and Hindi messages in apps/web/app/errors.ts. Show field guidance next to the input, keep failed forms open and use one visible error per failure. Resource views offer a read retry or refresh for missing records. Permission failures direct users to an authorized person. Blocked actions use an amber dialog with a focused heading and a recovery action. See [Error handling](ERROR_HANDLING.md) for the recovery paths and verification checklist.


## Shared removal and recovery

Removal uses the existing native modal host with a custom panel, a record-specific heading, a 44 px trash target and a busy lock. Escape and Cancel dismiss before submission. A failed request keeps the record and shows an error. After confirmation, visible records slide and shrink over 450 ms. A bounded observer measures the resulting layout and animates displaced records. Restored records enter over 500 ms and receive a green highlight for 1.8 seconds when included in the current result. Same-query refreshes preserve list content. Detail views may remain on the archived record.

React Toastify owns independent ten-second progress bars and accessible Undo actions, with hover and keyboard focus pause. Each closure retains the original scope and expected revision. The workspace identity, request profile header and API guards protect the action. Accepted requests finish independently of toast dismissal. Restoration has its own three-second notice. Archive filters remain available after timeout. See [staff access](AUTHENTICATION.md), [stock](INVENTORY.md) and [media retention](MEDIA_STORAGE.md).

Existing POST archive and restore pairs serve medicines, inventory, licences and pharmacists. Staff uses DELETE and POST reactivate. The owner media controller adds PATCH restore. Studio writes the saved draft at its current revision and keeps unrelated unsaved changes local. Unsaved sections and staged images have editor-local Undo. The published design remains unchanged until publication. No new QR archive exists because the editor stores one settings document. Invitations, private file destruction, security actions, accounts, stock history, imports, publication withdrawal and audit history remain outside quick recovery.

The schema and deployment notes below predate this change. Deploy all API instances before the web application. Mixed API versions may still remove memberships permanently or ignore session cutoffs.

## Motion

Marketing keeps the hero, scroll effects, cards and circular theme reveal. Major marketing and authentication transitions use a solid curtain with about 380 ms of motion. Public pharmacy navigation uses the pharmacy colour and about 300 ms. The curtain reveals the committed destination, including its loading boundary. Anchors, filters, current routes and tabs skip the sweep.

Owner and Super Admin navigation keeps the header and sidebar in place. Only changing content enters. Panels and dialogs use about 170 ms, tab indicators and list movement about 180 ms and the mobile drawer about 220 ms. Reduced motion remains available. Pending requests use contextual feedback. Actions that replace their controls can show a status message instead of a tick.

## Owner workflows

- Overview contains Dashboard. Quick actions lead to medicine entry, stock, imports, profile, publishing and the website or preview. Setup can collapse.
- Pharmacy Management contains Medicines & Inventory, Smart Import, Drug Licences, Pharmacists and Pharmacy Profile.
- Website Management contains My Website, Website Studio and QR Code.
- Business Management contains analytics, staff, Pharmacy Readiness, notifications and activity. Preferences contains settings. Existing permission checks govern access.
- Medicine entry puts essentials first, with packaging defaults, a conversion preview and expandable details. Owners can continue to inventory, batch and opening stock. Each step saves independently. Closing retains earlier steps. If a refresh fails, reopen the saved record and check current stock before continuing.
- Licence and pharmacist records have owner visibility controls. Explicit disclosure and photo consent remain separate from routine edits. Archive retains a warning and eligible archived records can be restored.
- Import moves through upload, row review with inline correction and final confirmation. The client submits the existing approval and application requests in order. If application fails after approval, reopen the import to check status and resume. Reconciliation can reduce quantities.
- Readiness loads current findings and links to the relevant section. Some findings lack record IDs, so owners may need to select the record. Saving a report is optional. Readiness and owner declarations do not establish government verification or legal certification.
- Publishing uses the preview action to record the required review and keeps final confirmation. Eligibility and revision checks still run.

## Click comparison

Counts follow the controls in source from the indicated screen, excluding navigation to that screen, typing, scrolling and waiting. They are estimates for successful paths.

| Operation | Previous | Current |
| --- | ---: | ---: |
| Publish or update from eligible My Website, including preview | 4 | 3 |
| Unpublish | 3 | 2 |
| Import valid reviewed rows | 4 | 2 |
| Import reviewed reconciliation | 5 | 2 |
| Archive inventory from detail | 3 | 2 |
| Restore eligible archived licence or pharmacist | 2 | 1 |
| Hide one medicine in website preferences | 2 | 1 |
| Save routine display changes without new disclosure | 2 | 1 |
| Submit a routine medicine or credential edit | 1 | 1 |

## Implementation and release

Under apps/web/app, changes cover effects.css, effects.ts, globals.css, interactions.tsx and transitions.tsx. Under [identifier]/admin they cover page, welcome, sections, controls, records, workspace styles, appearance, compliance, imports, inventory, notifications, publishing and website-preview. Super Admin changes cover the new shared layout, console and catch-all section page. English and Hindi strings changed in apps/web/i18n.

Display choices support an optional scoped record ID. The website image and visibility changes below extend the existing media API. Authentication, staff and owner permissions, audit history, private documents, public projections, publishing checks and transactional stock protections remain in place. No public stock counts, costs or batch details were added. There is no generic undo for ledger writes. No schema, migration, environment, dependency, PWA or infrastructure changes are required.

Deploy the updated API on Lightsail first so record filtering is available. Then rebuild and deploy the Next.js frontend on Amplify through the existing pipeline. Verify staging before production, especially owner consent, staff access, import recovery, stock entry, both languages, mobile layouts and reduced motion.

Both builds and type checks passed, along with changed-file lint. No tests were created or run. Browser, device and live database workflows remain unverified. No release was performed.

## Website images and private files

In Drug Licences or Pharmacists, open the saved record. Use Website Image for a visitor-facing image. Upload Image and Change Image upload immediately after selection. For sensitive files choose Redact before upload or Crop before upload first, then inspect the prepared image and upload it. The upload action gives consent for that image. Check the final preview for private information. Redaction is manual. Only applied masks are flattened locally. New-record attachments and ordinary document slots remain private uploads.

The owner-only POST to /api/v1/pharmacies/{adminCode}/{kind}/{id}/media/website accepts JPEG, PNG and WebP up to 5 MB. The existing inspection, pixel limits, authenticated Cloudinary storage, X-Replace guard, audit and transactional attachment apply. Server-generated WebP derivatives and the website consent marker are attached together. A successful replacement retires any legacy public copy on that record while keeping the private source. Failed staging leaves the previous attachment intact.

Public reads require a published site and a current, active, eligible record. Uploading never changes record visibility. Use Website visibility in the record to share its details. A draft still needs initial publication. Dedicated website images follow current records across design versions, including rollback. Legacy reviewed private images retain their version restrictions. A design rollback does not restore a withdrawn website image.

The Show on Website switch uses PATCH on /media/{mediaId}/hide to clear the public derivatives and consent while keeping the authenticated file. PATCH on /media/{mediaId}/show regenerates derivatives exclusively from that owner’s dedicated website slot. The switch indicates consent. The adjacent status reports publication eligibility separately. Remove Image detaches the file and schedules provider cleanup. The public API is read without caching. Same-browser media events refresh open views where supported. Other visitors see changes on their next fresh request.

## Release checks still pending

Verify owner and staff access, cross-tenant denial, draft and hidden records, expiry, publication, replacement conflicts, failed provider writes, private downloads, redaction, image withdrawal, and the public response after rollback. Inspect all four themes in English and Hindi, narrow and wide layouts, keyboard focus, reduced motion, rapid filter changes and installed PWA navigation. No live verification was performed for this pass.

### Saved record interface

The website image editor shows one preview, server visibility state and switch, replacement and removal. Status is refreshed from the API after changes. Private Documents (Optional) opens a compact list. Add Document exposes unused types. Existing attachments can be downloaded, replaced or removed. Evidence still contributes to Pharmacy Readiness. The optional label describes the upload interface, not legal obligations.

An existing reviewed legacy image can be previewed and withdrawn from the saved record. Withdrawal does not promote a private original to a website image. Use the dedicated picker for subsequent publication.


## Unified owner workspace

All owners enter the same dashboard. The expanded rail and mobile drawer use the same permission filters. A saved collapsed preference remains valid. Navigation groups stay open. The two medicine destinations select the catalogue and stock views. The document picker links to the two private credential forms and pharmacy logo. Use My Website for the site overview and Publishing for the review workflow. Help & Support contains search, tips, tour, requests and status. A build-time NEXT_PUBLIC_SUPPORT_WHATSAPP value must be an authorized international number with digits only. Omit it to hide the contact.

Registration and verification precede one pharmacy form, followed by slug preview and confirmation. Old draft steps 1–4 resume on the form and 5–6 resume in review. Existing draft validation, revision checks and the onboarding transaction remain authoritative. Registered contact details are copied only on request. Review suggested hours, including individual Monday copies. Address completion uses browser autofill. Business email, district and locality remain required. A blank description falls back to name, locality and city. The initial preview is illustrative. The real site remains a draft after creation. Choosing help targets the dashboard support card and sends nothing until authorized.
