# Module 07 — Inventory Management

**Implementation complete. Testing and verification deferred.** The earlier 212-case result belongs to Module 06. Work under the earlier brief included preliminary checks before the scope changed. The original test files were restored. No result is claimed for the final implementation.

## Changes

- The former owner placeholder now opens a responsive catalogue, inventory and movement workspace. It includes private photos, editable packs, search, filters, pages, batch details, FEFO guidance, movement dialogs and archive controls.
- The [owner API](INVENTORY.md) adds catalogue and inventory controllers before the generic management routes. The existing session, membership, tenant, pharmacy and owner checks apply. Strict input schemas, scoped resource lookups, restricted projections and audit events protect private records.
- Four new collections use tenant and pharmacy prefixes. Unique indexes cover product identity in `medicine_catalog`, medicine in `inventory`, normalized batch number per item in `inventory_batches` and request key in `stock_movements`. Additional indexes support name, status, expiry, recent edits and history. Store initialization creates indexes. No destructive migration is required.
- [Stock movements](STOCK_MANAGEMENT.md) combine conditional balance changes, immutable history and audit entries in one transaction. Returns enter quarantine. Availability and expiry warnings are computed on read. Dashboard metrics and recent activity use pharmacy data. Setup still has six requirements, compliance remains unavailable and websites stay in DRAFT.

## Files

| Area          | Added or updated                                                                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| API           | `apps/api/src/inventory/{module,queries,rules,schema,service}.ts`, `main.ts`, `auth/store.ts`, `dashboard/{module,service}.ts`, `media/service.ts` |
| Owner UI      | `apps/web/app/[identifier]/admin/inventory/{page,editor,details}.tsx`, admin `page.tsx`, `welcome.tsx`, `uploads.tsx`                              |
| Contracts     | `packages/types/inventory.d.ts`, `dashboard.d.ts`, `index.ts`                                                                                      |
| Documentation | README, project tracker, dashboard, [catalogue](MEDICINE_CATALOG.md), inventory, stock management and this report                                  |

No new dependencies, secrets or environment settings. Existing Cloudinary credentials are required for photos. Temporary root development logs were removed. The existing ignore rule covers log files.

## Limitations

- Tracking mode and linked product conversions are fixed. Untracked stock requires manual expiry oversight. FEFO is advisory.
- Catalogue data and return inspection decisions are owner supplied. Public projection is internal only. No publishing, importing, compliance assessment or commerce was added.
- Browser behavior, final builds and end-to-end operation remain unverified. The unchanged dashboard, onboarding and browser checks still expect the prior unavailable inventory state and need review in the separate testing phase.
