# Pharmora UI animation system and delivery report

## Smoke navigation, ink theme changes and button feedback

This section supersedes earlier timings and delivery notes below. The change is frontend-only. No package, API, deployment configuration or data changes are needed for these animations.

### Page transitions

Internal links and history traversal between six-digit owner or Super Admin routes skip smoke. Next handles the navigation and existing drawers close normally. The persistent shell keeps the header and navigation visible. The owner route boundary selects the section without the numeric prefix. Platform record lists use table placeholders, while platform settings use a banner and panel. Existing resource and authorization checks determine when placeholders are needed. There is no minimum display time.

Inside the workspace content area, the existing theme-aware skeletons use a soft 2.2-second shimmer. Reduced motion disables it. The smoke timings below apply outside internal admin navigation, including marketing, public pharmacies and authentication. Verify Email shares the landing hero asset `/pharmahero.png` and responsive cover positioning with sign-in and registration.

- `fluid.ts` generates a reusable seamless fractal noise tile. The smoke field warps distance from the actual pointer or keyboard control center. Two moving noise layers control opacity, local density and wisps. The palette comes from dark background and muted tokens mixed with the nearest site's brand. Canvas is bounded to 420 pixels on its long side, or 240 on lower core counts. No WebGL dependency.
- `transitions.tsx` retains existing link and theme import names for compatibility. The old GSAP disk, directional curtain exit, workspace exclusions, curtain colors and navigation overlay styles are gone. The marketing footer's data-curtain hook belongs to a separate scroll effect.
- Cover takes 640 ms, then navigation starts. Smoke holds until a route commit, including a loading boundary, then dissipates over 690 ms. Repeated activation during coverage is ignored. A new navigation during reveal releases the previous layer. A seven-second post-dispatch watchdog releases a stalled overlay. History traversal starts covered. Hard auth redirects use the existing document replacement after the tick and smoke cover. Hash links, local preview controls, tabs, ordinary filters and external destinations retain their behavior.
- The theme switch still calls next-themes once. A 48-frame alpha sheet uses warped noise and ridges to mask the new View Transition snapshot for 870 ms. This reveals the real light or dark page with its configured colors. The previous circular reveal is removed. Unavailable Canvas or View Transitions and reduced motion fall back to normal operations.

### Async actions and notifications

Use `AnimatedButton` with `busy` and `success` based on operation state. Use `useSuccess().mark()` for in-place saves and await `tick.complete()` before replacing the form. `useActionGroup` selects the initiating control in a list. The original label keeps layout space. The clipped button shrinks over 240 ms, with one spinner, then a white stroke and spring on green. Success is held 900 ms before replacement or 1,050 ms in place. English and Hindi announcements accompany completion. On failure, restore the control and preserve the inline validation or server guidance. The existing confirmation dialog continues to own holds and approval actions.

The shared HTTP feedback wrapper no longer generates generic loading or success toasts, including the stored post-login toast. The burst layer only draws decorative particles. Redundant auth, publishing and platform result checks were removed. Direct archive restores use the button. Undo restoration still has a result notification after its toast button disappears. Keep React Toastify for errors, warnings, recovery, undo, informational requests and background jobs. Registration and recovery confirmation mean the request was accepted, without asserting delivery or account existence. A local stock draft acknowledges local storage only. Smart Import confirmation requires observed COMPLETED. Queued or still-processing work returns to the job progress display, and later completion can notify when the inline confirmation is gone.

### Manual evidence and release checks

Frontend TypeScript, changed-file TS/TSX ESLint and Next production build passed. Local browser inspection used the built frontend on loopback with synthetic verification 204 and recovery 503 responses delayed 1.4 seconds and an artificially delayed registration route. The mock also caused an offline banner. No email, database operation, authenticated account or real backend was used. Observed dark smoke from the tapped link, coverage at delayed handoff, history back/forward, theme changes in both directions, single spinner, one green tick, inline verification instructions, failure and retry without a success toast. English and Hindi recovery errors appeared in the submission language. An existing error retains that language after switching locale until resubmission. Sampled authentication layouts at 320, 360, 390, 430, 768, 1152 and 1440 CSS pixels. No horizontal overflow observed. The final additional row actions and transition cleanup received static validation only.

