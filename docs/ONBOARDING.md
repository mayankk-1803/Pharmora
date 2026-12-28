# Pharmacy onboarding

Sign in as an active verified USER with PENDING onboarding. At /onboarding, enter pharmacy details, address, business contact, weekly hours and a future website address. Review and confirm. Save and continue later waits for a successful draft write and signs out. Signing back in restores the saved step. The account email stays unchanged even when copied to business contact.

## API

Use the same origin and /api/v1 prefix. Protected calls require the signed session. Mutations need the configured Origin and X-Pharmora header set to 1. The wizard also supplies X-Profile to detect an account switch. Development Swagger documents DTOs at /api/docs on port 3401.

| Method and path                           | Contract                                                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| GET /onboarding/status                    | onboardingStatus                                                                                                          |
| GET /onboarding/draft                     | currentStep, version and formData. Empty starts at step 1 and version 0.                                                  |
| PATCH /onboarding/draft                   | Replace the caller's entire draft snapshot with currentStep 1–6, expected version and formData. Returns the next version. |
| POST /onboarding/slug-availability        | name, city, locality and slug. An empty slug requests a suggestion. Returns slug and available.                           |
| POST /onboarding/complete                 | version and confirmed true. Returns 201 with adminCode and destination after commit.                                      |
| GET /pharmacies/me                        | Active owner choices with name and adminCode                                                                              |
| GET /pharmacies/admin-context/{adminCode} | Authorized name, pharmacyType, location, adminCode, onboardingStatus, slug and websiteStatus                              |

Draft formData allows incomplete, bounded fields. Use name, pharmacyType (RETAIL or HOSPITAL), optional description, addressLine1, optional addressLine2, locality, city, district, state, pinCode, country, businessEmail, businessPhone, optional alternatePhone, openingHours and slug. The UI starts with Uttar Pradesh and India. Other states can be entered. Final PIN codes contain six digits starting with 1–9. Phone strings contain ten digits with an optional +91 prefix. Each openingHours entry contains day (Monday through Sunday in order), mode (OPEN, ALL_DAY or CLOSED), opens and closes. For OPEN use distinct HH:mm times. An earlier closing time denotes the next day. Other modes discard the times at completion.

## Consistency

The wizard debounces changes for 850 ms and serializes writes. Wait for Saved before closing the browser. Pending account writes serialize draft creation against completion. A unique userId and conditional version updates prevent lost updates. A stale snapshot returns 409. Reload to inspect the current draft. If a proposed slug was taken, edit the website step and choose another.

Completion validates the stored snapshot, conditionally claims the pending account and rechecks identifiers inside a Mongoose transaction on Atlas. Tenant, pharmacy, owner membership, theme, draft website, user status, draft deletion and final audit writes commit together. The pending predicate and exact draft version permit one winner. Concurrent losers and replays get 409. After a lost response, sign in or load the profile to recover the authorized destination. No nontransactional fallback exists.

The first save records ONBOARDING_STARTED. Completion records TENANT_CREATED, PHARMACY_CREATED, OWNER_MEMBERSHIP_CREATED, DEFAULT_THEME_INITIALIZED, WEBSITE_DRAFT_CREATED and ONBOARDING_COMPLETED. Audit records contain identifiers and event names. Autosaves create no additional audit events.

## Local verification

Follow [setup](../README.md). Run Redis and allow access to the configured Atlas cluster. Automated fixtures force pharmora_test and local capture. They clean up only generated users and related records. Never use the browser fixture with a live development API listening on 3401.

```powershell
pnpm test --force
pnpm --filter @pharmora/api test:services
pnpm --filter @pharmora/api test:auth
pnpm --filter @pharmora/api test:onboarding
pnpm lint
pnpm typecheck
pnpm build
```

For the browser run, install Chrome and the isolated test tool with `npm install --prefix .turbo/browser playwright-core@1.66.1 --no-audit --no-fund`. Start only the built web app with `pnpm --filter @pharmora/web start`. In another terminal run `pnpm --filter @pharmora/api exec node -r ts-node/register test/onboarding.browser.cjs`. It starts a temporary Nest server on 3401, exercises desktop and mobile emulation and writes fictional screenshots under .turbo. Stop the test web server before restarting pnpm dev.

See [multi-tenancy](MULTI_TENANCY.md) for routing and guard decisions.
