# Owner inventory

## Removal with remaining stock

Known physical balances and active catalogue links intercept removal before submission. The API still checks inventory and individual batches during the transaction. A stock rejection opens the same Cannot remove medicine dialog with Cancel and Manage Stock. A linked record with no physical stock requires inventory archival first.

The total is physical stock in the medicine’s base unit. Available, damaged and quarantined units are counted once. The remainder is expired stock outside those holds. Expired batch counts are never added to quantities. If the latest balance cannot be read, the dialog omits unverified quantities. Manage Stock selects the inventory record and focuses its batches or stock controls. Adjustment permissions still apply. Only successful removal offers Undo.


## Recoverable archive

Quick Undo and the Archived filter both use the existing versioned POST endpoints. A manage grant is required. Inventory archive and restore check on-hand, damaged and quarantined units on the parent and all scoped batches in the transaction. Resolve real stock through normal operations. No movements are synthesized. The catalogue cannot be archived over active inventory, and inventory restore requires its active catalogue record. The same ID, batches, movements and import attribution survive. Archive records previouslyVisible and hides the item. Only an active owner restore can recover that flag. Public projection filters still apply.

Open `/[identifier]/admin/inventory` as an active pharmacy owner. Add a [catalogue medicine](MEDICINE_CATALOG.md), link it to inventory and choose a permanent tracking mode. Set thresholds in base units and enter optional INR prices per unit. The API uses integer paise. For tracked medicines register an empty batch before recording [stock movements](STOCK_MANAGEMENT.md). Batch number and expiry lock after the first movement.

Use summary cards to filter stock. Search by name, ingredient, manufacturer, category or identifier. Details includes settings, stock states, batch actions and history. Archive requires zero physical units. Visibility controls eligibility for website display and owner previews. The internal public projection omits quantities, prices, identifiers, assets, supplier data and history. The [website service](PUBLIC_WEBSITES.md) applies publication and tenant checks before displaying this projection.

## Owner API

Relative to `/api/v1/pharmacies/:adminCode`. Requests use the existing session and origin protections. Writes return the resource ID. Edits submit complete editable fields and the current version. Archive and restore submit the version.

| Path                                               | Methods                |
| -------------------------------------------------- | ---------------------- |
| `medicines`, `inventory`                           | GET list, POST create  |
| `medicines/:id`, `inventory/:id`                   | GET detail, PATCH edit |
| Each detail path plus `/archive` or `/restore`     | POST                   |
| `medicines/:id/media/photo`                        | POST private image     |
| `medicines/:id/media/:mediaId`                     | GET, DELETE            |
| `inventory/summary`, `inventory/movements`         | GET                    |
| `inventory/:id/batches`, `inventory/:id/movements` | GET list, POST create  |
| `inventory/:id/batches/:batchId`                   | PATCH metadata         |

Lists accept page and limit (default 15, maximum 50). Catalogue and inventory support q, form, archived and sort. Inventory adds stock and visibility filters. History accepts type and batchId. Responses contain items, page, limit and total. Field errors identify invalid inputs. Conflicts include duplicate identities, stale versions and insufficient stock.

Use [Smart Import](MODULE_11_REPORT.md) at `/[identifier]/admin/imports` for private stock sheets and scanned inventory. Review mapped values and quantity conversions before approving. Application is a separate owner action. The same catalogue, batch and movement services handle approved rows. Optional PTR and PTC prices use INR per base unit alongside the existing price fields.


## Simplified owner experience

The existing tracked flag selects batch versus non-batch physical inventory. Both use the movement ledger. A new immutable availabilityOnly flag on newly attached non-batch records distinguishes listings. Absent means physical. POST pharmacies/:adminCode/inventory/availability requires adjust permission, 1–50 distinct IDs, current versions and explicit booleans. Every row must be active, in scope, availability-only and free of physical or held quantities. A stale target aborts the transaction. Confirmation updates listedAvailable and confirmedAt and audits each change. Bulk action reconfirms previously answered listings on the current page. No quantities are inferred.

After seven days, the next projection shows an unconfirmed status. Reported availability is indicative. Public visibility remains an independent owner decision. Physical movements and stock imports reject listings. No in-place tracking conversion is offered. Verify the intended model before attaching a product. Retain any existing ledger and use existing archive safeguards. Do not roll back to an older API that treats listings as physical inventory.

The dashboard adds recently reported available listings to physical in-stock and low-stock counts. Inventory filters REPORTED_AVAILABLE, REPORTED_UNAVAILABLE and NOT_RECENTLY_CONFIRMED use existing derived statuses. No quantity is created by reporting availability. The catalogue picker fills a selected product and preserves user-edited fields. Choosing a different result replaces previous unedited suggestions.