Before rollout, check real devices and slower hardware, OS and workspace motion preferences, screen-reader announcements, customized published sites, owner and platform drawers, profile buttons, multi-step stock writes, upload retries, public-image consent, draft saves, stale publication, rollback, queued/partial/completed imports and background notifications. Confirm no second spinner or toast, restore keyboard focus after closing dialogs and verify service-worker updates. No automated suites run.

### File inventory and selective staging

Created `apps/web/app/fluid.ts`. The other application paths in the following list were edited. No files removed. This checkout already had substantial uncommitted work, including untracked assistance and website files. Review dependencies first. In PowerShell, select only the intended hunks. For a new file already present before this change, stage it in full only if its prerequisite feature is part of the reviewed release. The following assumes no unrelated changes are already staged.

```powershell
Set-Location 'D:\Pharmora'
git status --short
git diff --cached --stat
$paths = @(
  'apps/web/app/(auth)/access.css'
  'apps/web/app/(auth)/form.tsx'
  'apps/web/app/[identifier]/admin/appearance/page.tsx'
  'apps/web/app/[identifier]/admin/compliance/page.tsx'
  'apps/web/app/[identifier]/admin/imports/review.tsx'
  'apps/web/app/[identifier]/admin/inventory/editor.tsx'
  'apps/web/app/[identifier]/admin/inventory/page.tsx'
  'apps/web/app/[identifier]/admin/notifications/inbox.tsx'
  'apps/web/app/[identifier]/admin/profile/page.tsx'
  'apps/web/app/[identifier]/admin/publishing/page.tsx'
  'apps/web/app/[identifier]/admin/publishing/review.tsx'
  'apps/web/app/[identifier]/admin/qr/page.tsx'
  'apps/web/app/[identifier]/admin/records.tsx'
  'apps/web/app/[identifier]/admin/removal.tsx'
  'apps/web/app/[identifier]/admin/staff/page.tsx'
  'apps/web/app/[identifier]/admin/uploads.tsx'
  'apps/web/app/[identifier]/admin/website-preview/display.tsx'
  'apps/web/app/[identifier]/admin/website-preview/medicines.tsx'
  'apps/web/app/[identifier]/admin/website/publish.tsx'
  'apps/web/app/[identifier]/assistance.tsx'
  'apps/web/app/[identifier]/super-admin/confirm.tsx'
  'apps/web/app/[identifier]/super-admin/records.tsx'
  'apps/web/app/account/invitation/page.tsx'
  'apps/web/app/action-motion.tsx'
  'apps/web/app/burst.ts'
  'apps/web/app/confirmation.tsx'
  'apps/web/app/effects.css'
  'apps/web/app/effects.ts'
  'apps/web/app/feedback.tsx'
  'apps/web/app/fluid.ts'
  'apps/web/app/globals.css'
  'apps/web/app/onboarding/wizard.tsx'
  'apps/web/app/transitions.tsx'
  'PROJECT_STATUS.md'
  'docs/UI_ANIMATION_SYSTEM.md'
)
git --literal-pathspecs add -N -- $paths
git --literal-pathspecs add -p -- $paths
git diff --cached --check
git diff --cached --stat
git diff --cached
git commit -m "Add procedural smoke navigation, ink theme transitions and confirmed action feedback"
```

### Manual AWS deployment

After verifying the reviewed commit in a clean checkout, push the approved branch and release that commit through the existing Amplify frontend branch. Use the configured apps/web root and existing adapter. For Gen 3 the project build command is `cd ../.. && node apps/web/lib/amplify.mjs --gen3` with .amplify output. For classic Hosting retain the existing root build command `node apps/web/lib/amplify.mjs`. Keep origins and environment variables unchanged. Verify staging before promoting. Roll back by redeploying the preceding frontend artifact. This animation change alone requires no Lightsail, worker, Redis or Atlas deployment. Earlier unpublished feature changes may have separate dependencies. See [Amplify deployment](AWS_AMPLIFY_DEPLOYMENT.md).

