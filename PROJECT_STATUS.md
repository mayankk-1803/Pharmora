# Landing onboarding fan — local frontend

Replaced the sticky timeline in apps/web/app/landing/tour.tsx and style.css with seven fictional cards grouped into three stages. Added local Caveat and its license under apps/web/public/caveat. See docs/UI_ANIMATION_SYSTEM.md for motion and responsive details. No real forms, API, tenant, registration, onboarding or Module 19 changes.

Web typecheck, scoped ESLint and production build passed with production mode set for the build. Manual browser width checks at 320, 360, 375, 390, 414, 480, 768, 1024, 1280, 1440 and 1920 px showed no horizontal page overflow. Spot checks covered both themes and languages, scroll re-entry, card click, dragging, keyboard navigation, pagination and circular Previous. Fixed Hindi button sizing and confirmed 44 px pagination targets at 320 and 1440 px. The preview showed the offline banner. Physical touch, performance, reduced-motion playback, detailed transition timing and every locale/theme combination remain unverified. Only the written brief was attached. No automated tests, commit or deployment.

# Internal admin navigation and Verify Email — local frontend

Internal owner and platform navigation skips smoke, including history traversal. Existing content skeletons use section-specific layouts and a scoped shimmer. Verify Email reuses the landing hero through the shared auth layout. No API changes or Module 19 work.

Frontend typecheck, scoped TSX ESLint, production build and Git whitespace checks passed. Manual loopback inspection used fictional profiles and delayed API failures. Observed owner sidebar and mobile drawer navigation, profile/settings history traversal, platform Websites and mobile Settings skeletons, persistent headers and smoke on Verify Email to home and home to sign-in. Checked the hero at 320, 390 and 1160 CSS pixels with no horizontal overflow and sampled light and dark themes.

The preview returned an offline banner and lacked summary data needed to render owner licences and dashboard content. A separate platform fixture resolved the initial owner redirect. Live records, generated pharmacy navigation and email delivery were not exercised. No automated suites ran. Both previews were stopped.

# Smoke navigation, ink themes and action morphs — local frontend

Replaced the navigation curtain and theme disk with bounded procedural smoke and a snapshot ink mask. Shared action controls now show processing and confirmed results in place across auth, owner and platform workflows. Removed duplicate generic loading and success toasts and the standalone burst check. Preserved error, undo and background job feedback. No API, database, infrastructure or dependency changes for this work.

Frontend TypeScript, scoped ESLint, production build and whitespace checks passed. Manual browser sampling covered authentication screens from 320 to 1440 CSS pixels, both themes, English/Hindi, delayed navigation, history, validation and mocked success and failure. Live authenticated workflows, physical devices and real integrations remain unverified. The final follow-up controls received static checks only. No automated test suites, commit, push, deployment or Module 19. See [animation architecture, exact file list and release steps](docs/UI_ANIMATION_SYSTEM.md).

# My Website performance and simplified publishing — local

The owner dashboard now combines readiness, content counts, relevant suggestions, quick actions and filtered public traffic reports. Owners review the saved projection and confirm in preview using the existing publish/update transaction. Eligible reapproved website-slot credential images now enter approval snapshots. Advanced publishing remains available. Opt-in activity uses separate visitor sketches and aggregate event buckets. See [implementation, file inventory, limitations, manual checks and rollout](docs/MY_WEBSITE.md).

Local evidence includes passing pnpm typecheck, scoped ESLint, API and Next production builds and whitespace checks. No test suites generated or run. No authenticated browser, database, Redis, QR or live publication checks. Validate consent, mobile layouts, tenant separation and publication history on staging before release. Existing uncommitted work remains in place. No commit, push, deployment, publication or Module 19 work.

# Licence preview and OCR accuracy — local update

Manual comparison used the supplied druglicense.png in memory. Before the change, five candidate types produced four controls (holder, expiry mode, expiry date and notes). Pharmacist and registration were combined. After the change, all ten requested details matched, with scores of 93–96 and no pending suggestions on a blank form. This measures one sample only.

| Expected detail | Actual result compared with sample                        | Destination         |
| --------------- | --------------------------------------------------------- | ------------------- |
| Licence number  | Full identifier including spaced slash and suffix matched | Number              |
| Category        | Form 20 & 21                                              | Category            |
| Holder          | Full business name matched                                | Name                |
| Issue date      | 2024-04-14                                                | Issued              |
| Valid from      | 2024-04-14                                                | Private notes       |
| Valid until     | 2029-04-13                                                | Due and EXPIRY mode |
| Issuer          | Full heading matched in uppercase                         | Authority           |
| Premises        | Both address lines matched                                | Private notes       |
| Pharmacist      | Name matched separately                                   | Private notes       |
| Registration    | Registration identifier matched separately                | Private notes       |

Raw OCR already read the number at 95. Flattening columns joined the issue date to the number and broke identifier validation. Splitting spaced slashes also risked losing the suffix. Decorative marks broke the anchored category match and reduced line confidence to 72, while the form words scored at least 93. The revised parser separates labels, keeps complete identifiers, scores the relevant words and can retry bounded image regions. The autofill threshold remains 85. The real form mapper produced eight controls and backend validation accepted the combined category. No record was saved or verified and no pharmacist was created.

The shared preview uses a circular corner zoom control. Scanner thumbnails measure 86 px on desktop and 72 px on narrow screens. Keyboard focus stays visible without outlining the whole upload row. Removal uses a labelled trash icon. English and Hindi review messages distinguish detected details, filled controls, unresolved fields and missing requirements. Suggestions appear beside their fields and manual changes take priority.

Files for this update include apps/api/src/imports/extract.ts, apps/web/app/globals.css, apps/web/app/[identifier]/_site/gallery.tsx and the sibling admin files controls.tsx, credential-fields.ts, records.tsx, uploads.tsx and workspace.css, plus docs/MEDIA_STORAGE.md and PROJECT_STATUS.md.

API and web type checks and production builds passed locally. Scoped ESLint, Prettier and git diff --check passed. No automated tests, authenticated browser checks, live upload, persistence, production data changes, commit, push or deployment. Module 19 remains untouched.

# Smart document OCR repair — local implementation

## Diagnosis and evidence

Both failed development licence uploads, one PNG and one PDF, had reached a failed worker state. The PDF had completed raster recognition. Read-only diagnosis used the designated pharmora_dev database and authenticated temporary files within their review windows. Owner, pharmacy, tenant, expiry and hash were checked. Only processing metadata and counts were inspected. No customer record or stored review was updated.

Replaying the original extraction with stage diagnostics reproduced the same failure on both files. The post-OCR patientMarker expression from Smart Import rejected the entire credential when text contained a broad keyword. A catch converted that rejection into the same failure as engine or storage errors. The original worker discarded the category. With separate screening and expanded parsing, the original image path still found zero PNG fields and two PDF fields. With preprocessing, segmentation and PDF text handling, the revised reader returned five candidates at or above the autofill threshold on each file during diagnosis. These are candidate counts, not confirmed accuracy. Subsequent retry and ambiguity handling changes received static checks. No private text was logged.

## Implementation

- Kept signed direct authenticated uploads, tenant-scoped owner checks, hash validation, Redis, BullMQ and cleanup. Added bounded retry of the same staged document, structured diagnostics and differentiated English/Hindi recovery. No paid OCR or new dependency.
- Added rotation by EXIF metadata, small-angle deskew, resolution-aware enlargement, grayscale, normalization, sharpening and optional noise, threshold and border treatment. Native PDF text is preferred for credentials. Scanned PDF pages rasterize through PDFium. Import keeps one tabular pass per page and its existing sensitive-data filter.
- Both credential editors now fill reliable blank fields and preserve typed values. Dates, multiple numbers, combined forms and notes are handled independently. Ambiguity remains visible for manual review. Scan results never certify or publish anything. The new scanner supports file choice, drop, camera capture, zoom for images, PDF preview, progress, retry, replace, remove and manual entry. Manual rotate and crop tools were omitted.
- Fixed early landing slider mutation by waiting for each demo and lab group to hydrate. Converted deprecated Mongoose query options to returnDocument after. The Docker ignore rule for credential files also excluded the API worker source. The exception is limited to that TypeScript file.

## Scope

API files under apps/api/src include imports/extract.ts, media/credentials.ts, media/intents.ts, media/intent-schema.ts, media/module.ts, auth/auth.service.ts and workspace/staff.ts. Web files under apps/web/app include (auth)/client.ts, [identifier]/admin/records.tsx and workspace.css, errors.ts, interactions.tsx, landing/demo.tsx and landing/lab.tsx. Also changed .dockerignore, this report and the media, import, error and animation documentation.

See [media storage](docs/MEDIA_STORAGE.md) for the new retry endpoint, scanAttempt and scanError fields, policies and limits. JPEG, PNG and PDF are supported for both credentials. Licence certificates also accept WebP. Use clear English print. Handwriting, severe rotation, decorative layouts, mixed languages, conflicting labels and unusual date formats can still need correction. Patient screening is heuristic. Record creation and attachment are still separate commits.

## Verification and rollout

