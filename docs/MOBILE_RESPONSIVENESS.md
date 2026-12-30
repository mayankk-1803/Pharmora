# Pharmora mobile responsiveness

## Findings and implementation

The pharmacy homepage changed a column flexbox into a row below 40rem. Its photograph, title and separate summary occupied three sibling slots. The title used flex: 1 and had to accommodate a non-shrinking arrow and padding. Inherited wrap-anywhere allowed a one-character minimum text width. Long summaries could therefore force labels into vertical stacks.

The renderer now groups the label and summary in a single flexible column. The arrow stays beside the label. The photo retains its own width, and normal word boundaries apply to titles. A card container at or below 19rem stacks the photograph above the copy. Named storefront queries keep embedded previews independent of the outer dashboard. Existing image sources, selection and approvals remain intact. Long header names use a two-line preview with the full name available inside navigation.

| Area | Implementation and review |
| --- | --- |
| Landing, navigation, footer | Compact header spacing, menu height and safe areas, outside dismissal, scroll lock and link dismissal. Existing keyboard handling and curtain links remain. Reviewed hero, menu, inventory sample and feature layout. Footer and remaining sections have partial visual coverage. |
| Sign-in, registration, recovery, reset and verification | Flexible form widths, wrapping toolbar, input sizing and safe-area spacing. Inspected rendered forms without submitting. Onboarding, invitations, legal and security pages have shared styling only. |
| Pharmacy home, About, Contact | Card fix, header controls and drawer dismissal. Inspected long branding, contact information, hours heading, service layout and credential collections with fictional data. No populated weekly schedule or real approved media. |
| Medicine directory and growing cards | Kept rows, one active index, direction threshold, pointer cancellation, visible details button and outside dismissal. Adjusted search wrapping, controls, badge clearance, long metadata, portrait fit, sheet spacing and navigation. Existing independent body scroll, close handling and focus restoration remain. |
| Owner dashboard and inventory | Drawer resize handling, tablet badge, metric grid, controls, tabs, form sizing and contained tables. Inspected empty inventory, filters, dashboard widgets and unavailable analytics. Populated inventory actions and charts remain unverified. |
| Smart Import and Website Studio | Review table has a 46rem minimum inside a focusable scroll region. Inspected upload guidance. Website Preview observes its available width and initially selects mobile below 1080px. Explicit desktop selection retains contained scrolling. Inspected preview controls. Mapping, approval, theme editing, display preferences and publishing were not exercised. |
| Owner profile, licences, pharmacists, QR, staff, settings, notifications, compliance, analytics and activity | Shared workspace rules for forms, touch targets, narrow grids, tables, dialogs and navigation. Individual workflows and role-specific states remain unverified. |
| Super-admin | Replaced horizontal phone navigation with a native modal drawer using existing curtain links, swipe and desktop collapse. Removed a conflicting horizontal flex rule found during inspection. Updated sorting controls. Inspected pharmacy and user management, stacked records, wide tables and drawer. Overview, websites, compliance rules, audit logs, settings and confirmation flows have shared coverage only. |

## Validation evidence

Manual in-app browser inspection used local production builds at scaled CSS viewport widths with fictional records and isolated local responses. The page and viewport lists describe sampled coverage across iterations. They do not imply every combination was checked. The early preview showed the offline banner because the local fixture lacked a health response. Later previews included a fictional healthy response. No production or real account data was used.

| CSS width | Visually inspected |
| --- | --- |
| 320 | Pharmacy home stacked cards, navigation, medicine rows, Hindi licence sheet, About, Contact, landing, login, registration, recovery, reset, verification, owner and platform samples |
| 360 | Pharmacy home compact cards and header |
| 375 | Pharmacy home and Hindi login |
| 390 | Pharmacy home, landing, About, pharmacist sheet, medicine swipe and details, registration, recovery, reset, verification, owner and platform samples |
| 414 | Pharmacy home, controls and compact cards |
| 430 | Pharmacy home and Contact |
| 480 | Pharmacy home, medicine filters, drawer and outside dismissal |
| 768 | Pharmacy header and hero, landing, About, login and recovery |
| 1024 | Pharmacy home and Contact, registration, landing, owner and platform samples |
| 1280 | Pharmacy home, desktop navigation, hero and three cards |
| 1366 | Pharmacy home, desktop navigation, hero and three cards |
| 1440 | Pharmacy home, desktop navigation, hero and three cards |
| 1920 | Pharmacy home, constrained content and directory columns |