## Historical delivery notes

## Liquid fill and confirmed success

The data-liquid attribute opts existing buttons and links into two SVG-masked crests. Full rises in 850 ms, subtle in 390 ms. Both reverse from their current position and drain in 590 ms. The foreground stays above the masks. Outlines use the local primary token and solid buttons mix it with black. Hover has no navigation timer.

- Full covers landing registration and feature CTAs, registration form submission, final onboarding, prominent pharmacy medicine, contact and directions links, and publish confirmation.
- Subtle covers sign-in and other auth submissions, onboarding Next, team and licence links, detail triggers, inventory creation and edits, import entry, staff invitation and edits, record creation, and profile, settings, QR preferences and theme saves.
- Ordinary feedback remains on operational, destructive, utility, navigation and Super Admin controls. QR Studio renders a preview automatically and has export controls.

The captureSuccess helper creates a temporary clipped viewport layer independent of button overflow. It draws a tick, a ring and 7–14 px circles, diamonds, ribbons and stars. The 1.25–1.7 second trajectories slow down, drift and fall. Reduced motion keeps the check and skips the moving particles.

| Size        | Count | Confirmed operations                                                                                                                       |
| ----------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Subtle      | 16    | Verification, password reset, profile, credentials, staff edits and invitations, medicine edits, private uploads, settings and theme saves |
| Standard    | 26    | Medicine creation, image uploads, QR file generation and observed extraction to review                                                     |
| Celebration | 40    | Setup completion, publication and an observed import transition to completed                                                               |

Registration returns an intentionally ambiguous HTTP 202, so only verification shows success. Import particles require an operation initiated in this view and the corresponding confirmed final status. The stage heading anchors feedback after the originating button disappears. Immediate redirects can shorten an effect. Stock, failed or partial actions, removal and restoration have no burst. No new runtime dependencies.

Current behaviour is documented in [Admin UX and animation refinement](ADMIN_UX.md). Earlier delivery notes below are historical.

## Original scope

Frontend-only enhancement of the MediTrust Clinical Premium interface. The landing page and pharmacy renderer retain server-rendered headings, existing design tokens and translations. Owner and platform workspaces use the same interaction helpers. No new dependencies, routes, API contracts, permissions, data fields, deployment settings or PWA cache changes. No automated suites, live database access, publishing, commit, push or deployment. Module 19 remains untouched.

## Effects and coverage

| Effect                         | Implementation and coverage                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zig-zag and scroll reveal      | Inventory, imports and privacy use alternating columns. Tool cards retain stagger. The hero fades gently on exit. Studio, publishing, benefits and CTA use reversible scrollSpread.                                                                                                                                                                                                                |
| Letter spread                  | The hero uses intact lines. Selected plain English headings use GSAP SplitText and transform offsets within word boxes. Hindi and other complex scripts retain whole-heading shaping.                                                                                                                                                                                                              |
| Card flip and stagger          | `useCardFlip` observes public medicines and credentials, remembers visible keys within a page and caps the delay at 180 ms. Existing grids and lists remain in place.                                                                                                                                                                                                                              |
| Growing cards                  | `CardGroup` and `ExpandingCard` reuse the approved card markup inside a native dialog. Opening and closing use the card and dialog rectangles. Includes contact, close, Escape, scroll lock, focus restoration and adjacent medicines within the current results.                                                                                                                                  |
| Action feedback                | `AnimatedButton`, `CopyButton`, `useSuccess` and `SuccessTick` cover profile and Studio draft saves, website URL and licence copies, authentication progress and confirmed results. Upload, publishing, inventory and platform actions that close or replace their controls use existing status messages or success toasts. Accepted requests and import submission keep their existing semantics. |
| Validation                     | `shakeOnError` handles the first native invalid control, auth form resolver errors, selected generic auth failures, owner field errors and invalid private files. Transport failures do not trigger shakes.                                                                                                                                                                                        |
| Navigation                     | CurtainLink coordinates major public and authentication navigation with an opaque left-to-right curtain. Browser history retains native navigation. Modified clicks, external links, filters and repeated active paths bypass the sweep.                                                                                                                                                           |
| Theme                          | `themeWipe` wraps existing next-themes toggles in the public, pharmacy, authentication, private, owner and platform shells. Native View Transitions use the button centre and farthest corner. Unsupported browsers switch directly.                                                                                                                                                               |
| Gestures                       | `useSwipe` supports upward mobile menu dismissal, owner drawer left, pharmacy drawer right, downward dismissal from the detail toolbar and horizontal medicine browsing. Visible buttons remain available.                                                                                                                                                                                         |
| Presence and small transitions | `presence`, existing GSAP, Motion AnimatePresence, native CSS and Web Animations handle entrances, button presses, focus, drawer, tooltip, toast and dialog feedback. Existing accordion and skeleton implementations remain.                                                                                                                                                                      |