Both package typechecks, scoped ESLint, both production builds and the local Linux Docker API build passed. English OCR initialized inside the read-only Linux image with networking disabled. Windows development extraction was inspected manually. Local browser checks confirmed mobile preview and CSV slider selection and measured indicator movement with no console hydration warning during the check. The page reported offline status and the development proxy logged API connection failures. No signed-in end-to-end upload, queue retry, save, mobile camera, real pharmacist certificate or Smart Import inventory workflow was verified. Earlier evidence below is historical.

Roll out API and queue workers together before the web client. Verify private file retrieval, live job completion, correction and save, expiration and cleanup, and inventory import review in isolated staging. No automated tests were generated or run. No production action, commit, push, deployment or Module 19 work.

---

# Unified owner administration and credential review

Local implementation only. Existing work in progress was retained. No commit, push, deployment, automated test, database operation or publication was performed. Module 19 remains untouched.

## What changed

The previous alternate home rendered surface, badge and primary classes outside the .desk ancestor required by workspace.css. The shared selectors never matched. Owners now use one styled dashboard with a personalized heading, plum website card, real setup and status, four quick actions, assistance status, reorderable counters, reminders, a four-event timeline and conditional charts. Live links and sharing require published status. Publication still opens review. The previous mode endpoint, preference writes, reads, switch and gated menus were removed. Stored membership values are ignored. Stock tracking choices remain separate.

| Expanded group           | Direct destinations                                                             |
| ------------------------ | ------------------------------------------------------------------------------- |
| Overview                 | Dashboard                                                                       |
| Pharmacy Management      | Pharmacy Details, Drug Licences, Pharmacists, Photos & Documents, My Team       |
| Medicine Management      | My Medicines, Inventory Management, Upload Medicine List                        |
| Website Management       | My Website, Customize Website, Website Preview, Publishing, My QR Code          |
| Monitoring & Reports     | Pharmacy Health Check, Important Reminders, Analytics & Reports, Recent Changes |
| Preferences & Assistance | Settings, Help & Support                                                        |

Direct module URLs remain. New owner pages under the existing six-digit admin route are documents, website and help. Staff navigation still filters permissions. Both onboarding choices reach the dashboard. Assisted setup targets the support card. Guidance remains opt-in, time limited and revocable. A dedicated help page holds search, tour, tips, configured WhatsApp and requests. No delegated edits or commercial features.

## Interaction estimates

Counts are from reading the previous alternate home and current source. They exclude typing, file chooser interaction, scrolling, confirmations and server latency. They are not browser measurements.

| Goal and starting point                                               |                                         Before |                                                    Now |
| --------------------------------------------------------------------- | ---------------------------------------------: | -----------------------------------------------------: |
| Open licence or pharmacist creation from the dashboard via navigation |                               3 including More | 2 via sidebar or document chooser, 1 via pending setup |
| Open team, reminders or QR from the expanded sidebar                  |                                              2 |                                                      1 |
| Open Add Medicine from dashboard                                      |                                              1 |                                                      1 |
| Reach list import from dashboard                                      |                                              1 |                                                      1 |
| Change one availability-only answer on a visible row                  |                                              1 |                                                      1 |
| Preview an unpublished site from dashboard                            |                                              1 |                                                      1 |
| Apply N reliable extracted values after reading                       | N individual copies after saving and reopening |                          0 copies before explicit save |
| Open dashboard support content                                        |                                    0, embedded |                                      1, dedicated page |

## Private documents

See [media storage](docs/MEDIA_STORAGE.md) for the exact endpoints, schema extensions, worker, cleanup and file limits. New licence and pharmacist forms stage a single signed upload, poll processing, populate editable fields and attach the private original after explicit record save. Existing records keep their manual attached-document review. Both workflows accept JPEG, PNG and PDF. Licence certificates additionally accept WebP. The reader recognizes English labels. It does not certify credentials. Missing information, unclear images, handwriting, mixed languages and unfamiliar formats need manual review. Multiple numbers deliberately suppress shared field assignment. Establishment and premises use private notes. No automatic website visibility changes.

## Changed sources for this pass

- Web under apps/web/app/[identifier]/admin — page.tsx, welcome.tsx, sections.ts, workspace.css, site-summary.tsx, help/page.tsx (reworked from the former untracked simple.tsx), documents/page.tsx, website/page.tsx, imports/page.tsx, inventory/page.tsx, inventory/editor.tsx, profile/page.tsx, records.tsx, controls.tsx and use-editor.ts.
- Other web — app/[identifier]/assistance.tsx, app/(auth)/client.ts, i18n/en.json and hi.json.
- API under apps/api/src — dashboard/module.ts and service.ts, onboarding/service.ts, memberships/schema.ts, management/records.ts, inventory/queries.ts and rules.ts, imports/extract.ts, media/module.ts, credentials.ts, intents.ts and intent-schema.ts.
- Shared contracts under packages/types — dashboard.d.ts, management.d.ts and inventory.d.ts. Dashboard responses add declared active licence and reported/stale listing metrics. The inventory query accepts the three derived listing filters. No destructive migration.

## Evidence and gaps

Both package typechecks, scoped ESLint, Prettier on edited TS/TSX, CSS and locale JSON, Git whitespace checks and both production builds passed. Next required process-local NODE_ENV=production. Manual inspection of the compiled local reader on two in-memory fictional English PDFs returned all six labelled Form 21 values including renewal and all five pharmacist values including qualification. Tesseract warned about PDF raster resolution and used 70 dpi. These clean samples do not measure real-world accuracy.

Source inspection covered role filtering, staged upload ownership, review expiry, manual field preservation, stock filters and post-save attachment failure. No authenticated owner session, real Cloudinary transfer, Redis job, database, customer document, browser, device, animation, accessibility or concurrency verification. Record save and attachment remain separate commits. Check the saved record if attachment fails. No durable credential draft or automatic saving of unreviewed professional data. Existing onboarding and Studio draft handling remains. Dashboard reminders use filtered lists or corrective modules where individual IDs are unavailable. Only the document action uses reversible card expansion. Help uses a dedicated page. No blanket animation or workflow verification is claimed.

Deploy API and BullMQ workers together before the frontend. Keep Redis private. Confirm the database-prefixed credential-reading worker, packaged English language data, PDFium, authenticated raw upload, download and timed cleanup on isolated staging. Check both roles, English and Hindi, narrow screens, keyboard focus, direct links, stock conflicts, revocation and failure recovery before rollout. No new dependency or paid OCR provider.

## Earlier simplified experience and assisted automation report (superseded where noted)

Get Started links to /register, which now shares /pharmahero.png with the landing hero and sign-in page. Other authentication images and animation code are unchanged. Asset existence, scoped ESLint and whitespace checks passed. Browser rendering remains unverified.

## Owner workflows

| Previously                                 | Current implementation                                                                                                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registration followed by six setup screens | Existing account and verification, consolidated pharmacy details, preview and explicit confirmation. Fewer screens, unchanged mandatory validation. Reuse phone, email and hours. |
| Detailed administration by default         | New owners see Home, My Medicines, My Website and More. Existing owners and staff retain prior navigation. Owners can switch without changing data or role.                       |
| Catalogue data entered by hand             | Search manually curated master entries or create a custom record. Review fields before committing. Linking and stock remain separate saves.                                       |
| Stock counts for all inventory             | Choose availability only at attachment or import. Confirm individually or reconfirm answered records on a page. Batch and non-batch physical stock stay authoritative.            |
| Manual certificate corrections             | Review selected English labels from existing private attachments and copy individually. Normal record validation still applies.                                                   |
| Manual column mapping                      | Reuse validated mappings on the same device with matching source, mode and headers.                                                                                               |
| Self-service setup                         | Request 24-hour topic guidance, revoke or review a suggested next step. Super Admin can claim a request and respond without tenant access.                                        |

## Scope and release

Implementation is partial. No automated tests created or run. Both package typechecks, both production builds and scoped ESLint passed. The web build used process-local NODE_ENV=production after the inherited development value was rejected. Git whitespace checked. Manual source review only. No browser, device, authenticated, database, live OCR, upload, publication, permissions or concurrency verification. Setup and daily operation times are targets only.

Deploy all Nest API and import worker instances together before the Amplify frontend. Drain older writers before enabling listing creation. Verify additive indexes, transactional database support, English OCR resources and private downloads on isolated staging. No backfill or destructive migration. Preserve the upgraded API if rolling back the UI. No deployment, customer record changes, commit, push or Module 19 work.

## Remaining work

- Master data is empty until authorized administrators provide reviewed, legally usable products. No external dataset or vendor API was available. No recent/frequent ranking, live billing integration or remote sync.
- The immutable listing model prevents unsafe conversions. Opening-stock migration and discontinuation workflows remain deferred. No billing or capability enforcement. Service models are advisory only.
- Support is guidance only. Delegated drafting, managed edits and a dedicated support role remain deferred. No visiting-card extraction, pre-record credential ingestion, or general invoice parser. Existing table imports remain available.
- The preview uses existing publication and Studio flows. No automatic publishing. Some detailed screens keep Advanced terminology. Voice input remains disabled by the existing microphone policy. Video guides, full first-run walkthroughs, complete motion additions, localization and accessibility review remain open.
- Before release manually exercise old drafts, role isolation, expired assistance, stale bulk updates, mixed stock types, public privacy, duplicate uploads, sensitive documents, Hindi, dark mode, mobile navigation, keyboard controls and reduced motion.