Owner samples include dashboard, Website Preview, Smart Import entry and inventory controls. Platform samples include pharmacies and users. Rebuilt and rechecked the corrected drawer and preview. English and Hindi and both color modes were inspected across samples. The tenant fixture used teal branding. All preset, custom font and long translated copy combinations remain unverified.

### Motion and interaction

- Observed theme switching, menu opening, Escape and backdrop dismissal, platform link dismissal, pointer swipe reveal, medicine expansion, Next, closing back to the list with swipe reset, Hindi credential expansion and selected underlines. Previous was visible. Focus restoration and exact scroll coordinates were not measured.
- Shortened stacked directory flip duration from 660ms to 480ms. Existing mobile entry distances, shaped Hindi runs, grapheme-based typing and reduced-motion paths remain. Reviewed resulting layouts. Did not independently verify every frame of zig-zag, spread/fade, sequential flip, curtain or wipe.
- Button-to-tick, hold-to-done, validation shake, reduced-motion settings, touch gesture arbitration, keyboard occlusion and installed PWA behavior require additional hands-on checks. No physical Android Chrome, mobile Edge or iOS Safari device was available. No service-worker changes.
- Frontend typecheck, changed TypeScript/TSX ESLint, Next production build and Git whitespace checks passed. The build used process-local NODE_ENV=production after Next rejected the inherited development value. No automated suites generated or run.

## Files changed by this task

- `apps/web/app/[identifier]/_site/renderer.tsx`
- `apps/web/app/[identifier]/_site/website.module.css`
- `apps/web/app/[identifier]/_site/directory.module.css`
- `apps/web/app/[identifier]/super-admin/console.tsx`
- `apps/web/app/landing/interactions.tsx`
- `apps/web/app/[identifier]/admin/imports/review.tsx`
- `apps/web/app/globals.css`
- `apps/web/app/effects.css`
- `apps/web/app/(auth)/access.css`
- `apps/web/app/landing/style.css`
- `apps/web/app/[identifier]/admin/website-preview/page.tsx`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/effects.ts`
- `docs/MOBILE_RESPONSIVENESS.md`
- `PROJECT_STATUS.md`

## Manual Git commands

The working tree already had substantial tracked and untracked edits, including dependencies of this UI. Review and commit the prerequisite work separately before releasing. Use patch selection for mixed files. The two effects files were untracked at the start and need their existing implementation included in the prerequisite baseline. Do not deploy a partial tree.

```powershell
Set-Location -LiteralPath 'D:\Pharmora'
git status --short
git diff --check
git add -- docs/MOBILE_RESPONSIVENESS.md
git --literal-pathspecs add -p -- PROJECT_STATUS.md 'apps/web/app/[identifier]/_site/renderer.tsx' 'apps/web/app/[identifier]/_site/website.module.css' 'apps/web/app/[identifier]/_site/directory.module.css' 'apps/web/app/[identifier]/super-admin/console.tsx' 'apps/web/app/landing/interactions.tsx' 'apps/web/app/[identifier]/admin/imports/review.tsx' 'apps/web/app/globals.css' 'apps/web/app/effects.css' 'apps/web/app/(auth)/access.css' 'apps/web/app/landing/style.css' 'apps/web/app/[identifier]/admin/website-preview/page.tsx' 'apps/web/app/[identifier]/admin/welcome.tsx' 'apps/web/app/effects.ts'
git diff --cached --check
git diff --cached --stat
git diff --cached
git commit -m "Improve mobile pharmacy cards, navigation and workspace layouts"
```

Only commit after the staged diff contains the intended work and its dependencies. No staging, commit or push was performed.

## AWS release

Use the existing Amplify frontend branch workflow described in docs/AWS_AMPLIFY_DEPLOYMENT.md. Push the reviewed, complete commit to the connected staging branch when authorized. Check the Amplify job for that exact revision, or start a build for that revision if automatic builds are disabled. Keep the current apps/web root, amplify.yml, environment variables and adapter. Verify the deployed frontend on HTTPS with fresh and previously installed clients. Full account and tenant checks need a backend-connected environment. Frontend-only staging intentionally limits those routes. Promote through the existing production branch workflow after acceptance. If needed, redeploy the previous successful frontend revision. These UI changes require no Lightsail restart, API deployment, database migration or infrastructure change. Unrelated pending changes may have their own release requirements.

