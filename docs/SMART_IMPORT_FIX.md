# Module 11 | Smart Import repair

## Amplify upload rejection and import recovery

The supplied AWS log identifies a 5,260-byte multipart CREATE request blocked at CloudFront by AWSManagedRulesCommonRuleSet / CrossSiteScripting_BODY when XML matched the XSS inspection. This occurs before Nest or ExcelJS. The historical parser investigation below concerns a separate stage.

The [direct upload flow](ARCHITECTURE.md) accepts XLSX, UTF-8 CSV, JPEG, PNG, WebP and scanned PDF. Keep the 5 MiB, 100-row, five-page and 24-hour staging limits. Nest checks actual size and file signature and computes SHA-256. The job and staging intentId are committed together. BullMQ receives scoped identifiers only. The authorized worker downloads the private source, compares its hash, then uses bounded workbook extraction, CSV or OCR, mapping and validation. Legacy staged buffers remain readable. Review persistence, cancellation and failure release the temporary source. The 24-hour cleanup deadline also covers abandoned jobs.

A scoped sourceHash index supports lookup alongside legacy claims. The unique claim protects concurrent submissions. Uploading identical bytes opens the existing processing, review, approved or applying job, or shows the prior result. Expired pre-application jobs release their claim with a revision check. Cancelled and zero-applied failed jobs permit a fresh upload. Partial results retain their claim. Check the report and stock history and submit only outstanding rows. History stays intact.

For a completed ADD or RECONCILE in the same mode, a separate user confirmation sends repeatOf on a fresh intent and reuploads the selected file. Only the latest completed matching job can have a new active successor. Each new job requires review and approval and uses independent import ID and row movement keys. Changing file bytes changes the hash. Existing medicine, batch, snapshot and stock validation still applies.

## Evidence and scope

The local Downloads folder contained Pharmora_Sample_10_Medicines.xlsx and a 26-byte import-errors.csv containing only Row,Field,Error,Resolution. The pre-change compiled extractor rejected that workbook with its generic unreadable-document error. Its Open XML parts use the standard SpreadsheetML namespace with x: element prefixes, including x:workbook and x:worksheet. ExcelJS expects unprefixed element names. After normalization, the same file yielded the Opening Stock header and ten medicines on rows 2–11. This reproduces an extraction failure before review. No server trace, historical job ID or live database was available to tie it conclusively to a particular upload.

Two further issues were independent. Numeric Strength needs its separate Strength Unit, and Quantity Unit was not recognized. Both now map. Selling Price remains explicitly unmapped. No supported price has an established equivalent meaning. Purchase Price maps to purchase. All ten June 2028 expiries were in the future on the local app date of 30 December 2026. Real records must use verified batch information.

The old worker saved a job failure on the import, while CSV read only the row error collection. Extraction produced no rows. The new report includes job failures, open validation and failed application rows, or a fallback summary. Old imports cannot recover discarded diagnostics. Upload rejections before an import exists have no reference or CSV.

## Implementation and files

- apps/api/src/imports/extract.ts normalizes declared SpreadsheetML prefixes before XML safety and dimension checks, preserves source row numbers, skips blank lines and handles Excel dates including month-only formats. Existing ZIP inflation limits, formula and embedded-object restrictions remain. Provide one visible sheet with the header first, at most 100 data rows, 40 columns and 600 characters per cell. Blank worksheet rows still count toward physical limits.
- apps/api/src/imports/mapping.ts and planner.ts support split numeric strength and unit, Quantity Unit, Opening Stock and month/year expiry text. Existing INR-to-paise conversion, pack conversion, batch, eligibility, private visibility and expiry checks remain. Use ISO dates or real Excel date cells. Avoid ambiguous regional text dates and unformatted serial numbers.
- apps/api/src/imports/schema.ts, worker.ts and service.ts store stage and counters, keep source positions and restrict invalid-value excerpts to short numeric/date-like strings on selected fields. CSV includes reference, stage, field, expected format or guide, reason, resolution and counts. Validation counts are provisional until review. Application counts cover checkpointed rows only. Job failures can have zero failed rows. Unknown worker exceptions use safe guidance after retries. No raw exception is included.
- apps/api/src/imports/module.ts and new template.ts provide GET /api/v1/pharmacies/{adminCode}/imports/template/xlsx?mode=CREATE and the other modes. Blank XLSX and CSV routes remain. Downloads only construct files in memory.
- packages/types/imports.d.ts shares the detail contract. apps/web/app/[identifier]/admin/imports/page.tsx and review.tsx show stages, reference, counters, unmapped columns, expandable diagnostics and a fresh upload action for failures with zero applied rows. Existing approval and separate apply controls, motion, notification and theme components remain. apps/web/i18n/en.json and hi.json supply interface copy. CSV and workbook schema names stay in English.
- docs/SMART_IMPORT_FIX.md and PROJECT_STATUS.md record the investigation and checks.