## Implementation map

- API under apps/api/src — auth/store, dashboard module and service, tenants and memberships schemas, onboarding service, inventory module/rules/schema/service/queries, websites/directory, imports extract/mapping/planner/template, media module and service, platform module and assistance service/schema.
- Web under apps/web — auth client, onboarding fields/model/wizard, identifier assistance, Super Admin console, admin welcome/simple/page/workspace styles/records, inventory editor/details/page, import guidance/page/review, public site components/directory and en/hi dictionaries. Shared dashboard, inventory and import declarations under packages/types.
- See [architecture](docs/ARCHITECTURE.md), [owner UX](docs/ADMIN_UX.md), [inventory](docs/INVENTORY.md), [imports](docs/SMART_IMPORT_FIX.md), [motion](docs/UI_ANIMATION_SYSTEM.md) and [recovery](docs/ERROR_HANDLING.md) for APIs, schema, assumptions and safeguards.

# Module 18 — Security & Performance Hardening

## Error recovery and stock protection

Shared English and Hindi error handling now covers request failures, validation, uploads and page boundaries. Blocked medicine removal offers Manage Stock with a physical balance breakdown. Duplicate records, import failures and publishing restrictions have contextual recovery actions. See [Error handling](docs/ERROR_HANDLING.md) for implementation files and manual checks.

Scoped ESLint passed across 63 modified TypeScript files. Workspace typecheck, API and web production builds and Git whitespace checks passed. No automated tests were run. Browser, authenticated tenant, provider and device checks remain pending. Deploy the API on Lightsail before the web release on Amplify after review. No new dependency or database migration is required for this error handling work.

## Marketing header Sign In hover

The desktop and mobile Sign In link now uses the existing action class so the navigation underline cannot override the second liquid layer. Rounded edges, inline padding and centered text keep the subtle fill inside the control. Scoped ESLint, frontend TypeScript, Turbo production build and Git whitespace checks passed. Browser appearance remains unverified.

## Button motion and recoverable admin changes — local review

The shared Removal control uses the existing dialog, Toastify, current workspace request client and versioned services. See [Admin UX](docs/ADMIN_UX.md), [animation coverage](docs/UI_ANIMATION_SYSTEM.md), [inventory](docs/INVENTORY.md), [staff](docs/DASHBOARD.md), [authorization](docs/AUTHENTICATION.md), [licences](docs/DRUG_LICENCES.md), [pharmacists](docs/PHARMACISTS.md) and [media retention](docs/MEDIA_STORAGE.md).

- Staff DELETE now deactivates the original membership. The membership cutoff, sign-in timestamp preserved during rotation, pharmacy chooser and tenant guard require fresh authentication after reactivation. Invitations still require new credentials.
- Inventory checks physical balances on the parent and scoped batches. Credentials retain approval history and check current eligibility before recovering public or primary status. No automatic replacement is selected.
- Owner image recovery uses a scoped PATCH restore and matching removal ID. Studio uses the existing versioned draft writer. Detached assets have a five-minute lease. Publication and private-document safeguards remain separate.
- The registration endpoint masks duplicates with HTTP 202. Account creation cannot be confirmed from that response. Verification gets the success effect. No saved QR design collection exists. Import particles require user initiation and a confirmed final stage.
- Optional schema additions cover authenticatedAt, reauthenticateAfter, previouslyVisible, wasPrimary, wasApproved, wasHolderApproved, removalId, draftRemovedBy and draftRecoveryUntil. The media phase enum gains DETACHED. There are no new collections, dependencies, infrastructure settings or required backfills. Previously deleted memberships cannot be recovered by this update.
- Release requires a coordinated Lightsail API update before the Amplify build. Avoid running older API instances alongside the new membership and media handling. No deployment, production data access, live Cloudinary operation, automated tests, commits, pushes or Module 19 work.
- Local validation passed for pnpm typecheck, ESLint over 45 changed TypeScript and TSX files, API and Next.js production builds and Git whitespace review. The API compiled from source and Turbo reused its unchanged output on the final run. The frontend generated all 16 static pages.
- Pending manual verification includes authenticated multi-tenant denial, concurrent removals, old access and refresh rejection, stock and batch conflicts, credential expiry and publication, actual Cloudinary recovery and cleanup, keyboard and mobile interactions, four themes, Hindi and English, dark mode and reduced motion. No live workflow is certified by compilation.

### Changed source files

Under apps/web/app, the shared files are burst.ts, confirmation.tsx, effects.css, feedback.tsx, page.tsx, landing/interactions.tsx, (auth)/client.ts, (auth)/form.tsx and onboarding/wizard.tsx. Public files in [identifier]/_site are components, directory, expand and renderer (TSX). Under [identifier]/admin the TSX files are removal, controls, welcome, uploads, records, appearance/{customize,page,stories}, imports/page, inventory/{details,editor,page}, profile/page, publishing/{page,review}, qr/page, settings/page and staff/page.

Under apps/api/src the TypeScript files are auth/{auth.module,auth.service,store}, common/{guards/auth,types/auth}, inventory/{schema,service}, management/{records,schema}, media/{module,service}, memberships/schema, pharmacies/module, themes/module and workspace/staff.

## Direct Cloudinary uploads — local implementation, production pending

The supplied AWS WAF log confirms CrossSiteScripting_BODY blocked the multipart Excel CREATE upload before Nest. The web client now sends only intent and completion JSON through Amplify and transfers files to authenticated Cloudinary raw storage. Shared transfer progress, cancellation, retries and verification states cover Smart Import, record attachments, website images, logos, medicine photos and Website Studio. Existing website eligibility, private attachments and owner controls remain in place.

- Backend changes cover auth/store, media/{cloud,intent-schema,intents,module,service}, themes/module and imports/{extract,module,schema,service,worker}. Five-minute single-use scoped intents, Admin API verification, bounded private retrieval, durable cleanup, source hashing and worker checks protect the pipeline. Imports resume existing jobs and preserve applied claims. Explicit ADD and RECONCILE repeats use independent job and movement keys.
- Web changes cover (auth)/{client,direct-upload}, admin/{upload-progress,uploads,records,appearance/page,imports/page}, English and Hindi messages and proxy CSP. Local fonts remain in use. No Poppins request was found in source or generated static assets. Live initiator remains unidentified.
- Local checks passed with pnpm lint, pnpm typecheck, pnpm build (API and web) and Git whitespace review. No tests created or run. No deployment, commit, push, Module 19 work, production data change or WAF change.
- Read-only provider metadata showed Free and authenticated raw JPG/PNG assets. Real transfers, anonymous denial, private delivery including PDF and XLSX, exact size limits, deletion, browser UX, tenant isolation and stock recovery scenarios remain unverified. See [storage](docs/MEDIA_STORAGE.md), [imports](docs/SMART_IMPORT_FIX.md) and [rollout](docs/AWS_DEPLOYMENT.md). Deploy compatible API and workers before Amplify. Confirm a legitimate live XLSX reaches review before closing the incident.

**Implemented in source · Comprehensive verification deferred**

18 of 19 main modules implemented (94.7%). Including Module 02.1, 19 stages are implemented.

## Image presentation, browser restoration and idle sessions

Implemented locally on the existing modules. Saved records now group website image controls separately from a collapsible private file list. The main picker immediately submits the selected website image. Editing first remains available. The public renderer and Studio share compact frames, reversible detail transitions and image enlargement. [Owner guide](docs/ADMIN_UX.md) · [Motion notes](docs/UI_ANIMATION_SYSTEM.md)

Source inspection identified explicit workspace concealment, clearing account state and forced persisted-page reloads. Ordinary tab restoration now revalidates with the mounted shell intact. The API enforces 30 minutes of inactivity on protected calls and refresh. The client warns at 28 minutes, tracks interaction on authenticated screens and coordinates tabs using a session-family digest. [Session policy and rollout checks](docs/AUTHENTICATION.md)

- Backend changes in apps/api/src cover auth/{auth.module,auth.service,idle,store}.ts, common/{guards,types}/auth.ts, platform/actions.ts, media/{module,service}.ts and websites/service.ts.
- Frontend changes in apps/web cover proxy.ts and app/{layout,private,session-monitor,feedback}.tsx, app/{effects,globals}.css, app/effects.ts, app/(auth)/{client,session}.ts and app/(auth)/protected.tsx. Under app/[identifier] they cover _site/{components,directory,expand,gallery}.tsx, _site/{directory,website}.module.css, admin/{controls,uploads,inventory/pending,website-preview/display}.tsx and super-admin/console.tsx.
- Optional refresh-session lastActivityAt uses createdAt for older rows. No data rewrite, new dependency, environment change or infrastructure change. Deploy the API to Lightsail first, then promptly rebuild Amplify. Older clients do not report interaction. Existing sessions older than the limit may need a fresh login.
- Project lint, typecheck and API/web builds passed during implementation. Verification excludes tests, live services, browser interaction, elapsed timeout observation and devices. Confirm idle expiry, revocation, cross-tab behavior, recovery, uploads and visual layouts before release. No database access, publication, commit, push or deployment.

