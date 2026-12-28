# Security boundaries

Keep the Atlas URI only in the API environment or a deployment secret store. Never print it, place it in NEXT_PUBLIC settings or commit local environment files. Use distinct least-privilege Atlas accounts per environment, limit network access and rotate leaked credentials. Keep development and test accounts outside production. Tests must never clean production data.

Local Redis has no password and binds to IPv4 loopback. Keep it private. Helmet, 100 KB request body limits, DTO whitelisting, JSON request logs and generic errors are enabled. Swagger is development-only. The throttle uses process memory and the connecting IP. Before deploying behind a shared proxy, configure trusted proxy boundaries and distributed rate limits. Do not trust arbitrary forwarded headers.

Future private actions must enforce authenticated identity, role and tenant membership for every resource. Derive tenant context from verified server-side access and validate all object references. A slug or routing number grants no permissions.