## Refinement pass

- **One spinner.** The generic aria-busy pseudo-element and AnimatedButton both painted a loader. The global selector now excludes data-action-state buttons. Those buttons retain their label footprint with a single absolute 20 px indicator. The confirmed login path commits the tick before immediate redirection. Fast navigation may leave it onscreen for less than a frame. No success is inferred from submission.
- **Scroll-linked sections.** ScrollTrigger drives one CSS variable without per-frame React updates. Entry and exit each occupy up to 30% of section travel, capped at 38% of viewport height. Focus within the section restores full visibility. Desktop separation is 32 px horizontally and 26 px vertically with scale down to 0.96. Mobile uses 10 px and 13 px. Keep the trigger stationary and move its children. The setup tour and FAQ retain their own interactions.
- **Curtain.** Major public and authentication routes use an opaque sweep gated by destination readiness with a timeout. Workspace routes, tabs and section links skip it.
- **DirectoryCards.** The homepage observer watches stationary card containers at 20% intersection. Each complete link animates for 660 ms from 40 degrees, 60 px and scale 0.9 through a small overshoot to rest. Desktop stagger is 120 ms. Stacked cards run independently and rearm after fully exiting. Hover uses a separate translate channel for 7 px lift, 1.04 image scale and 5 px arrow travel. Detail-card effects remain independent.
- **Theme.** Native old and new snapshots have separate stacking and no crossfade. The new snapshot expands from the actual toggle to the furthest corner over 760 ms. The control rotates 165 degrees from 80% size over 440 ms. Reduced motion and unsupported browsers switch directly.
- **Affected components.** Auth Fields, global busy styling, LandingMotion, landing Navigation and Action, CurtainTransition, CurtainLink, themeWipe, DirectoryCards, Renderer, owner workspace and platform console. No new dependency or persisted configuration.

## Applying and disabling effects

Use client helpers in the smallest interactive component. Keep semantic text, links and actions available in the original markup. Import from `@/app/effects`, `@/app/action-motion` or `@/app/transitions`. The public card components live beside the renderer in `[identifier]/_site/expand.tsx`.

```tsx
const tick = useSuccess();
async function saveChanges() {
  if (busy) return;
  tick.mark(false);
  setBusy(true);
  try {
    await persistChanges();
    tick.mark();
    announceSaved();
  } finally {
    setBusy(false);
  }
}
return (
  <AnimatedButton busy={busy} success={tick.success} onClick={saveChanges}>
    {ui("Save changes")}
  </AnimatedButton>
);
```

Keep the existing failure handler and localized status region. Mark success only after the workflow confirms completion. Leave redirects and closing dialogs immediate. Never infer success from a disabled flag or elapsed time.

```tsx
useEffect(() => {
  const headings = Array.from(panel.current?.querySelectorAll("h2") ?? []);
  return scrollReveal(headings, letterSpread);
}, []);
const swipe = useSwipe({ left: nextSlide, right: previousSlide });
return <div {...swipe}>{preview}</div>;
```