## Final UI and website image refinement

Implemented locally within the existing modules. Public pharmacies use underline selections, up to eight homepage medicine cards, a row-based Medicines page and paired credential summaries. Shared skeletons cover route boundaries and asynchronous panels. Admin navigation keeps the workspace shell. Major public and authentication curtains release on route commit.

Owners can upload a dedicated visitor-facing image from a saved licence or pharmacist record. The private attachment remains separate. Eligible published records use the current website derivative without a new design publication. Licence redaction is manual. [Image handling and release checklist](docs/ADMIN_UX.md) · [Navigation and loading](docs/UI_ANIMATION_SYSTEM.md).

- Frontend files under apps/web/app include loading-layout.tsx, loading.tsx, private.tsx, interactions.tsx, transitions.tsx, effects.ts, effects.css, feedback.tsx and globals.css.
- Under [identifier], changes cover [page]/loading.tsx, _site/{components,directory,directory-visual,renderer,public}.tsx, _site/website.module.css, _reports/analytics.tsx, admin/{controls,loading,records,uploads,widgets}.tsx, admin/website-preview/display.tsx, admin/notifications/inbox.tsx, admin/{analytics,appearance,imports}/page.tsx and super-admin/{console,records}.tsx.
- API files under apps/api/src include media/{files,module,service}.ts, websites/{directory,display,service}.ts and publishing/service.ts. Existing asset fields store the new website slot and consent marker. No migration, environment change, dependency or database operation was required.
- pnpm lint, pnpm typecheck and pnpm build passed for this refinement. No tests, browser or physical-device checks, live Cloudinary uploads, database verification, publication or deployment. Verify role isolation, failed replacement, visibility changes, rollback and cross-device freshness before release. Deploy the Lightsail API before the Amplify frontend. No Module 19 work.

**Frontend motion upgrade** · Refined the existing system with one shared loading indicator per animated button, confirmed sign-in feedback, reversible landing spreads, an opaque navigation curtain, pharmacy directory flips and circular theme changes. [Implementation report and release checklist](docs/UI_ANIMATION_SYSTEM.md).

Frontend typecheck, changed-file lint, production build and whitespace checks passed. Earlier full frontend lint reported three errors in unchanged Inventory and Staff pages. Manual review confirmed a single 20 px sign-in spinner and error recovery using a delayed local failure, mobile English and Hindi layouts, preview scroll response, opaque curtain, both theme wipe directions, and three card flips and hover feedback on a fictional local pharmacy. Successful authentication, live tenant workflows, reduced motion on devices and AWS remain unverified. No automated suites, live database access, deployment or Module 19 work.

Hardened session revocation, request validation, public theme separation, CSP, uploads and offline drafts. Updated database index definitions, Redis tickets, reminder retention, responsive rendering and accessibility. Fixed stale route types and API compilation issues.

Lint, type-checking and both builds passed. No automated tests were generated or run. The dependency advisory check was blocked. Live security, database, queue, device and performance verification remain outstanding. No deployment. Module 19 — Complete Testing & Production Deployment awaits explicit approval.

[Implementation report, evidence, file inventory and remaining risks](docs/MODULE_18_REPORT.md)

---

# Module 17 — Notifications, Analytics & Audit Logs

**Implemented in source · Verification deferred**

17 of 19 main modules implemented (89.5%). Including Module 02.1, 18 stages are implemented. Two main modules remain.

Added the owner notification center, scheduled BullMQ checks, import and publication alerts, tenant activity history and owner and platform analytics. New QR symbols identify tagged page views. Analytics store aggregate counts without search terms or visitor profiles. The new notifications and analytics_events collections use scoped uniqueness and TTL indexes.

[Implementation report, endpoints, retention, file inventory and limitations](docs/MODULE_17_REPORT.md)

No tests were generated or executed. Compilation, startup, scheduling, database indexes, privacy controls, reporting and final verification are deferred. No deployment was performed. Module 18 — Security & Performance Hardening awaits explicit approval.

---

# Module 16 — Super Admin Dashboard

**Implemented in source · Verification deferred**

16 of 19 main modules implemented (84.2%). Including Module 02.1, 17 stages are implemented. Three main modules remain.

Added the protected identifier-based platform workspace, authenticated destinations, live count and health queries, pharmacy and tenant controls, user session management, website oversight, versioned internal compliance rules and read-only audit browsing. The local platform identifier was checked for collisions on pharmora_dev and stored in ignored configuration. No database records were changed by configuration.

[Implementation evidence, API, permissions, file inventory and limitations](docs/MODULE_16_REPORT.md)

No tests were generated or run. Compilation, startup, access controls, transaction behavior and final verification are deferred. No deployment was performed. Module 17 — Notifications, Analytics & Audit Logs awaits explicit approval.

---

# Module 15 — Progressive Web App

**Implemented in source · Verification deferred**

15 of 19 main modules implemented (78.9%). Including Module 02.1, 16 stages are implemented. Four main modules remain.

Added standalone installation metadata and icons, browser-specific install controls, a bilingual offline shell, connection and update indicators, mobile dashboard and camera upload improvements, and optional encrypted local stock movement drafts. Recovery uses fresh owner authorization. Confirmed changes use version checks and the existing idempotent movement service.

[Implementation evidence, file inventory, security boundaries and limitations](docs/MODULE_15_REPORT.md)

No tests were generated or run. Compilation, installation, offline behavior, security and device verification for Module 15 remain deferred. Earlier startup results predate these changes. No public deployment was performed. Module 16 — Super Admin Dashboard awaits explicit approval.

---

# Module 14 — Hindi & English Localization

## Pre-Module 15 compilation and startup maintenance

Both application type checks passed with `tsc --noEmit`. Fixed literal types in the shared disclosure media filter and import job filters, passed the exact sanitized workbook byte range to ExcelJS, and scoped Windows API watching to prevent repeated restarts. Next.js on 3400 and NestJS on 3401 returned HTTP 200 for the homepage and dependency health respectively. Health checked Atlas (`pharmora_dev`) and Redis. Direct and proxied signed-out session-state responses matched with HTTP 200. No automated tests ran. Module-level verification remains deferred.

**Implemented in source · Verification deferred**

14 of 19 main modules implemented (73.7%). Including Module 02.1, 15 stages are implemented. Five main modules remain.

The web app now uses next-intl with English by default, Hindi as an option, a shared cookie-based switcher, Indian formatting and optional bilingual pharmacy content. Existing URLs and QR destinations are unchanged.

[Implementation evidence, file inventory, fallback behavior and limitations](docs/MODULE_14_REPORT.md)

Modules 07–14 remain unverified. The dependency was installed and source formatted. No tests were generated or run. Runtime coverage, accessibility, publication boundaries and final verification are deferred. No deployment was performed. Module 15 — Progressive Web App awaits explicit approval.

---

# Module 13 — Pharmora QR Studio

**Implemented in source · Verification deferred**

13 of 19 main modules implemented (68.4%). Including Module 02.1, 14 stages are implemented. Six main modules remain.

QR Studio adds owner-only canonical website codes, private previews, saved appearance settings, three A4 templates, English or Hindi instructions, print controls and PNG, SVG and PDF exports. Generation requires a currently eligible publication and reuses approved logo thumbnails and existing slug redirects.

[Implementation evidence, API, storage, files and limitations](docs/MODULE_13_REPORT.md)

Modules 07–13 remain unverified. Module 13 dependencies were installed and source formatted. No test cases were generated or run. Device scanning, print quality and runtime integration remain deferred. No deployment or analytics work was performed. Module 14 — Hindi & English Localization awaits explicit approval.

---

# Module 12 — Website Publishing Engine

**Implemented in source · Verification deferred**

12 of 19 main modules implemented (63.2%). Including Module 02.1, 13 stages are implemented. Seven main modules remain.

Publishing adds owner review, readiness blockers and recommendations, explicit activation, draft isolation, unpublishing, immutable version history, rollback, media approval withdrawal and collision-safe public address changes. Current credentials, display permissions and inventory remain authoritative.

[Implementation evidence, workflow, API, storage, files and limitations](docs/MODULE_12_REPORT.md)

Modules 07–12 remain unverified. No tests were generated or executed for Module 12. No live publication, migration or deployment was performed. No known implementation blocker. Module 13 — QR Code Studio awaits explicit approval.

---

# Module 11 — Pharmora Smart Import

**Implemented in source · Verification deferred**

11 of 19 main modules implemented (57.9%). Including Module 02.1, 12 stages are implemented. Eight main modules remain.

Smart Import adds private Excel, CSV, photo and scanned PDF intake, local OCR, manual mapping, editable review, owner approval, queued inventory application, history and reports. The existing stock ledger handles movements. New inventory starts hidden.

[Implementation evidence, API, collections, file inventory and limitations](docs/MODULE_11_REPORT.md)

