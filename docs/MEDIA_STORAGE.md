# Private Cloudinary storage

## Image recovery and retention

The owner client sends a fresh removalId UUID with DELETE /api/v1/pharmacies/{adminCode}/{kind}/{id}/media/{mediaId}. A logo, medicine photo or dedicated credential website image enters DETACHED for five minutes. PATCH on the same path plus /restore requires the matching removalId, unexpired state, scoped active parent, accessible provider object and vacant slot. The transaction keeps the ID and its existing derivatives. Supporting documents and private portraits retain their separate workflow. There is no upload during restoration.

Website Studio uses PUT theme/draft with the expected revision. Removing a saved slot records draftRemovedBy and draftRecoveryUntil. Published theme references remain ATTACHED. Other removed theme images enter DETACHED. A same-owner restore into an empty slot checks the original theme, slot, provider ID, thumbnail, approval and recovery deadline. Explicit revocation remains separate. Unsaved selections retain the existing staging lifecycle. The 10-second toast is shorter than the storage lease. Pausing it cannot extend the lease. The existing sweeper claims expired DETACHED rows before provider deletion. No bulk cleanup is needed.

## Direct transfers and cleanup

Use the [JSON endpoints](ARCHITECTURE.md) for record media, medicine photos, logos, Studio hero and gallery slots and imports. Website Image creates the existing validated display derivative under the existing visibility and publishing rules. Private Documents, including certificates, do not grant website consent. Store permanent media with a different generated key after validation. Keep the existing attachment transaction and media cleanup.

The upload_intents collection indexes the unique generated key, due cleanup time and scoped actor creation time. Each initial OPEN intent expires after five minutes. Authorization includes user, tenant, pharmacy, purpose, slot or mode and replacement identity. An atomic claim changes OPEN to CHECKING. Completion verifies exact provider asset ID, public ID, authenticated raw delivery and byte count. A successful import transfers ownership to WORKER in its staging transaction. Credential review has a second bounded window described below. Other completions and rejections schedule CLEANUP. Crashed claims have a ten-minute lease. Abandoned OPEN rows expire without client action.

