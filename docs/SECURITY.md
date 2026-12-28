# Security boundaries

Keep the Atlas URI only in the API environment or a deployment secret store. Never print it, place it in NEXT_PUBLIC settings or commit local environment files. Use distinct least-privilege Atlas accounts per environment, limit network access and rotate leaked credentials. Keep development and test accounts outside production. Tests must never clean production data.

Local Redis has no password and binds to IPv4 loopback. Keep it private. Helmet, 100 KB request body limits, DTO whitelisting, JSON request logs and generic errors are enabled. Swagger is development-only. The throttle uses process memory and the connecting IP. Before deploying behind a shared proxy, configure trusted proxy boundaries and distributed rate limits. Do not trust arbitrary forwarded headers.

Private onboarding and pharmacy responses use no-store. Session cookies, active account checks, origin protection, Redis limits on writes and global throttling apply. X-Profile only checks for a stale tab after account switching. The authenticated session supplies the identity. Only active owners of active pharmacies in active tenants may access admin context. Unknown, inactive and foreign codes receive the same denial. Never add a SUPER_ADMIN bypass. Verify these boundaries with test:onboarding. See [multi-tenancy](MULTI_TENANCY.md).

Private actions must enforce authenticated identity, role and tenant membership for every resource. Derive tenant context from verified server-side access and validate all object references. A slug or routing number grants no permissions.

## Authentication controls

Argon2id hashes use 19 MiB, three iterations and one lane. Random refresh and recovery values have 32 bytes of entropy. Only SHA-256 digests are persisted in the database. The API excludes password hashes from ordinary queries and returns an explicit profile. Global guards enforce current state. Audit events contain user references and event names. HTTP logs omit request bodies, URLs, tokens and cookies.

Mutations require an exact frontend origin and X-Pharmora header. Rate limits combine Nest throttling and Redis per-action counters for the connecting IP and normalized email digest. Behind Next, requests can share the proxy IP. Configure trusted edge limits before exposing the service to public traffic. Generic responses reduce account disclosure but database work and EmailJS timing can differ. The local mailbox contains sensitive links and must stay outside version control and public serving paths. Use separate secrets for production and restrict access to audit records. See [authentication](AUTHENTICATION.md) for operating procedures.

## Module 02.1 mail boundary

Keep the EmailJS public key, private key, service ID and template IDs exclusively in apps/api/.env. Never use NEXT_PUBLIC variables, browser SDKs, client-supplied links or outgoing provider error bodies. Configure private-key authorization and restrict dashboard access. Rotate compromised keys and invalidate affected links. Template IDs come only from validated configuration. Nest sends only to the normalized account email. The name is user-provided account data. Render it as escaped text in the template and keep it out of message headers. Expiration is enforced by the database checks regardless of the displayed minutes. Provider acceptance and mailbox receipt are separate checks. A registration response does not attest to either. No public mail controller exists.

The Redis send gate uses a digest of the public key and stores no message, recipient or token. A Redis failure prevents unmetered EmailJS sends. Production rejects local mail at startup and never falls back. Treat the private development mailbox and delivery provider history as sensitive. Do not enable request-body or outbound SDK tracing for these flows. Restrict the configured web origin and preserve URL fragments in delivery.