Modules 07–11 remain unverified. Module 11 dependencies were installed and source formatted. No tests were generated or executed. Runtime and final verification are deferred. No known implementation blocker. Module 12 — Website Publishing Engine awaits explicit approval.

---

# Module 10 — Pharmora Website Studio

**Implemented in source · Verification deferred**

10 of 19 main modules implemented (52.6%). Including Module 02.1, 11 stages are implemented. Nine main modules remain.

Website Studio adds owner-only theme editing, four presets, six live preview pages, private draft images, revision conflicts, reset and audit events. The saved draft is separate from public theme fields. Existing sites remain unchanged.

[Implementation evidence, API, file inventory and limitations](docs/MODULE_10_REPORT.md)

Modules 07–10 remain unverified. No test generation, execution, final verification, database migration or deployment was performed for Module 10. No known implementation blocker. Module 11 — Smart Inventory Importing & OCR awaits explicit approval.

---

# Module 09 — Compliance Readiness Engine

| Measure                         | Status                                      |
| ------------------------------- | ------------------------------------------- |
| Total main modules              | 19                                          |
| Implemented main modules        | 9                                           |
| Completed additional submodules | 1                                           |
| Total implemented stages        | 10                                          |
| Remaining main modules          | 10                                          |
| Implementation progress         | 47.4%                                       |
| Module 09 implementation        | Complete                                    |
| Verification                    | Deferred                                    |
| Next module                     | Module 10 — Dynamic Website & Theme Builder |

Implemented 35 internal rule definitions, pharmacy-scoped scoring and coverage, live recommendations, history and dashboard integration. Assessments do not establish legal or regulatory compliance. Modules 07–09 remain unverified. Existing websites stay in DRAFT. Module 10 has not started.

[Implementation report](docs/MODULE_09_REPORT.md) · [Readiness guide](docs/COMPLIANCE.md) · [Rules](docs/COMPLIANCE_RULES.md)

---

# Module 08 — Public Pharmacy Websites

| Measure                         | Status                                  |
| ------------------------------- | --------------------------------------- |
| Total main modules              | 19                                      |
| Implemented main modules        | 8                                       |
| Completed additional submodules | 1                                       |
| Total implemented stages        | 9                                       |
| Remaining main modules          | 11                                      |
| Implementation progress         | 42.1%                                   |
| Module 08 implementation        | Complete                                |
| Verification                    | Deferred                                |
| Next module                     | Module 09 — Compliance Readiness Engine |

Implemented six slug-based pages, scoped public data, medicine availability, owner display preferences and protected previews. Existing websites remain DRAFT. No publishing or Module 09 work. Module 07 verification also remains deferred.

[Implementation report](docs/MODULE_08_REPORT.md) · [Website and preview guide](docs/PUBLIC_WEBSITES.md)

---

# Module 07 — Inventory Management

| Measure                            | Status                               |
| ---------------------------------- | ------------------------------------ |
| Total main modules                 | 19                                   |
| Implemented main modules           | 7                                    |
| Completed additional submodules    | 1                                    |
| Total implemented stages           | 8                                    |
| Remaining main modules             | 12                                   |
| Implementation progress            | 36.8%                                |
| Module 07 implementation           | Complete                             |
| Module 07 testing and verification | Deferred                             |
| Next module                        | Module 08 — Public Pharmacy Websites |

Owner catalogue, stock, expiry, movement history, dashboard and private image integration are implemented in source. [Implementation report](docs/MODULE_07_REPORT.md) · [Inventory guide](docs/INVENTORY.md)

Verification is deferred under the revised brief. The 212 individual cases below describe Module 06 only. Existing tests still reference the previous inventory placeholder. No publishing, production deployment or Module 08 work.

---

# Module 06 — Pharmacy Profile, Drug Licences & Pharmacists

COMPLETE locally. Module 07 awaits explicit approval. No deployment, publishing, production database changes, commit or push.

| Measure                         | Status                           |
| ------------------------------- | -------------------------------- |
| Total main modules              | 19                               |
| Completed main modules          | 6                                |
| Completed additional submodules | 1                                |
| Total completed stages          | 7                                |
| Remaining main modules          | 13                               |
| Development progress            | 31.6%                            |
| Next module                     | Module 07 — Inventory Management |

## Changes and evidence

- Replaced three placeholders with owner-only pages for profile and weekly hours, licence records and pharmacist associations. Added version checks, private files, archive and restore, transactional primary selection, scoped activity and six-step dashboard progress. No login or membership is created by adding a pharmacist.
- Added drug_licences, pharmacists and media_assets with scoped indexes. Existing profiles retain their identifiers and onboarding data. New audit events include pharmacy attribution.
- Baseline 128 individual cases. Final **212 passed** (104 Jest, 26 authentication and 82 onboarding including management). The two live suite totals exclude one parent each. Tests used pharmora_test and local mail. Verified role and session denial, cross-tenant access, record substitution, conflicting edits, concurrent primary selection, archive preservation and mocked provider and cleanup failures.
- Live Cloudinary checks passed for generated PNG and PDF files. Unsigned authenticated requests returned 401, public paths returned 404, authorized downloads matched the originals and the test assets were removed. The 31 built browser scripts contained no match for the configured Cloudinary secret.
- Lint, typecheck, both builds, Prettier and git diff --check passed. Verified Redis, BullMQ, Atlas TLS reads and writes, health, readiness and development Swagger. Anonymous management requests returned 401 with no-store through the web port.
- Chrome verified light and dark themes, six viewport widths from 320 to 1920 px, a 390 px touch flow, form validation, record and file operations, logout, unauthorized workspace denial and switching between authorized pharmacies. The authenticated flow used a temporary test API and an intercepted 503 for retry. The landing regression passed at five widths.
- No known blocking issue. No malware scanner, regulatory verification, independent security or accessibility assessment or physical-device testing. Setup and date indicators are internal management aids.

[Full report and 19 screenshots](docs/MODULE_06_REPORT.md) · [Manual verification](docs/PHARMACY_PROFILE.md) · [Media storage](docs/MEDIA_STORAGE.md)

# Module 05 — Pharmacy Owner Dashboard

COMPLETE locally. Module 06 awaits explicit approval. No deployment, publishing, new business collections or production data changes.

| Measure                         | Status                                                    |
| ------------------------------- | --------------------------------------------------------- |
| Total main modules              | 19                                                        |
| Completed main modules          | 5                                                         |
| Completed additional submodules | 1                                                         |
| Total completed stages          | 6                                                         |
| Remaining main modules          | 14                                                        |
| Development progress            | 26.3%                                                     |
| Next module                     | Module 06 — Pharmacy Profile, Drug Licences & Pharmacists |

## Changes and evidence

- Added the owner-only dashboard aggregate, shared contract, private responsive layout, overview and twelve planned sections. Reused the existing login, owner selection, refresh, onboarding and tenant guards. The reserved website address stays private in DRAFT. Setup excludes unavailable steps.
- Baseline passed 118 individual cases (47 Jest, 26 authentication, 45 onboarding). Final passed 128 (49 Jest, 26 authentication, 53 onboarding including dashboard). The two live suite totals were 27 and 54 including parent tests. Used pharmora_test and local mail. Verified owner access, role and tenant denial, suspended records, missing data, safe activity and setup counts.
- pnpm lint, typecheck, test and build passed. Redis, BullMQ and the isolated Atlas TLS read/write probe passed. Restarted the local built apps after stale asset references. Health and readiness returned 200, OpenAPI included the dashboard, an anonymous dashboard API call returned 401 and a malformed nested URL returned 404.
- Chrome checked 320, 375, 768, 1024, 1440 and 1920 px without horizontal page overflow. Desktop and touch flows covered onboarding, returning login, link copying, draft restrictions, navigation, active state, drawer focus, theme, account security, logout and cross-tenant denial. Missing website and activity were tested with isolated records. Loading and retry used an intercepted 503. Landing regression passed at five widths.
- No known blocking issue. Authenticated Chrome traffic used test forwarding on separate ports. No physical-device or independent accessibility audit. Activity remains tenant-wide. No public site renderer exists.

[Implementation and verification](docs/DASHBOARD.md) · [Desktop](docs/screenshots/module05/dashboard1440.png) · [Mobile](docs/screenshots/module05/dashboard375.png)

# Module 04 — Public landing website

COMPLETE locally. Module 05 awaits approval. No deployment, real email delivery, tenant changes or commercial features.

The new home page replaces diagnostics with an illustrated introduction, six benefits, seven capabilities, an interactive fictional website, four setup steps, two pharmacy profiles, nine FAQs and account actions. Planned tools are labeled. Privacy and terms remain drafts for business and legal review. No business contact was configured. Read-only checks found no conflicting slugs in the three configured databases.

## Verification

