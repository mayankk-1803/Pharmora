# Readiness rules

All 35 defaults are internal operational checks. No statutory reference or independent verification is claimed. The rule details view shows the effective version, criteria, severity, weight, threshold, remediation and outcome for the pharmacy type.

| Category      | Checks                                                                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Profile       | Business identity and type, required address fields, business contacts, weekly schedule, hospital and unit details for hospitals or an introduction for retail pharmacies     |
| Drug licences | Active record, number, type, authority, issue date, consistent validity, overdue and approaching dates, private evidence                                                      |
| Pharmacists   | Active association, primary designation, registration fields, qualifications, validity, overdue and approaching dates, registration or renewal documentation                  |
| Inventory     | Expired and expiring batches with physical stock, damage, quarantine, inconsistent expiry or balance data, manual oversight for untracked stock, low and empty eligible stock |
| Website       | Business details, optional introduction, stale approvals, services or facilities, approved logo and portraits, directory visibility                                           |

Dates use Asia/Kolkata. The due day is included in the warning window. Dates become overdue the next day. Month-only stock expiry uses the final day of the recorded month for comparisons. Licence and registration warnings default to 60 days and inventory to 30 days. These versioned warning windows are independent of the per-item inventory display setting. Unknown validity reduces coverage. Explicitly undated records are excluded from date-window checks. Document checks confirm attachment presence only.

## Scoring

Overall and category scores equal 100 times satisfied weight divided by applicable weight, rounded to an integer. A score of 100 requires every applicable rule to pass. Each rule counts once, even when many records are affected. Finding counts are per issue and can exceed rule counts.

- SATISFIED earns full weight. NEEDS_ATTENTION and CRITICAL earn zero.
- NOT_APPLICABLE is excluded. A category with no applicable weight has no score.
- UNABLE_TO_ASSESS stays in the denominator and earns zero. Coverage is the percentage of applicable rules assessed, rounded down. Missing evidence overrides the classification with Incomplete.
- With full coverage, 90–100 is Excellent, 75–89 Good, 50–74 Needs Improvement and below 50 Critical Attention. Critical findings are highlighted independently of score.

Low stock and optional public preferences are operational recommendations. DRAFT status has no penalty. Setup and publication do not depend on this score.

## Internal configuration

The API seeds missing rule code and version pairs during startup and audits additions. Add a higher version for changes. The highest version controls each code, including retirement via isActive. Active definitions use bounded integer weights (1–100) and warning windows (1–365 days). Evaluator keys dispatch only to typed functions in the API. Unknown evaluators are unassessable. Editable database expressions and owner rule mutations are unsupported. Historical reports retain the selected versions, weights, configured windows and outcomes.