## Sample workbooks

Each single-sheet workbook contains ten fictional SAMPLE SKUs, a frozen header, plum starred example requirements, lavender optional or conditional fields and replacement instructions in the sheet tab and print header. Replace all sample data. All modes include sku and name. Existing targets require an exact SKU or unique name and matching private records. The samples for subsequent modes refer to the CREATE examples. Do not apply sample data in live environments.

| Mode | Additional columns | Meaning |
| --- | --- | --- |
| CREATE | generic, composition, manufacturer, category, form, packaging, baseUnit, stripSize, boxSize and all BATCH columns | A number enables tracking and requires expiry. Without tracking omit number, expiry and received. Quantity defaults to zero. |
| UPDATE | category, packaging | Provide at least one actual change. Identity stays fixed. |
| ADD | number, expiry, quantity, unit | Positive increment. Match an existing batch for tracked inventory. |
| BATCH | number, expiry, quantity, unit, received, mrp, ptr, ptc, purchase | New unique batch on tracked inventory. Receipt defaults to today in India. Prices are INR per base unit. |
| RECONCILE | number, expiry, quantity, unit | Target physical count including zero. Requires confirmation and sufficient eligible stock. |

Other supported mappings include brand, strength and strengthUnit. Combined strength such as 500 mg works without strengthUnit. Composition uses ingredient | strength | unit. Unmap unrelated columns. Unit defaults to the base unit. STRIP and BOX require the configured pack sizes.

## Operations

Multipart field file is sent through the same-origin API. Extension, MIME, signature and nonempty size up to 5 MiB are checked. The worker consumes MongoDB staging bytes with a 24-hour TTL, then replaces source bytes with review data. No shared Docker upload folder is required. The smart-import producer and Nest worker share the DB_NAME-derived pharmora- prefix and private Redis connection. Local Docker showed only pharmora-redis, PING returned PONG and the recent log sample showed no matching errors. There was no local API container log. No evidence required deployment changes. Check the existing proxy body limits including multipart overhead and timeouts on the actual host.

Keep APP_ENV and the selected Atlas database aligned. Maintain separate Compose projects and Redis volumes, HTTPS and existing secrets. Existing retry recovery requeues stale active jobs. Transactional row checkpoints, revision checks, scoped file claims, duplicate identity checks and movement keys remain in place. A changed file can have a different hash. Never resubmit applied rows after a partial result. Review stock history first. No database migration or new dependency is required.

## Manual verification on isolated non-live data

1. Sign in with import permission. Check Hindi and English, keyboard controls, mobile widths and both color schemes. Download all five samples. Check that history and stock have not changed.
2. Upload the matching workbook in CREATE. Check 10 rows, source numbers 2–11, split strength, TABLET quantities, purchase in paise and the unmapped Selling Price warning. Confirm preview and approval alone make no stock changes.
3. With authorized disposable data, apply once. Verify private medicine, batch and ledger counts. Attempt repeated apply and duplicate file upload. Check tenant isolation with a second authorized workspace.
4. Review UPDATE, ADD, BATCH and RECONCILE against matching private data. Check pack conversion, zero reconciliation, expired batches, duplicate batch numbers, negative values, blank rows and invalid dates. Edit or exclude a row, revalidate and approve again.
5. Submit an unreadable workbook or a sheet with formulas. Inspect the job-level CSV and reference. Trigger a row issue and inspect expected format, correction and skipped counts. Change stock after approval and verify conflicts are isolated. Retry only unapplied rows. Check queue recovery and staging expiry.
6. Repeat preview with UTF-8 CSV, printed JPG/PNG/WebP and scanned PDF up to five pages. Check OCR and progress. No automated suites were created or run.

## Manual redeployment

Use the reviewed revision on the existing Lightsail host from the repository root. Keep the existing project name. For staging with the documented project name and an already running Redis service run

~~~sh
docker compose -p pharmora-lightsail-staging --env-file .env.staging -f docker-compose.lightsail.yml config --quiet
docker compose -p pharmora-lightsail-staging --env-file .env.staging -f docker-compose.lightsail.yml up -d --build --no-deps api
docker compose -p pharmora-lightsail-staging --env-file .env.staging -f docker-compose.lightsail.yml ps
~~~

