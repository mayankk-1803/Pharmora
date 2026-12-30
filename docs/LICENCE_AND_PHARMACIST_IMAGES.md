# Licence and pharmacist images

## Private upload

Choose a JPEG, PNG or WebP while creating the record. The form limits the optional image to 5 MiB and offers preview and square portrait crop. The record is saved first to obtain a scoped ID. If upload fails, retry only the image in Manage documents. The edit and detail forms use the same private upload controls. Changes there save immediately and independently of text edits. Existing certificate management retains its 10 MiB document policy including PDF. Photos use the 5 MiB image policy.

The current owner endpoint under /api/v1/pharmacies/:adminCode/:kind/:id/media checks parent, tenant, pharmacy, slot and replacement ID. Existing content validation and image processing run server-side. Cloudinary keys and originals stay private. The service stages the new asset, saves its provider reference and switches attachments in a transaction. Old assets are queued for cleanup after a successful swap. Failed staging uses the existing retry cleanup. Attachment changes and approval or withdrawal are audited.

## Approval

1. Approve the text record in Website Preview → Display preferences. Decide separately whether to include the licence holder. Leave the image private if only text should appear.
2. Review the image. For licences cover sensitive portions with solid masks. Dashed selection rectangles do not redact content. Only the rendered first page is used for PDF. For photographs check framing and obtain permission.
3. Check the specific public-image permission and confirm. Owner-only website/image-preview and website/display validate the scoped asset, consent, record version and current eligibility. Thumbnail previews are authenticated derivatives. Public projections contain only approved derivatives.
4. Review in Studio and use the existing Publishing action. New image approval IDs must be included in the published version. Replacement gets a new private asset and needs a new approval. Revoke the image to retain text, or hide the record to withdraw both. A revoked image is excluded from future responses. Copies already delivered to a browser are beyond server control.

## Manual checks

On private non-production data check create, edit, crop, invalid MIME, oversized files, interrupted upload, replacement failure, removal, audit and cleanup. Confirm a second tenant and a non-owner cannot access private media. Check consent rejection, invalid dates, lapsed credentials, masking, zoom, placeholders, approval without an image, replacement and withdrawal against preview and an authorized published fixture. Inspect public HTML and API responses for private URLs or document fields. No Cloudinary or database writes were performed during implementation.

## Public website redesign

The owner credential status endpoint distinguishes private uploads, pending publication, live images and hidden attachments. The uploader also identifies missing files. Check the current record approval, image consent and published revision separately. Follow [the owner steps](PUBLIC_WEBSITE_REDESIGN.md#owner-steps).

## Development diagnosis before changes

The active revision 1 was published 2026-12-29 05:55 UTC without a credential approval list. Both attached assets were created the following day at 08:59 and 09:01 UTC. Both owner records match publicVersion. Both approved assets have new approval IDs, valid WebP data URLs and matching tenant and owner references. The same About service returned both photos for the draft projection and neither for revision 1. Its snapshot filter resolves missing lists to an empty set for versioned images. This occurs before serialization and is independent of the browser. A missing list cannot authorize later uploads. Publish a new revision once through the existing owner workflow. Do not re-upload, reapprove, patch history or turn missing lists into wildcard access.

## Credential and medicine follow-up

The approved derivatives are inline WebP data URLs stored in the asset record. Original authenticated raw Cloudinary resources stay private. There is no separate public signed URL, expiration, image-host allowlist or HTTP image request to validate. The public projection reads only currently attached, eligible slots, with snapshot inclusion for approvals carrying IDs. Existing valid legacy derivatives without an ID retain compatibility. Identical approved bytes retain their ID. The owner can review pending images in Display preferences and Publishing. A new attachment needs fresh approval. Withdrawal clears the derivatives and removes access through subsequent projections, including historical layouts. Already downloaded bytes cannot be recalled.