- Edit `timing` in `effects.ts` for easing, spring-like overshoot, threshold (3%), stagger (60 ms), flip (480 ms), heading (560 ms), expansion (420 ms), wipe (760 ms), shake (340 ms) and tick visibility (1,400 ms). Desktop entrances travel 52 px in 580 ms. At 767 px and below they lift 16 px in 410 ms. Direction follows section and column order. CSS-only keyframes live in `effects.css`.
- Remove an individual hook, omit gesture handlers or use the ordinary Button to opt out. Set `data-motion="off"` on a static subtree to suppress the new JS effects there and CSS animations and transitions within it. The OS reduced-motion preference skips large movement, shake, wipe and curtain and retains messages. Existing owner reduction preferences are respected inside the workspace.
- Reuse the configured foreground, background, muted, card, radius and primary tokens. Preview navigation keeps detail selection local. Public links use a fragment with a result position and escaped public label. They identify the current listing only. Reordering, renaming or filtering can invalidate a link. No stable public medicine ID exists. Canonicals are unchanged.
- The public medicine contract omits images and prices. Credentials have no public document URL. No galleries, medical guidance or new data fetches were added. No management-table swipe, destructive gesture or automatic confirmation was introduced.
- Use gestures only on noncritical surfaces with equivalent controls. Recognition requires 58 px, a 1.7 axis ratio and 0.18 px/ms. Edge starts, multi-touch, selected text and interactive controls are excluded. Keep horizontal tables and forms outside swipe targets.
- Observers disconnect on cleanup. Keyed reveals avoid recurring animations during Studio edits. Layout measurement is confined to explicit expansion and theme changes. Existing GSAP scroll scenes remain. No continuous scroll listener was added. Performance, screen reader output, real device gestures and frame rates have not been measured.

## Validation evidence

