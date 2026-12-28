# Internal readiness

Open **Compliance Readiness** at `/[identifier]/admin/compliance` as a pharmacy owner. Pharmora uses owner-provided records to help organise follow-up work. **An assessment does not establish legal or regulatory compliance.** No government records are queried. Nothing is published, approved, removed or corrected automatically.

The overview and dashboard recalculate readiness on request. Refresh after making changes, or when reviewing an open page on a new day. Open a category to see its recommendations. Filter by severity, status, due date or text. Expand a finding to see the affected record, reason and suggested action. Follow its link to the relevant administration page. Corrected issues disappear on reassessment. Optional information can remain private.

**Run Assessment** saves the current results. History filters use the assessment date in India. A report preserves scores, counts, rule versions and up to 40 example findings per rule. A truncation notice indicates more findings were counted. Full live findings are paginated. A report reflects the records read during assessment and does not change when underlying records change.

## Owner API

Base path `/api/v1/pharmacies/:adminCode/compliance`. The existing verified session, active membership, tenant, pharmacy, owner and mutation-origin checks apply. Results are private and use no-store responses.

| Method | Path                | Purpose                                                      |
| ------ | ------------------- | ------------------------------------------------------------ |
| GET    | `summary`           | Current scores, issue counts, coverage and latest saved date |
| GET    | `rules`             | Applicable rule definitions and current outcomes             |
| GET    | `findings`          | Current recommendations and summary                          |
| POST   | `assess`            | Save a report and audit event together                       |
| GET    | `reports`           | Saved assessments, newest first                              |
| GET    | `reports/:reportId` | Pharmacy-scoped snapshot                                     |

Lists accept page and limit (15 by default, maximum 50), category, severity and status. Rules and findings accept q. Findings and reports accept from and to as inclusive YYYY-MM-DD dates. History uses readiness classification for status. Category and severity in history must match the same recorded issue.

Submit only a UUID idempotencyKey for assessment. Retry the same request with the same key. A pharmacy has a 30-second cooldown, a unique generation window and a Redis rate limit. Existing reports can be reopened without creating another snapshot. No owner endpoint modifies rules or accepts a score.

See [rules and scoring](COMPLIANCE_RULES.md).
