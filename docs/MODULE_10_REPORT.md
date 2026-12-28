# Module 10 — Pharmora Website Studio

Implemented in source. Verification deferred.

## Owner workflow

Open Website Studio at `/[identifier]/admin/appearance` using the six-digit pharmacy admin code. The left panel changes the private Module 08 renderer immediately. Choose Home, Medicines, Drug licences, Pharmacists, About or Contact. Switch between 1152 px desktop, 768 px tablet and 390 px mobile. Turn off Fit width for actual size or use Full preview for the current browser width.

Clinical Premium is the royal blue default. Hospital Professional uses navy, slate and compact lists. Modern Teal uses teal on white and rounded cards. Wellness Green uses emerald, soft green and Georgia headings. Selecting a preset keeps the current images and hero text. Reset to default replaces the entire saved draft with the selected preset after confirmation.

Controls cover the palette, heading and body fonts and sizes, desktop header and navigation, sticky positioning, logo, homepage hero, card corners, spacing, global page width, medicine grid or list, homepage order, optional blocks and footer. Credentials and contact remain in the order. Existing approval rules determine which records are available. See [public website disclosure settings](PUBLIC_WEBSITES.md).

Save draft persists the current revision. The separate owner preview at `/[identifier]/admin/website-preview` reads saved changes. Unsaved edits live only in the editor. A stale write returns HTTP 409 without overwriting another session. Copy any edits you want to keep before loading the latest version. There is no automatic merge or revision history.

## Owner API

All routes use `/api/v1/pharmacies/:adminCode/theme` on the same origin. The existing session, active pharmacy, tenant, membership and owner guards apply. Mutations use the existing origin and X-Pharmora checks.

| Method | Suffix | Purpose |
| --- | --- | --- |
| GET | /presets | Four complete designs |
| GET | root | Current design, revision and private preview images |
| PUT | /draft | Replace with a validated design and expected revision |
| PUT | /reset | Restore the named preset with expected revision |
| POST | /images/:slot | Stage multipart file for logo or heroImage |

Strict Zod request schemas supply Swagger request bodies. Only bounded values, allowlisted choices, six-digit hex colours, plain copy and scoped image IDs are accepted. The renderer selects contrasting text for configurable surfaces. Footer text needs a 4.5 to 1 ratio. Dark mode retains a system dark canvas.

## Persistence and boundaries

The existing themes collection retains tenantId, pharmacyId, its unique index and legacy public fields. The optional draft subdocument contains the preset, colours, typography, header, hero, image references, page and directory layouts, section flags and ordering, and footer. Existing timestamps provide updatedAt. Writes set updatedBy and increment draftRevision. A missing revision starts at zero. Legacy values populate the initial editor where compatible. No migration is required.

The linked website supplies themeId. A scoped revision comparison, media attachment changes and THEME_DRAFT_SAVED or THEME_DRAFT_RESET audit event share a MongoDB transaction. Audit fields identify changed keys without storing copy or image content. The public website service continues to select only its existing fields. No slug, website status, publication date, profile logo or disclosure approval is changed.

Authenticated Cloudinary uploads use separate theme media records and sanitized WebP previews. Only PNG, JPEG and WebP up to 5 MB are accepted. The existing image processor caps output at 640 pixels. Staging expires after 24 hours. The media sweep handles abandoned uploads and replaced draft assets. Studio cannot select private documents. Publishing and publication history remain reserved for Module 12.

## Files created

- `packages/types/studio.d.ts`
- `apps/api/src/themes/module.ts`
- `apps/api/src/themes/design.ts`
- `apps/web/app/[identifier]/_site/colors.ts`
- `apps/web/app/[identifier]/admin/appearance/page.tsx`
- `apps/web/app/[identifier]/admin/appearance/customize.tsx`
- `docs/MODULE_10_REPORT.md`

## Files modified

- `apps/api/src/themes/schema.ts`
- `apps/api/src/main.ts`
- `apps/api/src/media/module.ts`
- `apps/api/src/dashboard/service.ts`
- `apps/web/app/[identifier]/_site/renderer.tsx`
- `apps/web/app/[identifier]/_site/components.tsx`
- `apps/web/app/[identifier]/_site/website.module.css`
- `apps/web/app/[identifier]/admin/page.tsx`
- `apps/web/app/[identifier]/admin/sections.ts`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/[identifier]/admin/website-preview/page.tsx`
- `PROJECT_STATUS.md`
- `docs/PUBLIC_WEBSITES.md`

## Deferred verification

Only source implementation and formatting were performed. No tests were generated or executed. Lint, type checking, builds, browser and accessibility review, authorization and disclosure review, MongoDB transaction and legacy compatibility verification, Cloudinary lifecycle verification and published-site isolation remain pending. Live integrations require the designated isolated environment. No public deployment or Module 11 work.