| Check                                       | Result                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm.cmd --filter @pharmora/web typecheck` | Passed, including route generation.                                                                                                                                                                                                                                                                            |
| `pnpm.cmd exec eslint apps/web`             | Three errors in unchanged files. Inventory page lines 247 and 262 report set-state-in-effect and immutability. Staff page line 56 reports set-state-in-effect. No findings in changed files.                                                                                                                   |
| Frontend production build                   | Passed, 16 static outputs generated. The first build inherited development NODE_ENV. The successful invocation set production in the command process, with a disconnected loopback API. No environment file was edited.                                                                                        |
| Whitespace and scope                        | Git diff check passed. Changes confined to web app source, this report and project status. No package, lockfile or backend edits.                                                                                                                                                                              |
| Manual browser inspection                   | Observed 320 px login in light and dark, empty form messages and email focus, 320 px English landing, 390 px Hindi landing, 1366 px desktop hero and dark inventory showcase. The offline banner was expected. This was a partial review before final refinements. No authenticated or tenant data was loaded. |

### Refinement validation

Frontend typecheck, ESLint on changed TypeScript and TSX files, production build and whitespace check passed. The earlier full-frontend lint findings above are outside this pass.

Manual inspection used local production builds with disconnected or temporary loopback endpoints. No requests reached a live database. At 390 px a fictional delayed failure showed one centered 20 px spinner, no generated before content, a disabled button and a restored enabled button at the same 50 px height. A fictional public homepage at 1100 px showed all three staggered flips, image zoom, arrow travel and hover lift. At 320 px English and Hindi document widths matched the available width. Observed both theme wipe directions, solid coverage and rightward reveal on mobile Preview navigation, and preview opacity returning from about 0.61 to 1 on reverse scroll. Local preview services were stopped. Rebuild using the intended environment before deployment.

Still check successful sign-in and redirect timing, reduced motion on a device, long page exits, rapid and slow navigation, history, stacked card replay, authenticated dashboards and custom Studio themes. No automated application suites ran.

## Manual browser checklist before release

- [ ] Check 320, 360, 375, 390, 425, 768, 1024, 1366, 1440 and 1920 px in English and Hindi, both themes and installed PWA mode. Inspect long names, zoom, sticky headers, offline banner, keyboard focus and horizontal overflow.
- [ ] Scroll landing sections twice, use the tour and FAQ, and check that the hero renders with scripting disabled. Check reduced motion and system theme, rapid toggling and keyboard activation.
- [ ] On approved non-production data compare Studio and public output for Clinical Premium, Hospital Professional, Modern Teal, Wellness Green, custom colors, fonts, logos, hero, corners, section spacing/order and list/grid layouts.
- [ ] Exercise public search, filtering, sorting and pagination. Open each detail by keyboard and pointer. Check nested copy and disclosure controls, direct URL, Back, Forward, Escape, focus, scroll restoration and swipe alternatives. Verify only approved data is visible.
- [ ] Check owner and platform drawers, auth validation, upload failures, slow and failed saves, clipboard denial, successful saves and import acceptance versus completion. Confirm no duplicate announcements or swallowed redirects.
- [ ] Check native zoom, vertical scrolling, browser edge navigation, touch cancellation, high contrast, screen reader output, unsupported View Transitions, slow routes and performance on physical Android and iOS devices.

## Files created

- `apps/web/app/[identifier]/_site/expand.tsx`
- `apps/web/app/action-motion.tsx`
- `apps/web/app/effects.css`
- `apps/web/app/effects.ts`
- `apps/web/app/transitions.tsx`
- `docs/UI_ANIMATION_SYSTEM.md`

## Files modified

- `apps/web/app/globals.css`

- `apps/web/app/(auth)/form.tsx`
- `apps/web/app/(auth)/layout.tsx`
- `apps/web/app/[identifier]/_site/components.tsx`
- `apps/web/app/[identifier]/_site/directory.tsx`
- `apps/web/app/[identifier]/_site/renderer.tsx`
- `apps/web/app/[identifier]/_site/website.module.css`
- `apps/web/app/[identifier]/admin/appearance/page.tsx`
- `apps/web/app/[identifier]/admin/controls.tsx`
- `apps/web/app/[identifier]/admin/inventory/editor.tsx`
- `apps/web/app/[identifier]/admin/profile/page.tsx`
- `apps/web/app/[identifier]/admin/publishing/page.tsx`
- `apps/web/app/[identifier]/admin/qr/page.tsx`
- `apps/web/app/[identifier]/admin/settings/page.tsx`
- `apps/web/app/[identifier]/admin/uploads.tsx`
- `apps/web/app/[identifier]/admin/welcome.tsx`
- `apps/web/app/[identifier]/super-admin/confirm.tsx`
- `apps/web/app/[identifier]/super-admin/console.tsx`
- `apps/web/app/[identifier]/super-admin/records.tsx`
- `apps/web/app/feedback.tsx`
- `apps/web/app/landing/interactions.tsx`
- `apps/web/app/landing/style.css`
- `apps/web/app/landing/tour.tsx`
- `apps/web/app/layout.tsx`
- `apps/web/app/motion.tsx`
- `apps/web/app/page.tsx`
- `apps/web/app/private.tsx`
- `PROJECT_STATUS.md`

## Manual commit

From the repository root in PowerShell, review that only the paths above are included. Run these commands only when ready to commit.

```powershell
git status --short
git add -- apps/web/app docs/UI_ANIMATION_SYSTEM.md PROJECT_STATUS.md
git diff --cached --check
git diff --cached --stat
git commit -m "Add accessible motion and public pharmacy detail interactions"
```

## Manual AWS redeployment after approval

No AWS account, app, region or branch configuration was inspected. Use the existing connected frontend and its current build settings as documented in [AWS Amplify deployment](AWS_AMPLIFY_DEPLOYMENT.md). Keep the existing Gen 3 or classic configuration, environment, SSR adapter and cache rules. Do not upload the disconnected local build. No Lightsail, Docker, Nginx, SSL, Redis or database operation is needed.

1. Confirm the three existing lint findings have been reviewed, complete the checklist, then obtain release approval. Confirm the configured branch in Amplify and whether automatic builds are enabled. The local branch was main. A push can start a deployment.
2. For an approved direct release to connected main, run `git push origin main` from main. If protected, merge through the normal review process. Verify the remote tip matches the intended release using `git ls-remote origin refs/heads/main`.
3. In AWS Amplify open the existing Pharmora app and the connected branch. If a job already started for that commit, monitor it without starting another. Otherwise for a Git-connected Amplify Hosting branch supported by the AWS CLI, run the following from the authorized AWS profile. RELEASE builds the branch tip. Confirm the branch tip again before starting. See [AWS CLI start-job](https://docs.aws.amazon.com/cli/latest/reference/amplify/start-job.html).

```powershell
$region = Read-Host "Existing Amplify region"
$appId = Read-Host "Existing Amplify app ID"
$branch = "main"
aws amplify get-branch --region $region --app-id $appId --branch-name $branch --query 'branch.[branchName,enableAutoBuild]'
$job = aws amplify start-job --region $region --app-id $appId --branch-name $branch --job-type RELEASE --query 'jobSummary.jobId' --output text
if ($LASTEXITCODE -ne 0) { throw "Amplify did not start a release" }
aws amplify get-job --region $region --app-id $appId --branch-name $branch --job-id $job --query 'job.summary.[status,commitId]'
```

4. Repeat the get-job command until the job succeeds or fails. For an app managed outside that CLI workflow, use its existing connected repository build trigger and deployment history. Confirm the deployed commit, HTTPS frontend, SSR routes, theme persistence, language, offline behavior and same-origin API routing. If a check fails, halt rollout and restore the previous approved revision using the existing deployment process.

## Confirmation and dashboard actions

The shared apps/web/app/confirmation.tsx helper opens a native HTML dialog styled by Pharmora, using showModal for focus containment, Escape cancellation and focus return. English and Hindi labels follow the page language. The browser-controlled beforeunload safeguard and PWA install prompt remain. Form and action buttons reuse AnimatedButton, useSuccess and validation shake. Inline loading suppresses the delayed loading toast where applicable. Success follows the server response. Navigation never receives a success tick.

Hold runs for 950 ms. Pointer release, loss of capture, leaving the control, keyboard release, focus loss or blur cancels it. Space and Enter support holding. A separate standard confirmation option is available. Hold is used for public withdrawal, image removal, import cancellation, archive and unpublish. The latter two retain their original review surfaces. Reduced motion disables the moving fill.

Dashboard segments and data-subnav buttons have text-only active states and a 240 ms underline. Sidebar and action styles are independent. The marketing brand alone opts out of link underlining. The existing plum plus SVG and verified plum PNGs supply Next, Apple, maskable and PWA icons. favicon.ico wraps the existing 192 px PNG. Versioned links and shell cache v4 refresh branding.

Manually check keyboard traversal, Escape, short and interrupted holds, the accessible alternative, single submission, rejected requests without ticks, long import polling, Hindi and English, reduced motion, dark and light themes and small screens. Verify favicon and installed icons after allowing the service-worker update. Check the landing brand, other link underlines, dashboard sections and existing curtain, wipe, swipe and image zoom effects.

## Public website redesign

Horizontal owner and super-admin tabs use transparent states and a moving underline. Sidebar backgrounds remain separate with a 6 px gap. About and medicine details share a 420 ms growing dialog. Medicine swipes move an inner track independently. See [the redesign report](PUBLIC_WEBSITE_REDESIGN.md) for motion checks.

## Credential and medicine follow-up

About uses the existing heading effect, sequential credential flips and section reveals with a light stagger for statistics. Reduced motion suppresses the new number animation. Medicine dialogs separate the fixed controls from a scrollable body. Switching resets the body and retains directional touch and keyboard controls.

## Current route and content loading behavior

Major marketing and authentication navigation uses two 190 ms phases. Public pharmacy navigation uses two 150 ms phases. The opaque layer exits on route commit even when a skeleton is visible. A 1.2 second fallback releases a stalled overlay. Sidebar navigation, same-route filters, drawers, form actions, and hash-only detail changes bypass the curtain. Card dialogs use 350 ms, directory medicine rows use 280 ms and image previews use 245 ms. Closing runs the card animation in reverse at 1.12 times the opening speed. Shared selection indicators use 180 ms.

The shared loading layouts in apps/web/app/loading-layout.tsx compose the UI Skeleton primitive into headers, statistics, rows, tables, cards, forms, profiles, detail panels, lists, previews and charts. App Router boundaries, owner resources, platform sections, lazy modules and public images use them. The short CSS fade only affects presentation. Data renders immediately when ready. Local homepage filters remain synchronous. Directory transitions show pending results below the controls and leave the form interactive.

Homepage medicine summaries use up to eight public records and one detail dialog per card. The Medicines directory keeps rows. The homepage shows one pharmacist and one licence with matching image areas, aligned actions and links to the full About collections. Existing availability and owner-provided information notices remain.

### Detail views and restoration

The homepage and Studio use compact portrait and document frames alongside the summary where space permits. About uses contained uploaded imagery and cropped decorative defaults. Detail dialogs preserve their trigger in the document and reverse from the current animation time if interrupted. Image previews use a separate native modal with contain sizing at the initial zoom. Reduced motion skips geometric expansion.

Visibility changes used to hide the owner workspace, clear the Super Admin user and unmount security forms. Browser history restoration also forced reloads. The updated views retain mounted content during ordinary revalidation and reject superseded responses. User-initiated PWA updates, locale changes and explicit retries retain their own reload paths. No browser timing or device results are implied by these source changes.

## Simplified owner experience

Existing animation infrastructure and admin curtain exclusions remain in place. Additions include a short navigation and guidance entrance, confirmation ripple on persisted listing changes, autosave activity and checkmark, a miniature assembly after successful onboarding, and a scanning line only while reading a document. CSS uses reduced-motion media queries and draft assembly uses Motion's preference. No new dependency. Verify keyboard, touch, reduced motion and animation continuity on devices before release.

The unified dashboard reuses GSAP for the first card entrance and ExpandingCard for the reversible document chooser. Motion drives the active sidebar marker and disappearing inventory and licence reminders. Setup checks reuse the listing ripple. Credential results trigger staggered field highlights and OCR ticks. The dedicated help page uses the existing guide entrance. Other quick actions retain route navigation. Verify interrupted transitions, screen-reader announcements and motion preferences on devices.

Landing demo and lab slider groups opt into measurement on the animation frame following their own hydration. The shared observer waits for this signal inside marketing markup, observes later selection changes and clears the indicator attributes and measured properties on disposal. The private scanner uses the existing reversible image viewer and reduced-motion scanning line.

## Landing setup fan

The marketing tour uses seven fictional previews across the three wizard stages. Account registration comes first, followed by Pharmacy, Location, Contact and Hours, then Website and Review. The three bars on each sheet indicate the stage. The dots select individual previews. The cards contain display text only and never mount onboarding forms or call services.

ScrollTrigger opens the stack over 760 ms and reverses it on exit in either direction. The same timeline staggers the notes and draws the SVG paths. A separate interruptible 680 ms tween moves a continuous position through the circular list. Relative distance controls rotation, scale, stacking order and opacity. Pointer capture starts only after horizontal intent. Release distance and speed determine whether to advance or settle back. Arrow keys work within the carousel. Reduced motion shows the open arrangement immediately. The component disconnects its resize observer, aborts pointer listeners, kills the navigation tween and reverts GSAP media contexts on teardown.

At widths below 1200 px the notes move below the deck. At 640 px and below the copy shortens. English uses the local Caveat variable Latin font (Fontsource 6.0.3, license in apps/web/public/caveat). Hindi uses the existing Noto Sans Devanagari. Keep button heights scoped to the section because the global Hindi typography rules set automatic heights.
