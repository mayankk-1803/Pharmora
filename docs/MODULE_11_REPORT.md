# Module 11 — Pharmora Smart Import

**Implemented in source. Verification deferred.**

## Owner workflow

Open Smart Import at `/[identifier]/admin/imports` using the six-digit admin code. The existing workspace session and NestJS guards require an active pharmacy owner. No new pharmacist privileges are granted. The approving owner must initiate application. The worker checks active user, membership, role, pharmacy and tenant again.

Choose an import mode, download a blank template if needed, and drop or select a file. The wizard shows job progress, source cells, OCR confidence where available, automatic column matches, editable fields, duplicates, invalid rows and proposed changes. Correct or exclude rows before approval. Remapping rebuilds every row from the original cells and clears exclusions. Approval freezes the revision. Apply is a separate action. Cancel is available until application starts.

| Mode | Behaviour |
| --- | --- |
| CREATE | Create one new private catalogue and inventory entry per row. A batch number enables tracking permanently. Positive quantities post opening stock. |
| UPDATE | Update existing catalogue details. Blank fields preserve existing data. Product identity and pack changes are blocked. Unmap prices, stock and batch columns. |
| ADD | Add to untracked inventory or a specific existing batch. No replacement of balances. |
| BATCH | Create a new batch on an existing tracked item, optionally with opening stock. |
| RECONCILE | Confirm the target physical count separately. Post only the difference as an adjustment. Damaged and quarantined units remain protected. |

Existing inventory must be private before import. Use the existing Inventory visibility controls after reviewing changes. Existing medicines match by exact SKU or unambiguous normalized name. Correct ambiguous matches before approval. Use one target per import row. To open multiple batches on a new product, create it first and import additional batches in BATCH mode.

## Input and OCR

- Upload a single file up to 5 MB, 100 data rows and 40 columns. Use one visible worksheet with a header row or a UTF-8 CSV with comma, semicolon or tab separation. Plain Excel and CSV exports from billing systems use the same mapping workflow. No billing system connection is needed.
- ExcelJS reads a bounded, repacked XML-only workbook. The importer rejects unsupported workbook objects, macros, external relationships, formulas and unsafe text. Use values only and preserve identifiers with leading zeroes as text. CSV and extracted table size limits also apply. Split large exports into smaller files.
- JPEG, PNG and WebP photographs and supported unencrypted PDFs of one to five pages use local Tesseract.js with bundled English language data. PDFium renders scanned pages. Sharp handles orientation metadata, grayscale conversion, contrast and sharpening. Word positions and separators suggest cells. Line confidence estimates recognition quality only. Tables with merged cells, repeated headers, skew, handwriting or inconsistent spacing may require correction, exclusion or conversion to a template. No OCR result is applied without review.
- Enter medicine name or brand, generic or structured composition, manufacturer, category, form, packaging and base unit. Supply one ingredient | strength | unit per line or a single generic and strength. Map SKU, batch number, expiry, receipt date, quantity, strip and box sizes, and entered unit as applicable. Quantity defaults to base units. Strip size means units per strip. Box size means strips per box or base units without strips.
- Use YYYY-MM or YYYY-MM-DD expiry and YYYY-MM-DD receipt. Receipt defaults to the current India date. Expired stock requires separate inventory handling. New inventory and batches accept INR per base unit for MRP, purchase, PTR and PTC, stored in integer paise. Brand, PTR and PTC are optional additions to the existing private catalogue and price fields. No new public projection fields.

## Owner API

Same-origin requests under `/api/v1/pharmacies/:adminCode/imports` use existing cookie authentication and origin protections. Request DTOs use strict Zod parsing with Swagger metadata.

| Method | Suffix | Purpose |
| --- | --- | --- |
| POST | /upload/:mode | Stage one multipart file and schedule extraction |
| GET | root | Paginated history with page and limit |
| GET | /template/:format | Blank xlsx or csv template |
| GET | /:id | Status, progress, revision and counts |
| GET | /:id/preview | Source cells, mapping, errors and proposals |
| PATCH | /:id/mapping | Replace zero-based source column mapping |
| PATCH | /:id/rows/:number | Replace values and exclusion flag of a one-based data row |
| POST | /:id/approve | Confirm reviewed revision and reconciliation flag |
| POST | /:id/apply | Start application of the approved revision |
| POST | /:id/cancel | Cancel eligible job and discard staging |
| GET | /:id/report | CSV validation and application issues with resolution status |