- All 116 previous cases passed plus two new reserved slug cases. The 118 individual cases include 47 Jest, 26 authentication and 45 onboarding cases. Both live suites used pharmora_test and local mail.
- Additional Chrome checks passed at 1440, 1024, 768, 390 and 320 pixels. Checked navigation, links, disclosures, device and color changes, sample search, theme switching, keyboard operation, accessible names, reduced motion and overflow. No final browser errors or missing assets. Signed-in fixture checks covered pending owners, completed owners and platform administrators.
- Local production navigation load times were 434, 209, 218, 198 and 217 ms respectively. First contentful paint was 1512, 152, 160, 212 and 212 ms. These are single Chrome samples on loopback. No physical-device, formal accessibility or field performance audit was conducted.
- ESLint, TypeScript and uncached Next and Nest builds passed. All three health routes returned HTTP 200 through both ports. An earlier browser check overlapped test server shutdown. Repeating it with the restored API passed.

[Desktop](docs/screenshots/module04/landing1440.png) · [Mobile](docs/screenshots/module04/landing390.png) · [Documentation](docs/LANDING_PAGE.md)

## Module 04 files

- Added apps/web/app/landing/{content.ts, demo.tsx, document.tsx, interactions.tsx, style.css}, privacy/page.tsx, terms/page.tsx, robots.ts, sitemap.ts and share.png/route.tsx under apps/web/app, plus apps/web/public/pharmacy.svg.
- Updated apps/web/app/page.tsx, apps/web/app/(auth)/client.ts, apps/web/next.config.ts and apps/api/src/onboarding/identifiers.ts.
- Added apps/api/test/landing.browser.cjs and updated onboarding.browser.cjs and onboarding.live.ts in the same directory.
- Updated AGENTS.md, README.md, PROJECT_STATUS.md and docs/ARCHITECTURE.md. Added docs/LANDING_PAGE.md and ten screenshots under docs/screenshots/module04.

# Module 03 — Pharmacy onboarding and multi-tenancy

COMPLETE locally. No public deployment or website publishing. No credentials or existing development account state changed.

- Verified owners can resume a versioned six-step draft, review their details and explicitly create a pharmacy. Finalization creates the tenant, owner membership, pharmacy, Clinical Premium theme, unpublished site and audit records in one Atlas transaction. The user remains USER.
- Private administration uses active tenant and membership checks. Login routes completed owners to their pharmacy or offers authorized choices on account security. See [API and workflow](docs/ONBOARDING.md) and [tenant access](docs/MULTI_TENANCY.md).
- Fictional browser fixtures produced /945046/admin with rose-hill-pharmacy and /853680/admin with rose-hill-pharmacy-lucknow. Test records were cleaned up. These routes are examples only.

## Verification

| Check          | Evidence                                                                                                                                                                                                                                                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regression     | 47 Jest cases and 26 individual authentication scenarios passed. Local capture and mocked EmailJS responses only.                                                                                                                                                                                                                              |
| Onboarding     | 43 individual cases passed. Node reports 44 including the parent. Combined total is 116 individual cases with no failures.                                                                                                                                                                                                                     |
| Integrity      | Confirmed required indexes, forced code collision and exhaustion, duplicate slug rejection, stale versions, one 201 and one 409 under concurrent completion, rollback at final audit write and no orphaned records.                                                                                                                            |
| Authorization  | Anonymous calls returned 401. Foreign tenant, inactive membership, suspended tenant and unauthorized platform administrator requests returned 403. Verified owner choices and account switch rejection.                                                                                                                                        |
| Browser        | Chrome at 1440 × 960 and mobile emulation at 390 × 844. All steps, validation, autosave, reload, sign-out and resume, explicit confirmation, redirects, admin access and dark mode passed. No horizontal overflow or unexpected console errors. Deliberate cross-tenant request returned 403. Public slug and invalid admin code returned 404. |
| Infrastructure | Authenticated TLS read/write in pharmora_test, Redis and BullMQ passed. All three health routes returned 200 on 3400 and 3401. Simulated Atlas outage returned 503 for readiness and overall health, 200 for liveness. Development Swagger listed seven new operations.                                                                        |
| Quality        | ESLint, both TypeScript checks and both uncached production builds passed.                                                                                                                                                                                                                                                                     |

[Desktop setup](docs/screenshots/module03/pharmacy1440.png) · [Mobile website preview](docs/screenshots/module03/website390.png) · [Review](docs/screenshots/module03/review1440.png) · [Private administration](docs/screenshots/module03/admin390.png)

Mobile coverage used emulation. Unsaved edits within the debounce window can be lost if a tab closes. The six-digit identifier space is finite. No dashboard, publishing, licensing, pharmacist management, inventory or commerce features were added.

## Module 03 file inventory

The old auth-group onboarding placeholder was removed. The following paths were added or changed, along with PROJECT_STATUS.md and 18 fictional browser captures under docs/screenshots/module03.

```text
AGENTS.md
README.md
apps/api/package.json
apps/api/src/audit-logs/schema.ts
apps/api/src/auth/auth.module.ts
apps/api/src/auth/auth.service.ts
apps/api/src/auth/dto.ts
apps/api/src/auth/store.ts
apps/api/src/common/guards/auth.ts
apps/api/src/common/types/auth.ts
apps/api/src/main.ts
apps/api/test/auth.live.ts
apps/api/test/fixture.ts
apps/web/app/(auth)/client.ts
apps/web/app/(auth)/onboarding/page.tsx
apps/web/app/(auth)/protected.tsx
docs/ARCHITECTURE.md
docs/AUTHENTICATION.md
docs/DATABASE.md
docs/SECURITY.md
apps/api/src/onboarding/dto.ts
apps/api/src/onboarding/identifiers.ts
apps/api/src/onboarding/module.ts
apps/api/src/onboarding/schema.ts
apps/api/src/onboarding/service.ts
apps/api/src/pharmacies/module.ts
apps/api/src/pharmacies/schema.ts
apps/api/src/tenants/module.ts
apps/api/src/tenants/schema.ts
apps/api/src/themes/schema.ts
apps/api/src/websites/initialize.ts
apps/api/src/websites/schema.ts
apps/api/test/onboarding.browser.cjs
apps/api/test/onboarding.live.ts
apps/web/app/[identifier]/admin/page.tsx
apps/web/app/[identifier]/admin/welcome.tsx
apps/web/app/onboarding/fields.tsx
apps/web/app/onboarding/model.ts
apps/web/app/onboarding/page.tsx
apps/web/app/onboarding/wizard.tsx
apps/web/app/private.tsx
apps/web/proxy.ts
docs/MULTI_TENANCY.md
docs/ONBOARDING.md
```

# Module 02.1 — EmailJS integration

COMPLETE — EmailJS accepted both template types. The operator confirmed receipt, verification, password reset and sign-in. Atlas confirmed activation, reset and a new login in pharmora_dev.

