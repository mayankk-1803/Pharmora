# Private Cloudinary storage

## Configuration

Use the backend-only apps/api/.env. Keep real values outside source control. Never expose credentials through Next public variables. Restart Nest after configuration. Use the existing designated Cloudinary account for isolated development and testing. Do not change production credentials or asset settings during tests.

```dotenv
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_FOLDER_PREFIX=pharmora
```

Supply all three credentials together. If all are absent, unrelated endpoints still work and storage requests fail closed. The prefix is a single alphanumeric, underscore or hyphen segment. Each generated key includes the prefix, NODE_ENV (development, test, production), tenant, pharmacy, a random UUID and safe extension. Original filenames are never provider identifiers.

## Access and limits

All operations use the normal owner guards, six-digit code and pharmacy-specific parent lookup. The base path is /api/v1/pharmacies/{adminCode}/{kind}/{id}/media. Use profile/self for a logo or licences/{id} and pharmacists/{id} for other records.

| Parent           | Available slots                                      |
| ---------------- | ---------------------------------------------------- |
| profile/self     | logo                                                 |
| licences/{id}    | certificate, renewal, support                        |
| pharmacists/{id} | photo, registration, qualification, renewal, support |

POST /{slot} with a single file field as multipart/form-data. One current file per slot. Replacements require X-Replace containing the current media ID. GET /{mediaId} delivers an attachment after rechecking ownership. DELETE /{mediaId} detaches a file. Archived records remain readable with their documents intact. File mutations require an unarchived parent.

Requests have bounded multipart size and a per-process limit of three simultaneous uploads before buffering. The existing Redis mutation limiter and global throttler also apply. Images accept JPEG, PNG and WebP up to 5 MiB. Supporting documents accept JPEG, PNG and PDF up to 10 MiB. Limits are centralized in apps/api/src/media/files.ts. Extension and declared MIME must match decoded format. Sharp decodes, rotates and re-encodes single images without EXIF. Inputs are limited to 16 million pixels and 6000 pixels per axis. Private display images fit within 640 pixels and supporting images within 4096 pixels without cropping or enlargement. Keep the source file separately because uploaded images are processed.

PDF checks include a header and termination marker, structural parsing, 1–200 pages and rejection of detected active content, embedded files and forms. Encrypted PDFs are unsupported. These checks are not malware scanning. Restrictive checks may reject legitimate interactive or signed PDFs. Use trusted test documents. Evaluate a dedicated scanner and isolated parsing before enabling untrusted production uploads.

## Delivery and recovery

The official Node SDK uploads raw assets with authenticated delivery and overwrite disabled. A server-only signed download request expires in 60 seconds. The API fetches over HTTPS from api.cloudinary.com with redirects disabled, a 20-second timeout and a byte bound. No provider URL or secret is returned to clients or stored as a permanent link. Browser responses are private, no-store attachments. React uses in-memory previews. Successful document access is audited without filenames or contents.

media_assets contains scoped parent and slot references, generated key, provider asset ID, sanitized filename, MIME, byte size, uploader, phase and timestamps. Indexes cover unique key, tenant/pharmacy/parent association and phase/retryAt. A STAGING row reserves a key before upload. A transaction touches the parent, checks the expected current file, attaches the staged row, retires the old row and writes the audit event. The ATTACHED row is the reference. There is no user-supplied provider ID or separate attach operation.

Cleanup claims only DELETE or expired STAGING rows. ATTACHED assets are excluded. A failed swap attempts immediate cleanup. Abandoned staging rows become eligible after 15 minutes. The API checks up to 20 due entries each minute outside pharmora_test and retries failed deletion after five minutes. A missing provider object is an idempotent success. The test suite invokes scoped cleanup directly. In an outage, check the provider credentials, namespace, network and due rows using authorized administration access. Restore service and verify the queue drains. For ambiguous network failures compare only the affected generated keys against live associations. Never bulk-delete a prefix, tenant folder or unrelated asset. Keep old prefixes available until pending work has been reconciled.

## Testing

Run pnpm --filter @pharmora/api test:cloud to upload a generated PNG and blank PDF in the test namespace, check unsigned access, compare downloaded bytes and remove those assets. The onboarding integration suite replaces provider methods for failure injection. Chrome uses the real provider when configured. See [manual review](PHARMACY_PROFILE.md).
