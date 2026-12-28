# Module 13 — Pharmora QR Studio

**Implemented in source. Verification deferred.**

## Workflow

Owners open QR Studio at `/[identifier]/admin/qr` through the sidebar or dashboard shortcut. The editor shows the pharmacy name, approved logo when available, publication state and canonical URL. Owners can copy the URL, adjust settings, review the QR and poster, download current artwork or print the PDF. Saving preferences is separate from exporting. The editor supports dark mode, keyboard controls and reduced motion.

The destination is the configured public frontend origin (`FRONTEND_URL` from the server security configuration) plus the current validated pharmacy slug. Keep this aligned with the Next.js public application URL. A local development origin produces local links. No tracking redirects, admin routes, credentials or arbitrary destination inputs are used. Previous addresses continue to use the [Module 12 alias and publication rules](MODULE_12_REPORT.md).

## Artwork and templates

- Clinical Premium uses a royal blue header and white paper.
- Minimal Professional uses black typography, white space and a thin divider.
- Pharmacy Branded uses the current published primary and accent colours with contrasting header text. Unpublished Studio edits do not affect it.
- Selecting a template resets QR colours to a dark foreground and white background. Customize six-digit hex colours, square output size (1024, 1536, 2048 or 3072 pixels), centered or side-by-side layout, top or bottom logo, English or Hindi instructions, no border or single or double lines, and regular or bold headings.
- The local qrcode renderer uses error correction H, a quiet zone of at least five modules and square cells. Raster modules are aligned to whole pixels. QR backgrounds require relative luminance of at least 0.75 and at least 7 to 1 contrast against the dark foreground. Logos are always outside the symbol.
- PNG and SVG downloads are standalone QR artwork. A4 PDF uses a 2480 × 3508 raster poster at approximately 300 dpi with the pharmacy name, approved logo if available, public URL, business phone, business email and scan instruction. The English instruction reads “Scan to view pharmacy information and medicine availability.” Hindi uses local Devanagari fonts. The lower-resolution preview uses the same layout renderer.

## API and storage

Owner endpoints use `/api/v1/pharmacies/:adminCode/qr` on the existing origin. NestJS applies authenticated session, active membership, active tenant and pharmacy, owner role and mutation origin checks. Requests use strict Zod schemas with Swagger metadata. Render requests include a server-issued state fingerprint and validated preferences.

| Method | Suffix | Result |
| --- | --- | --- |
| GET | root | Settings, revision, eligibility, public identity and state fingerprint |
| PUT | root | Save preferences with expected revision and audit event |
| POST | /preview | Generate private QR SVG and poster PNG previews |
| POST | /download/png | High-resolution QR PNG |
| POST | /download/svg | Vector QR SVG |
| POST | /download/pdf | Printable A4 poster |

Generation checks publication eligibility and state before and after rendering. Only a PUBLISHED website with an effective publication date and valid current version scoped to the same tenant, website and pharmacy qualifies. Draft and unpublished sites can prepare settings only. Suspended sites cannot save or generate. The published Studio logo takes precedence over the approved profile thumbnail. The renderer accepts only attached, public-safe WebP thumbnails and never returns Cloudinary keys or original documents. Without an approved logo the poster uses the pharmacy name.

The existing websites collection gains optional embedded qrPreferences and a qrRevision counter. The unique tenant and pharmacy relationship is reused. Preferences do not advance publication state or change the Studio draft. Saves write QR_SETTINGS_SAVED to existing audit logs. No new collection, index, file store or hosted QR service is required. The public renderer now selects publicationRevision for its existing final eligibility comparison.

## Created files

- `apps/api/src/qr/module.ts`
- `apps/api/src/qr/render.ts`
- `apps/api/src/qr/rules.ts`
- `packages/types/qr.d.ts`
- `apps/web/app/[identifier]/admin/qr/page.tsx`
- `docs/MODULE_13_REPORT.md`

## Modified files

- `apps/api/src/main.ts`
- `apps/api/src/websites/schema.ts`
- `apps/api/src/websites/service.ts`
- `apps/api/src/dashboard/service.ts`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/[identifier]/admin/page.tsx`
- `apps/api/package.json`
- `pnpm-lock.yaml`
- `PROJECT_STATUS.md`

## Remaining limitations and deferred verification

Local dependencies were installed and source formatted. No test cases were generated or run. Lint, type checking, builds, authorization and lifecycle checks, browser rendering, QR decoding on devices, native canvas and font loading, Hindi shaping, long-name layout, PDF dimensions and physical print quality remain unverified. Browser printing depends on inline PDF support. Download the A4 PDF when the print dialog is unavailable. Existing downloaded posters cannot be recalled and printed contact details do not update automatically. The website behind the QR remains subject to publication and alias rules.

No public deployment, live publication, scan analytics or application-wide localization work was performed. Analytics remain reserved for Module 17.