- Installed @emailjs/nodejs 5.0.2 only in the API. Removed nodemailer and its types after replacing the local JSON transport. Nest injects the official SDK and applies a shared Redis send gate.
- Mail uses saved account addresses, fixed template IDs and trusted FRONTEND_URL fragments. Registration and resend share a verification template. Recovery uses a reset template. These are the only two templates. Completed resets and authenticated password changes send no email. Session revocation, reset-link invalidation and audit events remain enabled.
- The development API uses MAIL_PROVIDER=emailjs. All five settings passed startup validation. The verification and reset templates receive to_email, to_name, expiry_minutes and the corresponding action URL. Production rejects local delivery. Automated authentication tests select the in-memory provider. See [EmailJS setup](docs/AUTHENTICATION.md#emailjs-setup).
- Two-template regression verification passed all 73 individual cases. Jest passed 47 and the Atlas suite passed 26 scenarios plus its parent test. Two obsolete third-template cases were removed. Registration, verification, resend, recovery, password changes, revocation and audits passed. Tests confirmed no additional email after reset or password change. EmailJS responses were simulated, including invalid credentials, temporary failures and rate limiting.
- Verified both local JSON messages include HTML and text. Verified real Redis slot exclusion and expiry, Atlas test collection read/write and cleanup, BullMQ readiness, and all six direct and proxied health checks at HTTP 200. Lint, both type checks and both production builds passed.
- One authorized live registration in pharmora_dev returned HTTP 202. After an initial 403, the operator enabled server-side requests. The single authorized resend returned HTTP 202 and the EmailJS SDK returned HTTP 200. The operator confirmed inbox receipt and verification. The earlier status update at 06:48 UTC preceded the successful transaction. On 2026-12-28 at 06:49:06 UTC the matching token was consumed, the unique development account was verified and EMAIL_VERIFIED was recorded. No manual account update or further email was needed. The frontend now requires a direct HTTP 204 to show verification success.

## Live recovery — 2026-12-28

- NestJS forgot-password returned HTTP 202. The official SDK made one reset request and EmailJS returned HTTP 200. The operator confirmed receipt and used the frontend. No verification or password-change message was sent during this check.
- At 08:41:28 UTC, Atlas persisted a different Argon2id hash and passwordChangedAt for the approved development account. The matching single-use reset record was consumed. Replaying it before expiry returned HTTP 400 and the new hash remained unchanged.
- Confirmed PASSWORD_RESET and SESSIONS_REVOKED audit events. The account had zero sessions before reset and no pre-reset sessions remained active. In pharmora_test the strengthened authenticated recovery test verified 401 for both the old access cookie and refresh cookie and zero unrevoked sessions.
- At 08:43:04 UTC, the LOGIN audit event, lastLoginAt and one new active session confirmed sign-in after the password update. The operator reached the expected Onboarding pending page.
- All 73 individual regression cases passed. Lint, both type checks and forced production builds passed. Atlas isolation and read/write cleanup, Redis, BullMQ, Swagger and direct and proxied health checks passed.

---

# Module 02 — Authentication and authorization

Implementation and local verification complete.

## Delivered

- Registration with verified email, Argon2id passwords, recovery, password changes, current profile and active session controls. Owner accounts start as USER with PENDING onboarding and no tenant.
- Signed access cookies, opaque rotating refresh families, transactional revocation, replay detection, Redis throttling, origin checks, audit records and controlled super-admin CLI.
- Global Nest guards for platform permissions and active tenant membership. Login, registration, recovery, verification, temporary onboarding, administrator confirmation and account security pages use the existing same-origin rewrite.
- Confirmed indexes on all six auth collections in pharmora_dev. See [database](docs/DATABASE.md) and [authentication](docs/AUTHENTICATION.md).

## Verification

| Check                   | Actual result                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jest                    | 23 passed in three suites including all 15 Module 01 cases                                                                                                                                                                                                                                                                                                |
| Live Node and Supertest | 26 cases plus their parent test passed (27 reported), zero failures. Includes the actual administrator CLI, token and credential expiry cases, ownership, replay, concurrency, role checks, tenant isolation, suspension and activation.                                                                                                                  |
| Atlas, Redis and BullMQ | Live test against pharmora_test passed, temporary collection dropped. Redis PONG and BullMQ ready. Authentication fixtures removed by ID.                                                                                                                                                                                                                 |
| API and proxy           | All three health paths returned 200 directly and through Next. Degraded fixture returned 503 for health and readiness while liveness stayed 200. Swagger 200.                                                                                                                                                                                             |
| Browser                 | Chrome 1440 × 960 and mobile emulation 390 × 844 on all eight routes. Verified registration, verification and password recovery on desktop, then login, reload, refresh, redirects, security and logout on both. Zero console errors, warnings, failed requests or horizontal overflow in final runs. Checked form labels, button names and field errors. |
| Mail                    | The original local transport produced HTML and text. In-memory link flows passed. External SMTP delivery unverified.                                                                                                                                                                                                                                      |
| Quality                 | ESLint clean, both TypeScript checks passed, both production builds passed with cache bypassed.                                                                                                                                                                                                                                                           |

## Runtime and limitations

Local Next on 3400 and Nest on 3401 use Redis on 6382 and pharmora_dev. Access cookies use /api/v1 and refresh cookies use /api/v1/auth. Both are HttpOnly and SameSite=Lax. Local HTTP uses Secure=false. Production validation requires secure cookies, HTTPS and SMTP. No development super-admin was seeded. Real provisioning requires the operator command in the authentication guide.

Atlas must be available for auth index initialization at cold start. Mail delivery has no durable retries. A shared proxy IP can affect rate limits. Mobile tests used emulation and accessibility checks were limited to browser smoke tests. No public deployment, pharmacy setup, routing IDs, dashboards or business features were added. At that stage pharmacy setup was deferred to Module 03.

---

# Module 01 — Foundation and infrastructure

Historical verification before authentication was added.

## Delivered

- Git, pnpm workspaces, lockfile, Turbo, shared compiler and quality configuration.
- Next.js welcome page, local fonts, responsive light and dark themes, accessible controls, loading and error boundaries, relative health request.
- NestJS configuration, common HTTP handling, health, database and Redis modules. BullMQ configured without jobs. No business collections or routes.
- Development ports unchanged. Web 3400, API 3401, localhost Redis 6382 mapped to 6379. Single-origin rewrites and future routing are documented in docs/ARCHITECTURE.md.

## Final verification

| Check                       | Result                                                                                                                                                                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Atlas development           | Authenticated TLS connection and ping through the API with explicit pharmora_dev selection.                                                                                                                                              |
| Atlas automated test        | pharmora_test ping passed. Verified TLS and credential configuration, inserted and read a unique marker, then successfully dropped only the newly created probe collection.                                                              |
| Redis and BullMQ            | Compose healthy, Redis PONG, BullMQ connection ready with Redis 7.4.12.                                                                                                                                                                  |
| Direct API and Next rewrite | GET /api/v1/health, /live and /ready under the health prefix all returned 200 and status ok on both ports. Swagger and homepage returned 200.                                                                                            |
| Failure behavior            | Jest and Supertest verify 503 on dependency failure. Previous proxy fixture returned 503 with simulated MongoDB failure.                                                                                                                 |
| Browser                     | Chrome desktop 1440 × 900 and emulated mobile 390 × 844. No horizontal overflow. Theme control, dialog and refresh exercised. Added app/icon.svg to resolve a favicon 404. Final run had no console errors, warnings or page exceptions. |
| Quality                     | 15 tests passed in 2 suites. Live service check passed separately. ESLint clean, type checks passed and both production builds passed with cache bypassed.                                                                               |

## Local runtime and scope

Compiled Next frontend and Nest API started locally with the development database. Use the README commands after stopping the running servers or rebooting. No production database access, local MongoDB, business collections or public deployment. Browser tests used mobile emulation. Jest requires Node VM modules and ESLint 9 is deprecated. No outstanding Module 01 verification blockers. Module 02 was subsequently approved.

## Platform UI redesign across Modules 01–18

Source changes cover the photographic landing page, shared light/dark tokens, authentication, onboarding, both admin workspaces, Studio and the shared public renderer. The supplied asset is public/pharmorahero.png. GSAP entrances and counters, React-Toastify request feedback and deferred analytics, import review and editor loading are wired in the web app. Super-admin sorting applies to the current page.

Verification deferred by request. No lint, type checks, tests, builds, browser or device checks for this redesign. Existing test files unchanged. No deployment or Module 19 work.

## Interactive UI refinements

Landing uses the original PNG, a layered curve and a ScrollTrigger walkthrough built from onboarding Fields with disabled fictional inputs. Shared SplitText headings and the public renderer cover both languages and all four presets. Public autocomplete reads the published medicine directory. Studio suggestions use only loaded preview items. Client changes only. Verification remains deferred, including keyboard, visual, performance and live inventory checks. No test changes or Module 19 work.

## Homepage and navigation refinements

The landing timeline now types graphemes alongside the existing image and divider. Sample inventory, import, publishing and QR demonstrations are isolated from tenant records. The pharmacy renderer measures navigation labels, uses approved images or a storefront SVG, and presents hours, category shortcuts, featured inventory and contact options using existing public fields. Only the supplied text was present in the latest attachment. Screenshot comparison, device checks, builds and tests remain deferred. No changes to tests or Module 19.

## Shared pharmacy footer contrast

The shared renderer and its CSS module now use a fixed navy footer palette for both modes on public pages and previews. Stored Studio settings are unchanged. Verification deferred by request.

## Authentication and landing FAQ

Five authentication routes share responsive photography and localized GSAP transitions. Login retains 401 and adds X-Pharmora-Action only after a valid password for an active unverified user. The sign-in form reuses the existing rate-limited resend endpoint. The landing FAQ now has 14 English and Hindi entries and a Get Started fallback because no support destination was configured. Verification deferred by request, including auth and live email checks. No test changes or Module 19 work.
Shared authentication photo panel now centers the logo and copy with 44/18 px desktop and 40/16 px mobile spacing. Visual verification deferred.

## Dashboard, staff and settings enhancements

Implemented locally within the existing 18 modules. Owner and platform dashboards share responsive Recharts views. Current inventory and readiness stay separate from dated movement, traffic, QR and exact search counts. Visits count page views. Search rankings start with newly recorded exact public medicine matches.

The six-digit admin routes now include staff and settings. Nest checks active membership, pharmacy and grants for delegated work. Membership changes and invitation actions appear in scoped history. The new staff_invitations, pharmacy_settings and user_preferences schemas include scope indexes and revisions. Inventory defaults apply to new manual entries. Security and website approvals reuse existing workflows.

EmailJS keeps two templates. Live invitations remain disabled pending the [shared verification template update](docs/AUTHENTICATION.md#optional-staff-invitations) and EMAILJS_SHARED_INVITATIONS=true. No hosted template or live database changes were made. Verification remains deferred, including type checks, builds, browser checks, delivery and database integration. No tests were created or executed. No commit, push, deployment or Module 19 work.

## API startup repair

Corrected nullable membership grants and narrowed Mongoose role and status filters in the API guard, dashboard and staff service. API no-emit TypeScript compilation passed. The running development API and web proxy both returned ok from /api/v1/health/ready on ports 3401 and 3400. No sign-in attempt or automated tests.

## Public pharmacy directory cards

The shared pharmacy homepage renderer and CSS module now use medicine.png, druglicense.png and pharmacist.png from apps/web/public. All four presets use the same localized links, preview navigation, responsive image frames and reduced-motion-aware GSAP entrance. No changes to tenant records, publishing, marketing or administration logic. No automated tests or Module 19 work. Visual verification remains pending.

## AWS Phase 01 — local deployment preparation complete

The clean main checkout at 6e29435 had development Compose and environment examples only. Added two multi-stage Dockerfiles, docker-compose.prod.yml, .dockerignore, .env.production.example and [AWS deployment notes](docs/AWS_DEPLOYMENT.md). Hardened Git exclusions, enabled standalone Next.js packaging and production-only API container binding, corrected chart typing and declared optional pnpm install-script policy.

Both Compose configurations validated. The host Nest build and Linux AMD64 image builds for pharmora-api:phase01 and pharmora-web:phase01 passed. The isolated web server started. Native libraries loaded and OCR, PDFium and QR assets were present. No application test cases were generated or run. No production database, AWS resource, live deployment, commit or push. No Module 19 work.

Ready for Phase 02 repository preparation. The origin remote already points at GitHub. Local checks found no obvious tracked credentials. Hosting controls and a full secret audit remain unverified. Before rollout, supply protected runtime settings, rebuild for the final HTTPS origin and verify the proxy, rate limits, services and backups in an authorized environment. Phase 02 has not started.

## AWS Phase 03 — Amplify frontend preparation

Local preparation complete. See [Amplify deployment guide](docs/AWS_AMPLIFY_DEPLOYMENT.md). Added root amplify.yml, a custom Next 16 standalone Hosting adapter, sanitized branch variable example, Turbo build environment handling, ignored output paths and a Lightsail API/Redis-only Compose variant. Existing Docker and development routes remain available.

Frontend typecheck, YAML parsing, Linux Node 24 frozen install and production SSR build passed with synthetic configuration. Compute size was 39,741,354 bytes. The packaged server started offline as non-root on a read-only filesystem. Compose resolved only redis and api. No automated test cases, AWS deployment, production database access, commit or push.

Release pending assigned HTTPS origins, backend provisioning, AWS custom bundle acceptance, live proxy/session and dynamic route verification, and a verified large-file route. Hosting compute's 5.72 MB response ceiling is below the 10 MiB document allowance. Module 19 remains untouched.

## Amplify frontend-only staging fix

Added explicit PHARMORA_DEPLOY_MODE=frontend-only-staging, disabled the backend rewrite and dynamic sitemap fetch in that mode, and added localized unavailable pages and API 503 responses. Connected Amplify builds still require a distinct HTTPS backend origin and platform route digest. The Gen 3 wrapper now uses the official Next.js adapter 1.1.1 with apps/web/.amplify output. Classic Hosting retains amplify.yml and its separate artifact. See docs/AWS_AMPLIFY_DEPLOYMENT.md for exact console settings.

Linux Node 24 staging typecheck and both production builds passed without a backend URL or route digest. Gen 3 produced deployment-manifest.json with Next 16.5.3 and Proxy. AWS runtime, live navigation and future Lightsail connectivity remain unverified. No automated tests or AWS changes.

## AWS staging database isolation

APP_ENV now selects the validated database independently of runtime security. Staging requires NODE_ENV=production and pharmora_staging, with matching Atlas URI path when present. Existing BullMQ registrations derive pharmora-pharmora_staging from the validated database. Cloudinary paths follow APP_ENV. Existing development, isolated test and production defaults remain supported. See docs/AWS_AMPLIFY_DEPLOYMENT.md for the separate staging Compose project, credentials and volume settings.

API TypeScript and production compilation passed. Production Compose and Lightsail staging/production configuration rendered successfully with example settings. Staging resolved secure cookies and a separate Redis volume. No services started, databases accessed, automated tests run or deployment performed. Live permissions and connectivity remain unverified.

## Interaction and public media update

Landing motion, shared interactions, draft About sections and gallery, owner-reviewed media and public directories updated locally. Optional theme fields and licence holder consent use existing collections. Verification deferred by request, including privacy checks and publication rollback. No deployment or database operations.

Shared client sites and Studio now use the supplied directory illustrations after approved imagery, with localized Contact Us actions sourced from public profile fields. Verification deferred by request.

Owner profile contact settings now share the website’s versioned WhatsApp approval. Navigation uses a shared four-direction GSAP curtain with route and Studio readiness signals. Verification deferred by request.

Credential media and circular navigation — owner uploads, portrait cropping, licence masks and authenticated Studio refresh. New credential image approvals are referenced by publication versions. Revocation and replacement invalidate prior derivatives. Verification deferred by request.

Plum & Lavender theme — platform defaults, PWA and local email assets updated. Landing uses pharmahero.png. Navigation reveals only the incoming page with a 640 ms click-origin swash. Hosted EmailJS templates remain external. Formal verification deferred by request.

## Module 11 | Smart Import repair

Reproduced the matching ten-medicine workbook failure locally. ExcelJS failed reading sheets with prefixed SpreadsheetML. Normalizing the namespace yielded one header and ten data rows. Separate strength and quantity units now map. Selling Price stays unmapped. Added five sample XLSX downloads, source rows, stage and count tracking, job and row reports, localized review feedback and zero-applied retry. Manual approval and transactional application remain separate.

API and web typechecks, scoped ESLint and both production builds passed. The CREATE sample round-tripped through extraction and mapping. Local Redis returned PONG. No automated suites, live databases, inventory writes, AWS changes, commits or deployments. End-to-end worker, browser, OCR, other sample modes and persistence checks remain pending. See [Smart Import repair](docs/SMART_IMPORT_FIX.md) for evidence, file list, verification and release commands. Module 19 untouched.

## Public display, credential media and dashboard follow-up

The owner verified 10 active, in-stock medicines with zero invalid rows and opening stock applied. No records were re-imported or changed by the assistant. Persistence and manual approval are unchanged. Added owner-scoped visibility management, bulk selection, shared inventory state, mode-specific guides and blank templates, and application confirmations. Public medicine data uses live visibility on published sites. New credential derivatives require consent, a current approved record and publishing. Added image selection during creation and edit management with private previews, hold actions, confirmed-success feedback, scoped underline navigation and favicon refresh.

API and web typechecks, scoped ESLint and both production builds passed in the current working tree. Source inspection confirmed private no-store responses, approved public projection, Cloudinary staging and replacement, and existing plum PNGs. No automated suites or live database, Cloudinary, browser or AWS operations. Manual checks remain for consent, upload failures, credential snapshots, tenant boundaries, simultaneous visibility edits, public search, device interactions and icon caching. No migration or new environment variables. No commit, push, publication or Module 19 work.

See [visibility and release inventory](docs/PUBLIC_DISPLAY_VISIBILITY.md), [credential images](docs/LICENCE_AND_PHARMACIST_IMAGES.md), [Smart Import](docs/SMART_IMPORT_FIX.md) and [UI actions](docs/UI_ANIMATION_SYSTEM.md).

## Public website redesign

Implemented owner and platform navigation refinements, credential visibility status, four public pages, About credential cards and swipeable medicine rows. Both typechecks, scoped ESLint and production builds passed. Fictional About and Medicines data fit the six requested widths. Admin screens, real device gestures and tenant image publication remain unverified. No automated tests, database writes, deployment or Module 19 work. See [the report](docs/PUBLIC_WEBSITE_REDESIGN.md).

## Credential and medicine follow-up

The development site was published before both approved uploads. The owner preview projection returned both images. The live projection excluded both, and the candidate approval set returned two decodable WebPs. The owner must publish updates once. Added visibility states, eligible snapshot selection, public tab refresh, revised About and medicine packaging. No live publication, data changes, deployment or automated suites. See [local evidence and outstanding verification](docs/PUBLIC_WEBSITE_REDESIGN.md#credential-and-medicine-follow-up).

## Mobile responsiveness upgrade

Updated the frontend directory cards, navigation drawers, mobile controls, record sheets, workspace layouts, Smart Import review and Website Preview. See [the implementation report](docs/MOBILE_RESPONSIVENESS.md) for file inventory, manual release commands and coverage. TypeScript, changed-source ESLint and production build passed. Browser inspection sampled all 13 requested widths with fictional data. Physical devices, full role workflows, approved tenant media and all theme combinations remain unverified. No automated suites, backend changes, deployment or Module 19 work in this task.

## Admin UX and animation refinement

Owner and Super Admin navigation now use persistent shells and local motion. Owner workflows simplify medicine and batch entry, record visibility, imports, readiness and publishing. See [the implementation report](docs/ADMIN_UX.md) for click comparisons, safeguards and limitations. Both builds, type checks and changed-file lint passed. Tests and live verification remain pending. Deploy the scoped website choices API on Lightsail before the Amplify frontend. No migration or environment changes are required. Local changes remain undeployed.

## Landing footer refresh

Updated apps/web/app/page.tsx and apps/web/app/landing/style.css with a local SVG storefront, themed gradient, grouped navigation and a back-to-top link. Preserved the curtain reveal and existing destinations. Web typecheck, scoped ESLint and production build passed. Manually inspected English at 320 and 1280 px in dark mode and 1440 px in light mode. Hindi rendering and physical devices remain unchecked. No automated tests or deployment.
