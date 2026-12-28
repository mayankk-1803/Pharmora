# Pharmora engineering rules

- Implement only the explicitly approved module. Update PROJECT_STATUS.md with changes, evidence and blockers. Module 04 covers public marketing. Wait for explicit approval before Module 05.
- Keep landing samples fictional and separate from tenant records. Label planned features clearly. Check slug collisions before adding platform paths and reserve those paths in the API.
- Prohibit e-commerce, payments, ordering, shopping carts, customer accounts and delivery. Keep sites in DRAFT. No publishing, dashboard, inventory, licensing or staff management. Only create a pharmacy via authorized onboarding.
- Use strict TypeScript, focused Nest modules, validated DTOs, shared UI tokens, keyboard accessibility, ESLint and Prettier. Keep infrastructure out of client bundles.
- Keep requests relative to /api/v1 on one origin. Reserve readable slugs for public pharmacies, six-digit IDs for admin routing and /super-admin for platform administration. Authorize every tenant request in NestJS. Scope data by tenantId and verify active membership, tenant, pharmacy and role. Run test:onboarding against pharmora_test with local mail.
- Use only the designated Atlas cluster with explicit dbName. Development uses pharmora_dev, tests use pharmora_test and production uses pharmora. Never write to or clean production in tests. Never touch unrelated databases.
- Keep secrets local, redact errors and logs, require TLS, disable production Swagger and keep Redis private.
- Keep authentication secure by default. Use @Public only for explicit exceptions. Verify server-side session and membership state, keep mail private and preserve origin checks. Run the isolated test:auth suite for authentication changes. Run pnpm lint, pnpm typecheck, pnpm test and pnpm build. Cover failure paths and distinguish mocked checks from live verification.
