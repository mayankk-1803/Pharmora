# Pharmora authentication

## Membership-specific sign-in cutoff

Under /api/v1/pharmacies/{adminCode}, DELETE staff/{id} now transitions ACTIVE to INACTIVE. POST staff/{id}/reactivate reverses that state. Both require the expected revision, current owner, same tenant and pharmacy, a non-owner staff or pharmacist target and a different user. Reactivation verifies an active, verified ordinary user and revalidates the role policy. Neither action deletes the account, changes another membership or reissues invitation credentials. The transaction retains the membership ID and records STAFF_REMOVE or STAFF_REACTIVATE.

Sessions store authenticatedAt from sign-in. Refresh copies this timestamp. A missing legacy timestamp cannot pass a new cutoff. Suspension, removal and restoration set reauthenticateAfter on the membership. The tenant guard and pharmacy lists reject sessions authenticated at or before that cutoff for this membership. Unrelated pharmacy access is preserved. Roll out all API instances together. Check old JWT and refresh, sign-in during suspension, fresh login after restoration, multi-tenant access, stale revisions and owner/self denial on staging.

## Local setup

Run the web app on http://localhost:3400 and the API on port 3401. Use the exact frontend origin configured in apps/api/.env. All browser calls go through /api/v1/auth. The API checks Origin and X-Pharmora on every mutation. Keep the web and API environment files separate.

For a fresh checkout copy the examples as described in the README. Supply MONGODB_URI privately. Generate JWT_ACCESS_SECRET once in the ignored API file with the following command from the root. It only replaces a blank placeholder.

```powershell
node -e "const fs=require('node:fs'),p='apps/api/.env',s=fs.readFileSync(p,'utf8');if(/^JWT_ACCESS_SECRET=$/m.test(s))fs.writeFileSync(p,s.replace(/^JWT_ACCESS_SECRET=$/m,'JWT_ACCESS_SECRET='+require('node:crypto').randomBytes(48).toString('base64url')))"
```

Keep independent random secrets per environment. Never reuse the local value in production. Set JWT_ISSUER and JWT_AUDIENCE for the deployment. Lifetimes are integer seconds.

| Setting                       | Default | Purpose                                                                |
| ----------------------------- | ------: | ---------------------------------------------------------------------- |
| JWT_ACCESS_EXPIRATION         |     900 | Signed access JWT                                                      |
| REFRESH_TOKEN_EXPIRATION      |  604800 | Absolute session family lifetime                                       |
| EMAIL_VERIFICATION_EXPIRATION |   86400 | Verification link                                                      |
| PASSWORD_RESET_EXPIRATION     |     900 | Reset link                                                             |
| PASSWORD_MIN_LENGTH           |      12 | New password minimum, configurable up to 64. Maximum input length 128. |

COOKIE_SECURE=false supports local HTTP. Production requires true, an HTTPS FRONTEND_URL and MAIL_PROVIDER=emailjs.

## EmailJS setup

The [verification and invitation body](../apps/api/src/mail/templates/verification.html) and [password reset body](../apps/api/src/mail/templates/password-reset.html) use the Plum & Lavender palette. Hosted templates are managed separately in EmailJS.