Every minute outside the test database, a sweep claims up to 24 due records with five-minute retry leases. It removes only generated temporary keys. The [Cloudinary upload signature](https://cloudinary.com/blog/video_uploads_with_cloudinary) can remain useful for an hour and does not bind file content or resource type. The provider may accept bytes that Pharmora will reject. Overwrite is disabled. A final sweep at or after 75 minutes removes authenticated raw, image and video variants before removing the intent. Monitor overdue cleanAt values and Cloudinary usage. Preserve failed cleanup records until the provider confirms deletion or absence. Do not bulk-delete folders.

The browser sees a publishable API key, scoped signature and upload endpoint. Keep the secret, private delivery signatures and provider errors out of client configuration and logs. Use TLS and server time synchronization. No unsigned preset is required.

## Configuration

Use the backend-only apps/api/.env. Keep real values outside source control. Never expose credentials through Next public variables. Restart Nest after configuration. Use the existing designated Cloudinary account for isolated development and testing. Do not change production credentials or asset settings during tests.

```dotenv
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_FOLDER_PREFIX=pharmora
```

Supply all three credentials together. If all are absent, unrelated endpoints still work and storage requests fail closed. The prefix is a single alphanumeric, underscore or hyphen segment. Each generated key includes the prefix, APP_ENV, tenant, pharmacy, a random UUID and safe extension. Original filenames are never provider identifiers.

## Access and limits

All operations use the normal owner guards, six-digit code and pharmacy-specific parent lookup. The base path is /api/v1/pharmacies/{adminCode}/{kind}/{id}/media. Use profile/self for a logo or licences/{id} and pharmacists/{id} for other records.

| Parent           | Available slots                                      |
| ---------------- | ---------------------------------------------------- |
| profile/self     | logo                                                 |
| licences/{id}    | website, certificate, renewal, support               |
| pharmacists/{id} | website, photo, registration, qualification, renewal, support |
| medicines/{id} | photo |

Legacy clients POST /{slot} with a single file field as multipart/form-data. One current file per slot. Replacements require X-Replace containing the current media ID. GET /{mediaId} delivers an attachment after rechecking ownership. DELETE /{mediaId} detaches a file. Archived records remain readable with their documents intact. File mutations require an unarchived parent.

Requests have bounded multipart size and a per-process limit of three simultaneous uploads before buffering. The existing Redis mutation limiter and global throttler also apply. Images accept JPEG, PNG and WebP up to 5 MiB. Supporting documents accept JPEG, PNG and PDF up to 10 MiB. Limits are centralized in apps/api/src/media/files.ts. Extension and declared MIME must match decoded format. Sharp decodes, rotates and re-encodes single images without EXIF. Inputs are limited to 16 million pixels and 6000 pixels per axis. Private display images fit within 640 pixels and supporting images within 4096 pixels without cropping or enlargement. Keep the source file separately because uploaded images are processed.

PDF checks include a header and termination marker, structural parsing, 1–200 pages and rejection of detected active content, embedded files and forms. Encrypted PDFs are unsupported. These checks are not malware scanning. Restrictive checks may reject legitimate interactive or signed PDFs. Use trusted test documents. Evaluate a dedicated scanner and isolated parsing before enabling untrusted production uploads.

## Delivery and recovery

The official Node SDK uploads raw assets with authenticated delivery and overwrite disabled. A server-only signed download request expires in 60 seconds. The API fetches over HTTPS from api.cloudinary.com with redirects disabled, a 20-second timeout and a byte bound. No private download URL or API secret is returned to clients or stored as a permanent link. Browser responses are private, no-store attachments. React uses in-memory previews. Successful document access is audited without filenames or contents.

media_assets contains scoped parent and slot references, generated key, provider asset ID, sanitized filename, MIME, byte size, uploader, phase and timestamps. Indexes cover unique key, tenant/pharmacy/parent association and phase/retryAt. A STAGING row reserves a key before upload. A transaction touches the parent, checks the expected current file, attaches the staged row, retires the old row and writes the audit event. The ATTACHED row is the reference. The client cannot choose a permanent storage key.

Cleanup claims due DELETE, expired STAGING and expired DETACHED rows. ATTACHED assets are excluded. A failed swap attempts immediate cleanup. Abandoned staging rows become eligible after 15 minutes. The API checks up to 20 due entries each minute outside pharmora_test and retries failed deletion after five minutes. A missing provider object is an idempotent success. The test suite invokes scoped cleanup directly. In an outage, check the provider credentials, namespace, network and due rows using authorized administration access. Restore service and verify the queue drains. For ambiguous network failures compare only the affected generated keys against live associations. Never bulk-delete a prefix, tenant folder or unrelated asset. Keep old prefixes available until pending work has been reconciled.

## Testing

Run pnpm --filter @pharmora/api test:cloud to upload a generated PNG and blank PDF in the test namespace, check unsigned access, compare downloaded bytes and remove those assets. The onboarding integration suite replaces provider methods for failure injection. Chrome uses the real provider when configured. See [manual review](PHARMACY_PROFILE.md).

## Private credential review

Under `/api/v1/pharmacies/:adminCode/:kind`, only owners can stage a licence or pharmacist certificate. The supported kinds are `licences` and `pharmacists`.

1. POST `draft/media/read/intent`, transfer once to authenticated Cloudinary raw storage and POST `draft/media/read/complete`. The API verifies and inspects the bytes. A conditional update transitions the original intent to a review purpose with a 15-minute expiry, SHA-256 digest and queue state. This preserves the cleanup lease and prevents another scan completion.
2. The database-prefixed BullMQ queue `credential-reading` receives scoped IDs and kind. The worker rechecks account, owner membership, tenant and pharmacy, verifies the bytes, and runs the bundled English reader. GET `draft/media/read/:intent` returns the requesting owner's phase, available PDF progress and extracted candidates. Optional upload intent fields are credentialHash, scanPhase, scanProgress, scanAttempt, scanError and suggestions. Results are removed on consumption or by the cleanup sweep. No OCR text goes into job payloads.
3. The owner reviews and saves through the existing record endpoint. POST `:id/media/attach/review` consumes the intent and asset ID, checks the same actor and scope, verifies the hash again and stores the private certificate or registration through Media.save. The sanitized permanent asset is separate from temporary storage. No website consent follows. Record creation and attachment are separate operations. On partial failure inspect the saved record and retry only missing attachments.

### Recognition and review

Both flows accept JPEG, PNG and PDF up to 10 MB. The licence certificate slot also accepts WebP. PDFs must be intact, unencrypted and at most five pages for reading. Existing private-file validation, authenticated download, tenant and owner checks and automatic cleanup remain in force.

The worker first checks native PDF text with PDFium. Weak text layers use bounded page rendering and local English Tesseract. Sharp honors EXIF orientation, estimates small skew, normalizes contrast, sharpens and enlarges small scans. A second pass can use median noise reduction, local thresholding, edge masking and sparse-text segmentation. Processing uses at most two full-page recognition passes per page and up to two additional licence-only crops for a missing or low-confidence category or number with 45 seconds per recognition and a 20-second initialization deadline. Native text and OCR passes are bounded to 500 lines each. The original credential bytes remain private.

Credential parsing separates column labels and scores matching words independently of decorative marks where word confidence is available. Combined form categories and slash suffixes stay intact. The owner can accept an uncertain suggestion at its field and compare it with the original. Detected details count distinct candidate types. Filled controls count grouped notes once and include the validity selector when set.

Only unambiguous results scoring at least 85 fill untouched fields. Native PDF text scores 100 for transcription only. Neither score establishes authenticity or accuracy. Multiple licence numbers require selection. Ambiguous dates and categories stay under review while independent details can fill. An explicit validity interval can supply its end date. A start date alone never establishes an expiry or issue date. Establishment where applicable, premises, named pharmacist, pharmacist registration and validity start use editable private notes. Corrections take precedence over results arriving later. The owner must review and save. A scan cannot approve credentials or change website visibility.

### Recovery and diagnostics

POST `draft/media/read/:intent/retry` resumes polling for a running job or atomically claims a finished review for a rescan. There are up to four queued attempts including the first. The 15-minute review deadline never extends. A failed private download during initial completion can retry the verified transfer receipt within the original five-minute intent. Replace or remove the document after expiry. Selecting manual entry stops browser polling and detaches the pending file from the form. Background work and private cleanup may still finish.

Structured server diagnostics report stage, elapsed milliseconds, error category and candidate count. Do not log file contents, filenames, extracted text, identifiers, signed URLs or tokens. Check processing, authorization, retrieval, decoding and English resource availability separately. Use a private Redis instance and deploy all API and worker processes together. The Docker context must include the specific worker source at apps/api/src/media/credentials.ts while still excluding credentials and environment files.
