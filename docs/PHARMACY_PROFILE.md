# Module 06 · Pharmacy management

The existing Next layout owns session restoration, account selection and the dashboard query. Three static pages take precedence over the dynamic placeholder. No new top-level slug or public route was introduced. The private client sends relative /api/v1 requests with same-origin cookies and profile binding. Mutations require the configured Origin and X-Pharmora header. Layout refreshes after mutations and revalidates on return to a tab.

Nest resolves the active pharmacy and tenant from the six-digit adminCode. The verified session, active membership, active tenant and PHARMACY_OWNER checks apply to every management and download request. Existing grants cover the tenant, while every new record and file lookup includes the specific pharmacy. An authorized owner with two workspaces cannot substitute a record ID across them. Private responses use no-store. New audit events carry user, tenant, pharmacy, resource, action, timestamp and relevant field names. No input values, private links or file contents enter the event.

## Pharmacy profile

Open /[identifier]/admin/profile. The base API path below is /api/v1/pharmacies/{adminCode}.

| Method | Suffix     | Purpose                                                                                                          |
| ------ | ---------- | ---------------------------------------------------------------------------------------------------------------- |
| GET    | /profile   | Read the editable fields, hours, timezone, version, completion, file metadata and read-only pharmacy information |
| PATCH  | /profile   | Apply a sparse fields object and/or replace openingHours using the current numeric version                       |
| GET    | /dashboard | Load status, slug, summaries, logo ID, setup and recent events                                                   |

Example update

```json
{
  "version": 0,
  "fields": {
    "name": "Example Pharmacy",
    "businessPhone": "+919876543210",
    "landmark": "East entrance"
  }
}
```

The API accepts name, registeredName, description, year, businessPhone, alternatePhone, businessEmail, whatsapp, website, addressLine1, addressLine2, locality, city, district, state, country, pinCode and landmark. Hospital pharmacies can supply hospital, department, hospitalPhone and unitLocation. HTML-like markup is rejected in text fields. The business URL accepts HTTP(S) without embedded credentials and is never fetched. Contact changes do not alter login or verification. The server rejects unknown properties and edits to identifiers, type, status, ownership and slug. API validation returns a field and safe detail with the existing error envelope. Stale versions return 409. Reload and review the latest data before reapplying changes.

The pharmacies collection retains onboarding fields. New optional fields have no destructive migration. Legacy profile versions start at zero. Older OPEN days with opens/closes become a single interval on read. Seven ordered days, Monday through Sunday, use local HH:mm values in Asia/Kolkata. Each day has mode OPEN with one to six intervals, CLOSED or ALL_DAY with none. A closing time before opening ends the next day. A closed day starts no new intervals. Equal endpoints, overlaps including the Sunday boundary and conflicts with 24-hour days are rejected. Adjacent shifts are allowed. All hours are saved atomically with the other edits.

Completion checks 11 nonblank fields — name, pharmacy type, business phone and email, address line 1, locality, city, district, state, PIN and country. Optional branding, hours, hospital details and contact alternatives are excluded. New writes use the Indian PIN and phone rules from onboarding. The dashboard uses the same completion function. Public disclosure rules remain unresolved. No data is published or certified.

## Verification

At the repository root run pnpm lint, pnpm typecheck, pnpm test, pnpm build and git diff --check. Run pnpm --filter @pharmora/api with each of test:auth, test:onboarding, test:services and test:cloud. The onboarding script also runs management.live.ts against pharmora_test using the existing fixture, local mail and mocked provider methods. The separate cloud check uses real credentials and generated files.

For Chrome, use the existing .turbo/browser Playwright Core installation and local Chrome. Run the built app on port 3450 with the following command from apps/web.

```powershell
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3450
```

In a separate PowerShell session from apps/api, run the following commands with test Cloudinary credentials configured. These tests write fictional data, exercise private uploads and remove their fixtures. The test forwards API calls to its isolated Nest server on 3451. The public regression uses the normal servers on 3400/3401.

```powershell
$env:DASHBOARD_BROWSER="1"
node -r ts-node/register test/onboarding.browser.cjs
node test/landing.browser.cjs
```

To review manually, sign in as an onboarded owner. Edit and discard profile changes, save two shifts, reload and confirm the slug is unchanged. Try an overlap. Add a licence, download a generated test PDF, archive and restore the record. Add a pharmacist, set primary and deactivate them. Check the dashboard totals and primary designation. Sign out before reopening a private file. Use only authorized test data.

[Licence rules](DRUG_LICENCES.md) · [Pharmacists](PHARMACISTS.md) · [Private storage](MEDIA_STORAGE.md) · [Dashboard](DASHBOARD.md) · [Screenshots](screenshots/module06/)