After separate production approval use the existing production project

~~~sh
docker compose --env-file .env.production -f docker-compose.lightsail.yml config --quiet
docker compose --env-file .env.production -f docker-compose.lightsail.yml up -d --build --no-deps api
docker compose --env-file .env.production -f docker-compose.lightsail.yml ps
~~~

The API includes the worker. Verify health and queue operation before switching the frontend. No Redis reset or Nginx change is intended. For the existing Amplify Git-connected branch use its normal push-triggered build or, if automatic builds are disabled, set AMPLIFY_APP_ID, AMPLIFY_BRANCH and AWS_REGION to the intended existing target in the operator shell and run

~~~sh
aws amplify start-job --app-id "$AMPLIFY_APP_ID" --branch-name "$AMPLIFY_BRANCH" --job-type RELEASE --region "$AWS_REGION"
~~~

Use the configured connected backend URL. Frontend-only staging returns 503 for API routes. See AWS_AMPLIFY_DEPLOYMENT.md for the existing Gen 3 build command. Verify same-origin authenticated downloads, upload and polling after deployment. AWS, Atlas, browser flows, worker delivery and inventory writes remain unverified.

## Local verification results

Direct ExcelJS loading of the matching sample threw a TypeError reading sheets. Local extraction after the fix returned 11 lines including the header. A generated CREATE sample round-tripped through the same parser with ten mapped rows. API and web typechecks, changed-file ESLint, API compilation and Next.js production build passed. An earlier frontend-only build attempt correctly rejected the local API_INTERNAL_URL setting. The successful build used the normal connected configuration with NODE_ENV=production. No environment files were modified. The other sample modes were reviewed in source only. Existing local animation helpers and other workspace edits must be accounted for when preparing a clean release.


## Owner verification and dashboard follow-up

The owner manually confirmed 10 imported medicines, all active and in stock, zero invalid rows and opening stock applied. They were private in inventory. This supersedes the original persistence uncertainty for that run. No re-import, replay or database change was performed during this follow-up.

Choose a mode for bilingual instructions and matching CSV, blank XLSX and sample XLSX headers. The blank routes accept mode and blank=1. CREATE creates private stock, UPDATE allows non-identity changes such as category or packaging, ADD increases an existing balance, BATCH creates a unique tracked batch, and RECONCILE posts the difference from a physical count. Manufacturer and composition changes can change identity and are rejected by the planner. Matching, duplicates, approval, prices, units and batch validation remain as documented above.

Apply approved medicines shows the mode, changes and count in an application dialog. An accepted request alone does not produce a completed-import tick. Short operations wait for COMPLETED. Longer operations return to normal status polling. Inspect partial outcomes before making any further changes. For the existing ten, open the completed import and choose Manage public visibility. Check each item before confirming. No file is required. See [public visibility](PUBLIC_DISPLAY_VISIBILITY.md).



## Simplified owner experience

LISTING creates private unconfirmed entries from validated medicine rows. Exclude stock, batch and price fields. CREATE, UPDATE, ADD, BATCH and RECONCILE retain separate meanings. Existing duplicate, review and approval checks still apply. Reusable mapping profiles store column indexes and a save timestamp locally by user, pharmacy, import mode, source label and ordered header digest. Loaded mappings still require review. Source labels are manual selections. No vendor connection, automated reconciliation or sync timestamp is implied. Live synchronization requires licensed API access, representative exports, stable external IDs, a chosen stock authority, conflict policy and replay keys.

## Document reading

Smart Import images and scanned PDFs share compact-image enlargement, EXIF orientation, small-angle deskew, contrast enhancement and the bounded second OCR pass with credential reading. Import keeps the tabular word positions and chooses one pass per page. Mixing passes can duplicate stock rows. Excel and CSV parsing, file limits, broad patient-marker rejection, validation, review, approval and inventory safeguards remain unchanged. Native text scanning is limited to credentials because PDF text alone does not reliably preserve import columns.

POST `pharmacies/:adminCode/:kind/:id/media/:mediaId/suggestions` retains audited owner-only access to eligible saved attachments. It uses the shared credential reader. Both new and saved credential forms fill reliable empty fields and preserve existing answers. See [private credential review](MEDIA_STORAGE.md).

Credential parsing screens for patient-specific labels and identifiers and ignores lines containing general patient or prescription terms. This prevents boilerplate from rejecting the entire credential. Sensitive-data detection is heuristic. Never upload patient records, prescriptions or identity documents.