Mutations after upload require a current revision. History and error reports remain available after staging is removed. Reports use data-row numbers starting at one, excluding the header.

## Storage, execution and recovery

The existing Atlas connection and configured database are reused. The new timestamped models are registered with Store for index creation on application initialization.

- `inventory_imports` stores tenantId, pharmacyId, uploadedBy, approvedBy, fileType, importMode, status, revision, progress, totalRows, validRows, invalidRows, processedRows, applied, failure and a file digest claim. Indexes support scoped chronological history, status and update time recovery, and partial unique scoped digest claims.
- `import_errors` stores tenant, pharmacy, importId, rowNumber, field, errorMessage and resolutionStatus. A compound unique index keeps the latest issue per scoped import row.
- `inventory_import_staging` stores the private source and serialized review under a unique scoped import key. Source bytes are removed after successful extraction and validation. Cancel and terminal processing remove staging. A 24-hour TTL and expiry checks bound abandoned drafts. MongoDB TTL deletion is asynchronous.

The database-prefixed BullMQ smart-import queue uses the existing private Redis connection. Tasks carry scope, import ID and revision. The worker processes one job at a time per instance. Three attempts use exponential backoff for unexpected failures. A periodic recovery scan requeues stale active jobs and expires abandoned reviews. Redis contains no uploaded sheets or OCR text.

Normal flow follows UPLOADED → PROCESSING → REVIEW_REQUIRED → APPROVED → APPLYING → COMPLETED. Corrections return to PROCESSING. Other outcomes are CANCELLED, FAILED and PARTIALLY_COMPLETED. The worker revalidates each proposed change against the current catalogue, batch, expiry and stock snapshot. Each accepted row shares a transaction across existing inventory services, stock ledger, audits and progress checkpoint. Stable movement keys use import ID and data-row number. Processing resumes from committed progress. Successful rows remain committed after a later failure. Review the error report and stock history before importing only outstanding rows. Identical file bytes are blocked while active or after any successful application. Re-exporting with changed bytes creates a distinct intent, so owners must still review proposed additions.

## Created files

- `packages/types/imports.d.ts`
- `apps/api/src/imports/schema.ts`
- `apps/api/src/imports/module.ts`
- `apps/api/src/imports/planner.ts`
- `apps/api/src/imports/extract.ts`
- `apps/api/src/imports/mapping.ts`
- `apps/api/src/imports/service.ts`
- `apps/api/src/imports/worker.ts`
- `apps/web/app/[identifier]/admin/imports/page.tsx`
- `apps/web/app/[identifier]/admin/imports/review.tsx`
- `docs/MODULE_11_REPORT.md`

## Modified files

- `packages/types/inventory.d.ts`
- `apps/api/src/auth/store.ts`
- `apps/api/src/dashboard/service.ts`
- `apps/api/src/main.ts`
- `apps/api/src/inventory/service.ts`
- `apps/api/src/inventory/schema.ts`
- `apps/api/src/inventory/rules.ts`
- `apps/api/src/inventory/queries.ts`
- `apps/web/app/[identifier]/admin/sections.ts`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/[identifier]/admin/inventory/details.tsx`
- `apps/web/app/[identifier]/admin/inventory/editor.tsx`
- `apps/api/package.json`
- `pnpm-lock.yaml`
- `docs/INVENTORY.md`
- `PROJECT_STATUS.md`

## Deferred verification

Dependencies were installed and source was formatted. No test cases were generated or run. Lint, type checking, builds, application startup, browser accessibility, file parsing, OCR accuracy, authorization, queue recovery, Atlas transactions, retention, ledger behaviour and regression verification remain deferred. No database operation or public deployment was initiated for this implementation. Module 12 has not started.

