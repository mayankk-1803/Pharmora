# Stock management

All changes go through `InventoryService.move`. A request supplies a movement type, positive whole quantity, unit, reason, idempotency key and a batch ID exactly when tracking is enabled. Use a fresh key per intent. Retry an uncertain response with the original payload and key. Changing the actor, item or payload conflicts. After leaving the dialog, check history before resubmitting.

A transaction loads the scoped product, inventory and optional batch, resolves pack factors and checks both balances. Conditional updates match version and current physical quantity. The movement and audit entry commit with both updates. A scoped unique key prevents duplicate postings. Each entry retains the actor, reason, original input, conversion snapshot, physical and held balances and time. The application blocks ledger updates and deletes. Correct errors with compensating entries.

- Opening stock is the first movement per batch or untracked item. Stock in and adjustment in add physical units.
- Stock out, return out and adjustment out consume eligible units. A damaged or quarantine transfer keeps the physical count unchanged.
- Return in adds physical units directly to quarantine. Inspect condition and expiry before explicitly releasing. Expired tracked units cannot be released.
- Expired removal consumes expired free units. Damaged and quarantine removals consume their respective holds even after expiry.

Dates use Asia/Kolkata. An exact date remains valid through that day. A month-only value remains visible as YYYY-MM and is valid through the last day of that month. A separate comparison key determines expiry. The warning interval includes today and the configured 30, 60 or 90 day boundary. Only batches with physical stock count towards warnings. FEFO recommends the earliest unexpired batch with free stock.

Each read subtracts damaged, quarantined and expired free units from physical stock. Zero eligible units means OUT_OF_STOCK. Positive stock at or below threshold means LOW_STOCK. Higher quantities mean IN_STOCK. Archived items are UNAVAILABLE. Untracked items have no expiry dates, so the owner must monitor dates manually.
