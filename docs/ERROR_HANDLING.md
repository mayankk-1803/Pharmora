# Error handling and recovery

## How a failure reaches the user

The API exception filter in apps/api/src/common/http.ts supplies optional operation codes and scoped record references. It logs request identifiers, HTTP status and a diagnostic category for server failures. Keep credentials, uploaded content and user details out of these logs.

The shared client passes the operation, status and response to apps/web/app/errors.ts. Only reviewed messages are shown. Field paths associate guidance with controls. Unknown failures use safe fallback text. The existing private session flow handles expiry and sign-in. Public authentication responses retain account privacy.

## Choosing a recovery action

- Use inline validation for correctable inputs. The feedback wrapper checks whether a caller has already presented an error before showing a failure toast.
- Retry reads from the current view. When a write cannot be confirmed, check the current record or movement history before submitting again.
- Use confirmation.tsx for blocked removal. Inventory links and staff lookups still require workspace access. Duplicate medicine links open separately to preserve edits.
- Let users review import history and correct files. Repeated rows inside one upload need a single source row. Upload failures allow another selection.
- Open the readiness review for blocked publication. Keep eligibility checks on the server.

## Implementation map

- Shared web files under apps/web/app include errors.ts, (auth)/client.ts, (auth)/direct-upload.ts, (auth)/form.tsx, confirmation.tsx, feedback.tsx, private.tsx, effects.css, onboarding/wizard.tsx and the root and identifier error boundaries.
- Workspace changes cover admin controls, removal, inventory page, details and editor, staff, uploads, import review and history, publishing and the Super Admin console, confirmation and records.
- API changes under apps/api/src cover common/http.ts, management/scope.ts, inventory queries, rules and service, workspace/staff.ts, imports service and worker, media/intents.ts and publishing/service.ts. The optional active inventory reference is defined in packages/types/inventory.d.ts.

## Manual verification still needed

Check both languages, keyboard focus, small screens, dark mode and reduced motion. Exercise expired sessions, denied access, unavailable records, simultaneous stock changes, tracked expired stock with holds, duplicate invitations and files, upload interruption and blocked publication. Confirm each failure produces one explanation, no success effect and no unintended write. Check successful archive and Undo separately.


## Simplified owner experience

Listing confirmations, catalogue, support and document reading use the existing message formatter. Reload current versions after conflicts. A failed document read leaves editor values intact. Autofill requires normal field validation and explicit save. Re-select expired documents, or remove the file to continue manually. If attachment fails after record creation, open the saved record and check its files before retrying. An expired or revoked ticket cannot accept a new suggestion. Mapping storage errors allow manual mapping. Existing physical-stock removal recovery is unchanged.

Credential reading distinguishes file validation, upload, retrieval, initialization, processing, sensitive content, unreadable text and expired review. Partial matches stay editable. Retry uses an available in-memory upload receipt or a scoped review intent. Manual entry keeps typed values. Save and attachment remain separate, so inspect the saved record before retrying a missing attachment.
