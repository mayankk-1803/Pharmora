# Drug licence records

## Archive and Undo

Archiving preserves identity, documents, declared status and date history. It snapshots current display and holder approvals and any primary designation. Versioned restoration checks current active status, issue and validity dates and applicable association dates before carrying forward approvals. Ineligible records remain private. The previous primary pharmacist can return only if still eligible and the position is vacant. No replacement is chosen automatically. Publication snapshots and compliance rules continue to apply. Use Archived to recover a record after the quick Undo period.

Open /[identifier]/admin/licences. Information is owner-declared. Form examples are editable suggestions. Pharmora performs no regulatory lookup, sufficiency determination, automatic renewal or notification.

## Record API

The base is /api/v1/pharmacies/{adminCode}/{kind}. Use licences here and pharmacists for the [parallel pharmacist API](PHARMACISTS.md). Swagger uses the shared kind parameter. Unknown kinds are rejected.

| Method | Suffix        | Input                                      |
| ------ | ------------- | ------------------------------------------ |
| GET    | collection    | Queries below                              |
| POST   | collection    | Editable fields at the top level           |
| GET    | /{id}         | Current entry and private file descriptors |
| PATCH  | /{id}         | Current version and sparse fields          |
| POST   | /{id}/archive | Current version                            |
| POST   | /{id}/restore | Current version                            |

Example POST body

```json
{
  "number": "EXAMPLE/001",
  "category": "Form 20",
  "name": "Example Health",
  "authority": "Example authority",
  "state": "Uttar Pradesh",
  "issued": "2025-02-01",
  "validity": "RENEWAL",
  "due": "2030-02-01",
  "status": "UNKNOWN",
  "notes": ""
}
```

Number, category and holder name are required. The stored display number is trimmed. Unicode NFKC normalization, whitespace removal and uppercase conversion provide the duplicate key. Punctuation remains significant. Each collection independently enforces uniqueness by tenant, pharmacy and normalized number including archives. Restore the historical record instead of duplicating it.

Record lifecycle derives from archivedAt. Archiving preserves documents and prevents edits and file mutations. Version mismatches or invalid transitions fail with 409. No owner-facing permanent delete exists. Declared licence statuses are ACTIVE, SUSPENDED, CANCELLED, SURRENDERED and UNKNOWN.

## Date indicators and queries

Use YYYY-MM-DD calendar dates. EXPIRY and RENEWAL require due. NONE (no specified expiry) and UNKNOWN (incomplete details) forbid due. A recorded date cannot precede issued. Passed means earlier than the pharmacy's current local date. Soon includes today through today plus RECORD_REMINDER_DAYS (default 30, range 1–365). Upcoming means later. Unknown and Unspecified are distinct. No indicator proves legal validity.

Queries accept page (1–99999), limit (default 20, maximum 100), literal search over name, normalized number or authority, category, status, dateStatus, archived=true for archived-only results, sortBy (name, number, due, createdAt or updatedAt) and sortOrder (asc or desc). Results include items, total, page and limit. List projections exclude notes and personal contacts. The UI requests twelve per page. Details include permitted private fields only after owner checks.

The drug_licences and pharmacists collections share versioned record structure. Each has compound indexes for unique normalized identity, archive plus updated date, and archive plus status and due date, all prefixed by tenantId and pharmacyId. A separate audit index supports tenant, pharmacy and creation time. No inventory or compliance collections were created.

See [file slots and delivery](MEDIA_STORAGE.md).
