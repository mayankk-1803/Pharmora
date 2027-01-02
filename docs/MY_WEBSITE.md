# My Website dashboard and publication

## Owner workflow

Previously My Website sent the owner to Publishing, then the checklist, final preview and another confirmation. The owner can now choose Publish website or Publish updates in My Website, review fresh checks, open the four-page private preview, acknowledge review and publish in that preview. Mandatory checks link to the corresponding editor. Returning from an edit requires a new review. Failure offers revalidation. Publication history, restoring versions, address changes and unpublishing stay in Publishing.

The dashboard reads saved data. Opening it never writes a draft or publishes a record. The existing fallback design, approved public fields and directory are projected at read time. The progress percentage counts passed mandatory readiness checks. The latest timestamp covers site, theme, pharmacy and unarchived credential record changes. It does not measure every inventory movement. Page count comes from the current public navigation. Pending credential records are active records whose display version differs from their record version, including intentionally private records. Image totals include approved Studio slots, profile logo, public listed medicine photos and eligible credential derivatives. Pending images include changed selected Studio images and new credential approval IDs. No total edit count is inferred.

A changed design or new eligible credential image triggers Updates pending. Existing public business data, approved display choices and visible availability retain their live behavior. They do not require redundant republication. The publish transaction validates the review digest and revision again and stores eligible approval IDs including reapproved website-slot images. Existing legacy public derivatives and directly approved website images retain their existing rules. Revocation and eligibility still apply to live versions. No originals enter snapshots. Publishing updates retains the slug.

## Data and limits

All routes are relative to /api/v1. The owner-only GET pharmacies/:adminCode/publishing/status adds overview. The existing readiness, preview, publish, updates and QR endpoints serve both interfaces. GET pharmacies/:adminCode/analytics/website?from=YYYY-MM-DD&to=YYYY-MM-DD is owner-only. Dates are inclusive in India time with up to 366 days. Percentage changes use the preceding equal date range with a positive denominator within retention. Today is partial. Historical gaps and changes in consent coverage can affect comparisons.

| Measure | Source and interpretation |
| --- | --- |
| Page views and popular pages | Existing analytics_events visit buckets by section. Historical Analytics & Reports uses Website visits for these impressions. |
| Visits and unique visitors | Redis HyperLogLog unions of separate daily per-pharmacy session and browser sketches. Random browser ID rotates after 90 days, tab session after a 30-minute gap between page loads. Device changes, multiple tabs, consent, storage restrictions and Redis loss affect estimates. |
| Searches and top matches | First page of non-empty public directory searches. Only exact matched public names from server results contribute to rankings. No arbitrary query text in analytics. |
| Medicine detail views | Open public detail dialogs mapped by index to ticketed public names, aggregated without visitor IDs. Rankings retain historical public names until expiry. |
| Calls, WhatsApp and directions | Clicks on corresponding public links. No claims about completed calls, messages or journeys. |
| Website shares | Public native share completions. Clipboard fallback and owner actions excluded. |
| Devices and sources | Browser device classification, external referrer flag and home page source=qr. QR links can be shared. Counts represent tagged page loads. Referrer suppression and client-side navigation limit attribution. |

POST public/pharmacies/activity/view accepts strict event-specific payloads and legacy impression tickets. Public rendering issues independent five-minute Redis tickets for audience and activity. Each action or medicine index counts at most once per ticket. Late interactions, repeat actions and cached navigations can be missed. Server checks active pharmacy, tenant, slug, current published version, basic bot patterns and 300 events per pharmacy per minute. Owner preview and dashboard renders issue no tickets. An owner opening the real public URL with consent behaves like any visitor.

The updated client waits for opt-in and honors DNT and GPC. Disable analytics removes the browser ID. Audience requests omit credentials and referrers. Only sketches receive random IDs. Daily MongoDB counters have no individual identifiers. The existing unique scope/date/event/section/source index and TTL remain. Event and source enums expand, with no collection migration or backfill. Redis needs PFADD, PFCOUNT, expiry and Lua support. Review proxy logging, consent wording and retention before release. Duration and returning visitors are omitted because reliable measurements are unavailable.

## Manual verification before release

- Use isolated staging with an authorized owner. Check two unrelated pharmacies, denied staff access and empty unpublished states.
- Check English and Hindi at phone, tablet and desktop widths, both themes, keyboard focus, reduced motion and screen-reader dialog titles. Follow every blocker link.
- Verify approved licence and pharmacist images in preview and after an authorized staging publication. Revoke and replace them. Check private documents stay private. Try a stale draft, double submit, offline retry, rollback and unpublish. Verify unchanged URL and version history.
- Verify the success dialog survives a media refresh. Copy and share the URL, download PNG, scan the QR and compare a plain URL.
- Decline, opt in and withdraw consent. Compare direct and referral loads, repeat detail opens, searches, contact actions and native sharing with daily counters. Check dates across midnight in India and compare two date ranges. Check Redis expiry and unavailable estimates.

## Files changed

- apps/api/src/activity/{module,reports,schema,traffic}.ts
- apps/api/src/redis/redis.ts
- apps/api/src/publishing/service.ts
- apps/api/src/websites/{directory,module,service}.ts
- packages/types/website.d.ts
- apps/web/app/[identifier]/_site/{impression,public}.tsx
- apps/web/app/[identifier]/admin/publishing/review.tsx
- apps/web/app/[identifier]/admin/website/{page,performance,publish}.tsx and website.css
- apps/web/app/privacy/page.tsx
- PROJECT_STATUS.md and docs/MY_WEBSITE.md

## Manual Git and AWS rollout

1. Inspect `git status --short` and `git diff`. This checkout already contained uncommitted navigation, directory and other product work. Review dependencies including the My Website sidebar entry. Stage the reviewed hunks with `git add -p` and add reviewed new files explicitly. For bracketed paths use `git --literal-pathspecs add -- "apps/web/app/[identifier]/admin/website"`. Check `git diff --cached --check` and `git diff --cached`. Validate the staged release in isolation.
2. Run `git commit -m "Add My Website performance dashboard and reviewed publishing"` and `git push -u origin HEAD` on the intended review branch. Coordinate Amplify automatic builds so the API is ready first.
3. Follow [AWS Amplify deployment](AWS_AMPLIFY_DEPLOYMENT.md) and [API packaging](AWS_DEPLOYMENT.md). On Lightsail check out the reviewed revision. Validate Compose with `docker compose --env-file .env.production -f docker-compose.lightsail.yml config --quiet` and deploy with `docker compose --env-file .env.production -f docker-compose.lightsail.yml up -d --build`. Use the separate staging environment first. Preserve private Redis volumes, confirm API and worker health, verify Atlas isolation and retain HTTPS and no-store forwarding.
4. Deploy the same approved revision in Amplify with the existing API_INTERNAL_URL and NEXT_PUBLIC_APP_URL. Check same-origin API requests, QR binary responses and dynamic public pages. For rollback restore the web release first, then the compatible API. Do not clear collections or Redis.