# Module 09 — Compliance Readiness Engine

**Implementation complete. Verification deferred.** No legal certification, publishing changes, regulatory integrations, new dependencies or new environment variables.

- Added the [owner workspace and six endpoints](COMPLIANCE.md), live recommendations, versioned rule details, assessment history and dashboard metrics. The original six setup steps and inventory summary remain independent.
- [35 internal rules](COMPLIANCE_RULES.md) cover five categories. Weighted scores count each applicable rule once. Unknowns lower coverage and prevent a complete assessment. Critical findings remain visible separately.
- Added compliance_rules with unique code/version and applicability indexes, plus compliance_reports with tenant and pharmacy history, classification, idempotency and generation-window indexes. Startup seeds missing rules. Report creation and audit writes share a transaction. Existing data needs no destructive migration.
- API work covers src/compliance, Store, main, inventory date handling, website display service export and dashboard integration. Web changes cover admin/compliance, owner navigation and dashboard. Shared contracts and project documentation were updated.
- Access uses existing NestJS session and owner guards. Only the server selects rules and calculates scores. No private documents, findings or scores are added to public responses.

Live evaluation reads current records across collections. Concurrent edits can be reflected on different reads. Saved evidence is bounded to 40 examples per rule with full counts. File checks do not inspect document authenticity. Runtime behaviour, builds, isolation, performance and browser layouts remain unverified. Existing tests were left unchanged.
