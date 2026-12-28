# Module 14 — Hindi & English Localization

**Implemented in source · Verification deferred**

## Language selection

The Next.js App Router uses next-intl through the web configuration and root layout. The request configuration accepts Hindi (`hi`) and defaults to English (`en`). The English | हिंदी buttons expose the selection with aria-pressed. They set the site-wide `pharmora-language` cookie for one year with SameSite=Lax and Secure on HTTPS, then refresh the App Router. The preference belongs to the browser and applies across pharmacies. It carries no authorization information.

The HTML language and client provider share the request locale. Public slugs, admin identifiers, redirects, API paths and QR destinations remain unchanged. No language-prefixed routes or new endpoints were added.

## Dictionaries and formatting

The flat en.json and hi.json files share message IDs. Request configuration overlays Hindi entries on English defaults. The lookup helper maps normalized interface labels, known diagnostics and status tokens to IDs. When changing English copy, update both dictionaries and the corresponding call site. Unknown labels fall back to their source. Server components can use getCopy and synchronous components use useCopy.

useIndia uses Intl with en-IN or hi-IN, Indian currency, Asia/Kolkata dates and times, opening hours and relative timestamps. Display formatting leaves stored values and identifiers intact. Hindi styles use the existing Noto Sans Devanagari alongside Inter, Plus Jakarta Sans and JetBrains Mono.

## Interface coverage

- Marketing, legal pages, authentication, verification, password recovery and onboarding.
- Dashboard, navigation, profile, drug licences, pharmacists, inventory and compliance labels and guidance. Scoring and recommendations still come from the existing rules.
- Website Studio, disclosure controls, Smart Import and OCR review, publishing and QR Studio. Poster language remains an independent owner selection using the existing renderer and fonts.
- Home, Medicines, Drug licence, Pharmacist, About and Contact, including search, availability, hours and disclaimers.
- Shared controls, dialogs, validation, errors, loading, empty and success states.

## Optional content and disclosure

- Pharmacy profile `descriptionHi` follows the same aboutVersion approval as the English description.
- Website display settings accept `servicesHi` and `facilitiesHi`. Owners should keep lines aligned with the English lists. The server limits the Hindi lists to the corresponding English list lengths.
- Theme design accepts `headingHi`, `descriptionHi`, `footerNote` and `footerNoteHi`. Studio drafts stay separate from the published design until publication.
- Existing records can omit the additions. Missing Hindi content falls back to English. No migration, new collection or bulk data rewrite is required. Existing owner authorization, disclosure and media access paths remain in use.

## Remaining limitations and deferred work

Medicine names, brands, generic names, compositions, registration and licence identifiers, owner-entered legal text and source document values remain in their original language. Both EmailJS templates are unchanged. Some metadata, technical import details, compound server messages and unmapped diagnostics can remain in English. No automatic translation service was added.

No tests were generated or run. Lint, type checking, builds, runtime translation coverage, keyboard and responsive layout review, cookie persistence, India formatting, disclosure and publication behavior, and QR poster rendering remain deferred. No deployment or Module 15 work was performed.

## Created files

- `apps/web/i18n/copy.ts`
- `apps/web/i18n/en.json`
- `apps/web/i18n/hi.json`
- `apps/web/i18n/language.tsx`
- `apps/web/i18n/lookup.ts`
- `apps/web/i18n/request.ts`
- `apps/web/i18n/server.ts`
- `docs/MODULE_14_REPORT.md`

## Modified files

- `PROJECT_STATUS.md`
- `apps/api/src/management/profile.ts`
- `apps/api/src/pharmacies/schema.ts`
- `apps/api/src/themes/design.ts`
- `apps/api/src/themes/schema.ts`
- `apps/api/src/websites/display.ts`
- `apps/api/src/websites/schema.ts`
- `apps/api/src/websites/service.ts`
- `apps/web/app/(auth)/form.tsx`
- `apps/web/app/(auth)/layout.tsx`
- `apps/web/app/(auth)/protected.tsx`
- `apps/web/app/[identifier]/_site/components.tsx`
- `apps/web/app/[identifier]/_site/public.tsx`
- `apps/web/app/[identifier]/_site/renderer.tsx`
- `apps/web/app/[identifier]/admin/[section]/page.tsx`
- `apps/web/app/[identifier]/admin/appearance/customize.tsx`
- `apps/web/app/[identifier]/admin/appearance/page.tsx`
- `apps/web/app/[identifier]/admin/compliance/page.tsx`
- `apps/web/app/[identifier]/admin/compliance/panels.tsx`
- `apps/web/app/[identifier]/admin/controls.tsx`
- `apps/web/app/[identifier]/admin/imports/page.tsx`
- `apps/web/app/[identifier]/admin/imports/review.tsx`
- `apps/web/app/[identifier]/admin/inventory/details.tsx`
- `apps/web/app/[identifier]/admin/inventory/editor.tsx`
- `apps/web/app/[identifier]/admin/inventory/page.tsx`
- `apps/web/app/[identifier]/admin/page.tsx`
- `apps/web/app/[identifier]/admin/profile/page.tsx`
- `apps/web/app/[identifier]/admin/publishing/page.tsx`
- `apps/web/app/[identifier]/admin/publishing/review.tsx`
- `apps/web/app/[identifier]/admin/qr/page.tsx`
- `apps/web/app/[identifier]/admin/records.tsx`
- `apps/web/app/[identifier]/admin/uploads.tsx`
- `apps/web/app/[identifier]/admin/use-editor.ts`
- `apps/web/app/[identifier]/admin/website-preview/display.tsx`
- `apps/web/app/[identifier]/admin/website-preview/page.tsx`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/[identifier]/error.tsx`
- `apps/web/app/[identifier]/not-found.tsx`
- `apps/web/app/error.tsx`
- `apps/web/app/globals.css`
- `apps/web/app/landing/content.ts`
- `apps/web/app/landing/demo.tsx`
- `apps/web/app/landing/document.tsx`
- `apps/web/app/landing/interactions.tsx`
- `apps/web/app/landing/style.css`
- `apps/web/app/layout.tsx`
- `apps/web/app/onboarding/fields.tsx`
- `apps/web/app/onboarding/wizard.tsx`
- `apps/web/app/page.tsx`
- `apps/web/app/privacy/page.tsx`
- `apps/web/app/private.tsx`
- `apps/web/app/terms/page.tsx`
- `apps/web/next.config.ts`
- `apps/web/package.json`
- `packages/types/studio.d.ts`
- `packages/types/website.d.ts`
- `pnpm-lock.yaml`

