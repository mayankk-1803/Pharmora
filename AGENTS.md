# Pharmora engineering rules

- Implement only the explicitly approved module. Update PROJECT_STATUS.md with changes, evidence and blockers. Wait for approval before Module 02.
- Prohibit e-commerce, payments, ordering, shopping carts, customer accounts and delivery. No business schemas, authentication, registration, dashboards or jobs in Module 01.
- Use strict TypeScript, focused Nest modules, validated DTOs, shared UI tokens, keyboard accessibility, ESLint and Prettier. Keep infrastructure out of client bundles.
- Keep requests relative to /api/v1 on one origin. Reserve readable slugs for public pharmacies, six-digit IDs for admin routing and /super-admin for platform administration. Always authorize future tenant access server-side.
- Use only the designated Atlas cluster with explicit dbName. Development uses pharmora_dev, tests use pharmora_test and production uses pharmora. Never write to or clean production in tests. Never touch unrelated databases.
- Keep secrets local, redact errors and logs, require TLS, disable production Swagger and keep Redis private.
- Run pnpm lint, pnpm typecheck, pnpm test and pnpm build. Cover failure paths and distinguish mocked checks from live verification.
