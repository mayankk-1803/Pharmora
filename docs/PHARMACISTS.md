# Pharmacist information

Open /[identifier]/admin/pharmacists. Use the [record API](DRUG_LICENCES.md) with kind pharmacists. Creating a professional record creates no login, membership, invitation or permission.

Example POST body

```json
{
  "name": "Example Pharmacist",
  "number": "DEMO-001",
  "authority": "Example Council",
  "state": "Uttar Pradesh",
  "qualification": "B.Pharm",
  "designation": "Pharmacist",
  "issued": "2023-01-02",
  "validity": "UNKNOWN",
  "category": "Full-time",
  "status": "ACTIVE",
  "start": "2024-01-01"
}
```

Name, number and registration authority are required. Number uniqueness is pharmacy-specific, including archived records. Category records Full-time, Part-time, Contractual or Other. Optional end cannot precede start. Contact phone, email and notes are private detail fields. Registration dates follow the licence date rules. Review counts include non-archived records with unknown, approaching or passed dates. Dates never change an association automatically.

POST /api/v1/pharmacies/{adminCode}/pharmacists/{id}/set-primary with the current version designates an active non-archived pharmacist. The operation updates the selected record version and the pharmacy's single primaryPharmacist reference in one MongoDB transaction. Concurrent designations serialize on that pharmacy. Deactivation or archive clears a matching reference transactionally. Restoration preserves the prior association status without restoring primary designation. A replacement is never selected automatically.

An association or designation is an internal owner decision. Registration authenticity, permissible arrangements and public disclosure require separate verification. No photographs or certificates are published. See [media security](MEDIA_STORAGE.md).