1. In the [EmailJS dashboard](https://dashboard.emailjs.com/), connect and test an email service under Email Services. Copy its service ID. Set a fixed sender and reply address that you control.
2. Under Account → Security enable API requests from non-browser applications for the [official Node SDK](https://github.com/emailjs-com/emailjs-nodejs). Enable private-key authorization for the account. Copy the public and private keys from account settings into the ignored apps/api/.env file only. Use a dedicated account if other applications rely on public-only access.
3. Create two distinct templates. In every template set **To Email** to `{{to_email}}`. Leave CC and BCC empty. Use fixed subjects and trusted brand text. Use the matching variable as the entire destination of a link or button. Keep an equivalent text link. Disable any tracking or URL rewriting that removes or records fragments.
4. Set the six variables below, save and restart the API. Nest derives links from FRONTEND_URL only. Use the real trusted web origin, with no trailing slash or path. Check the origin before any live send.

| API variable                       | Value or dashboard setting                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------- |
| MAIL_PROVIDER                      | emailjs for remote delivery, local for private development capture                  |
| EMAILJS_SERVICE_ID                 | Connected service ID                                                                |
| EMAILJS_PUBLIC_KEY                 | Account public key                                                                  |
| EMAILJS_PRIVATE_KEY                | Account private key                                                                 |
| EMAILJS_VERIFICATION_TEMPLATE_ID   | Verify your Pharmora email, with `{{verification_url}}` for registration and resend |
| EMAILJS_RESET_PASSWORD_TEMPLATE_ID | Reset your Pharmora password, with `{{reset_url}}` for recovery                     |

The two existing templates use these four base parameters.

| Template                | Parameters                                                  | Default minutes |
| ----------------------- | ----------------------------------------------------------- | --------------: |
| Verification and resend | `to_email`, `to_name`, `verification_url`, `expiry_minutes` |            1440 |
| Password recovery       | `to_email`, `to_name`, `reset_url`, `expiry_minutes`        |              15 |

### Optional staff invitations

Keep both IDs. In the existing verification template use a neutral subject such as “Your Pharmora account action”. Display the escaped server-supplied `{{action_label}}` prominently above a Continue button using the existing `{{verification_url}}` link. Remove wording that assumes every recipient is registering. Keep the recipient, expiry and fragment-preserving link settings above. Only after that change, set `EMAILJS_SHARED_INVITATIONS=true` in the API environment and restart the API. Password reset stays separate. Local mail needs no hosted template.

Invitation URLs use `/account/invitation#…`. Only a signed-in, verified account matching the invited address can accept within 24 hours. Registration and verification can run in a separate tab. Return to the original tab or reopen the email link. Resending invalidates the prior token. The API stores only a digest and never returns the link to the inviter.

Map the recipient to `{{to_email}}`, use escaped `{{to_name}}` in the greeting and display `{{expiry_minutes}}` in the expiry text. Nest takes the name and normalized address from the account, converts the configured lifetime from seconds to minutes, and builds the action URL from FRONTEND_URL. Open local development links on the machine running Pharmora. Never put credentials, raw token fields, arbitrary HTML or caller-controlled subjects into templates. EmailJS and the connected mail service process recipients and action URLs. Restrict access to provider history.

The API validates presence, format and distinct template IDs. Only a provider request can verify that the account authorizes them. To validate live delivery, first approve a test recipient, then register that address once or request a single resend for an existing unverified test account. Confirm provider acceptance in EmailJS history and receipt in the approved mailbox separately. A generic 202 acknowledges the application request only. If the provider rejects a request with 403, review non-browser access and account restrictions before attempting a resend. Avoid duplicate registrations.

The [EmailJS send limit](https://www.emailjs.com/docs/sdk/send/) is one request per second. Each outbound attempt reserves a Redis slot for 1.1 seconds across instances sharing the account and Redis. Existing per-action and per-address limits also apply. Busy callers wait for up to three additional slot checks. HTTP 429 and 5xx responses get one retry after 1.5 seconds. Permanent failures and ambiguous network timeouts are not retried automatically. The five-second response deadline does not cancel the underlying SDK request. Only HTTP 200 confirms acceptance. No durable retries are stored.

## Workflows

Register at /register. A normalized unique address receives a verification link. The account starts ACTIVE with platform role USER and onboarding PENDING. No tenant or membership is allocated. Duplicate registration receives the same 202 response. Sign-in requires verified email. To resend, open /verify-email and choose Resend verification.

With MAIL_PROVIDER=local in development, inspect the most recent matching JSON message in the private apps/api/.mail directory. Open the link in its text field locally. Treat the directory as a private mailbox, remove old messages after use and never share its contents. The automated authentication fixture explicitly selects local and captures messages in memory. Test configuration rejects external delivery. Provider failures produce a generic server log and never switch transports.

Verification and reset links carry a single-use secret in the URL fragment. The page removes the fragment and submits the value in the request body. Reopen the original link if you reload before submitting. Resending replaces the previous digest. Use /forgot-password to request recovery. Completed resets and authenticated password changes revoke all sessions and pending recovery links. Both record security audit events without sending a password-change email. This applies to EmailJS and local capture.

Sign in at /login. SUPER_ADMIN goes to /super-admin. Pending users go to /onboarding. Login and /auth/me return authorized pharmacy choices for completed accounts. One active owner choice leads to /[identifier]/admin. With zero or several choices, /account/security lists permitted links. The client builds paths from fixed routes and validated codes. Completing onboarding preserves the USER role and existing sessions. The account security page lists active sessions, supports revocation, changes passwords and signs out all devices.

## HTTP contract

| Method | Suffix                                            | Success                               |
| ------ | ------------------------------------------------- | ------------------------------------- |
| POST   | /register, /forgot-password, /resend-verification | 202                                   |
| POST   | /login                                            | 200 safe profile and cookies          |
| POST   | /refresh, /logout, /logout-all                    | 204                                   |
| POST   | /verify-email, /reset-password, /change-password  | 204                                   |
| GET    | /me, /sessions                                    | 200 current profile or owned sessions |
| DELETE | /sessions/:sessionId                              | 204 for an active owned session       |
| GET    | /super-admin                                      | 200 for SUPER_ADMIN only              |
| GET    | /session-state                                    | 200 cookie presence flags only        |

Validation failure returns 400, invalid authentication 401, denied authorization or CSRF 403, unknown or unowned session 404 and throttling 429. Swagger is available at http://localhost:3401/api/docs in development. Test mutations through the configured web origin.

## Session lifecycle

The pa cookie is scoped to /api/v1. Its HS256 JWT includes subject, session ID, issuer, audience and timestamps. The pr cookie is scoped to /api/v1/auth and holds a random opaque refresh token. Both are HttpOnly, SameSite=Lax, host-only and time limited. Secure is mandatory in production. No browser storage contains credentials.

A public presence check avoids needless requests when cookies expire. It grants no access. The API verifies signature, claims, active session and current verified account on protected requests. The client reads /me, coordinates refresh with one pending promise and Web Locks where available, and retries once. Refresh replaces the session within an Atlas transaction. Reusing an old rotated token invalidates its family, including a concurrently issued replacement. A race can require a fresh sign-in. Logout immediately revokes the current session. Signing out everywhere revokes all active sessions.

## Permissions and first administrator

Authentication is global by default. Mark exceptions with @Public(). Use @CurrentUser() and @PlatformRoles() for current identity and platform permissions. Tenant routes must resolve tenantId and declare @TenantRoles(). An active membership is required for that specific tenant. PHARMACY_OWNER, PHARMACIST and STAFF are independent of USER and SUPER_ADMIN. No automatic tenant override exists.

Provision a verified platform administrator only after verifying control of the address. Use an interactive PowerShell session in the repository root. The password prompt is masked. Environment input is short-lived and inherited by the command, so use a trusted machine.

```powershell
$env:ADMIN_NAME = Read-Host 'Full name'
$env:ADMIN_EMAIL = Read-Host 'Email'
$credential = Get-Credential -UserName $env:ADMIN_EMAIL -Message 'Set the administrator password'
try {
  $env:ADMIN_PASSWORD = $credential.GetNetworkCredential().Password
  pnpm --filter @pharmora/api provision
} finally {
  Remove-Item Env:ADMIN_PASSWORD, Env:ADMIN_EMAIL, Env:ADMIN_NAME -ErrorAction SilentlyContinue
  Remove-Variable credential -ErrorAction SilentlyContinue
}
```

The CLI validates input, refuses duplicates, hashes the password and audits provisioning. It cannot upgrade an existing user. No default administrator is seeded.

## Verification

Run pnpm test for configuration and isolated HTTP tests. Run pnpm --filter @pharmora/api test:auth with Atlas and Redis available for the live Supertest suite. It forces pharmora_test, generates isolated accounts, exercises the CLI and a test-only membership route and removes the associated records. The separate test:services command checks connectivity. Use pnpm lint, pnpm typecheck and pnpm build for release checks.

For a manual smoke test, register a development address, use the private mailbox to verify it, sign in, reload, inspect account security and sign out. Check that direct navigation to /onboarding redirects to login. Repeat at mobile width. External EmailJS delivery and physical devices require separate verification.

## Inactivity and browser restoration

The API policy in apps/api/src/auth/idle.ts limits inactivity to 30 minutes. The browser warning begins with two minutes left. The earlier of the idle deadline and the absolute family expiry always wins. Signing in initializes lastActivityAt. Existing refresh-session documents use their stored createdAt until activity or rotation writes the optional Date field. No backfill or environment setting is required. An older inactive login can require a new sign-in at rollout.

The global JWT guard checks the stored session on each protected request, including requests with an unexpired JWT. A request at the idle deadline is denied and the expired row is conditionally revoked. Refresh rejects expired records and clears cookies on invalid rotation. Rotation copies lastActivityAt and absolute expiry. Expiration is enforced on access even if no browser timer has run. Revocation is persisted on the next access or refresh when all clients are suspended. Existing reuse detection, origin checks, tenant and role checks remain in force.

- GET /api/v1/auth/me includes an idle clock. GET /api/v1/auth/idle reads the same clock without updating it.
- POST /api/v1/auth/activity requires the authenticated session and the regular mutation protections. It uses a server timestamp, a live-session predicate and a monotonic update. No client timestamp is accepted.
- The web client binds authenticated requests to a digest of the session family and checks for session changes across tabs. This identifier grants no access. BroadcastChannel and fallback storage events send update or logout signals. Other tabs request their own server clock. Web Locks and an in-tab promise coordinate token rotation.
- Authenticated owner, staff, platform and account pages track trusted pointer, keyboard, touch, input and wheel events. Activity writes are throttled to about one per 15 seconds per tab with a trailing update. Background data loads, automatic refresh, motion and visibility changes do not count. An open warning requires an explicit Stay Signed In action. A server response must confirm the new deadline.
- Normal visibility restoration revalidates without clearing the current workspace. Expired views are concealed pending the server check. Logout aborts pending authenticated requests, closes dialogs, starts local draft cleanup and navigates away. An offline device cannot clear HttpOnly cookies until it reconnects and receives a server response. Private navigation and API responses are excluded from the PWA cache.

Release verification is pending. Check expiry with a still-valid JWT, denied rotation, absolute expiry, concurrent rotation and activity, active and idle tabs, manual logout, account switching, offline recovery, history restoration, device sleep and unsaved forms in an isolated environment.
