# Pharmacy websites

A valid readable pharmacy slug maps to six pages. A public request requires an active pharmacy, an active matching tenant, a PUBLISHED website, a current publication version and a publication date that has arrived. Draft, unpublished and suspended sites return no public pharmacy data. Use [Publishing](MODULE_12_REPORT.md) at `/[identifier]/admin/publishing` to review, publish, unpublish, restore designs and change the public address.

| Page          | Browser path         | GET under `/api/v1/public/pharmacies/:slug` |
| ------------- | -------------------- | ------------------------------------------- |
| Home          | `/[slug]`            | Base path                                   |
| Medicines     | `/[slug]/medicines`  | `/medicines`                                |
| Drug licences | `/[slug]/licence`    | `/licences`                                 |
| Pharmacists   | `/[slug]/pharmacist` | `/pharmacists`                              |
| About         | `/[slug]/about`      | `/about`                                    |
| Contact       | `/[slug]/contact`    | `/contact`                                  |

## Private preview

The owner preview loads the saved [Website Studio draft](MODULE_10_REPORT.md). Use `/[identifier]/admin/appearance` to edit it and preview unsaved changes. Public slug routes read the activated design and approved images. A Studio save does not change the live design. Current approved business information, credentials and inventory remain dynamic. Historical addresses redirect to the current address only while the site is publicly accessible.

Choose **Preview website** in the dashboard, or open `/[identifier]/admin/website-preview` with the six-digit admin code. Switch viewport, navigate the site or refresh its data. Preview navigation stays inside the authenticated workspace. The desktop canvas can scroll horizontally in a narrow workspace.

Under **Display preferences**, review public details before approving them.

- Business name, pharmacy type, address, business phone, business email and weekly hours come from the pharmacy record. The local indicator handles multiple intervals, overnight closing and all-day schedules in Asia/Kolkata.
- Approve the description, establishment and hospital details as a group. WhatsApp has its own opt-in. Profile edits require renewed approval of these optional fields. Enter only services and facilities the pharmacy provides.
- Approve individual licence or pharmacist records. Editing a record, archiving it or changing its primary designation invalidates its version approval. Only active pharmacists qualify. Displayed credentials are owner supplied.
- Approving a logo or pharmacist photo creates a small metadata-stripped WebP from the attached Cloudinary original. Replacing the file requires fresh approval. Original files, medicine photographs, certificates, private contacts and notes stay private.
- Use [Inventory](INVENTORY.md) to opt medicines in. Search matches brand, generic name or composition. The directory supports category, form, alphabetical order and recent stock updates. The homepage features up to three eligible medicines with positive available stock. The directory never displays exact balances, prices, batches or ledger entries. Confirm availability directly.

Owner endpoints under `/api/v1/pharmacies/:adminCode/website` include GET `preview?section=home`, GET and PATCH `display`, and GET `choices?kind=licences` or `choices?kind=pharmacists`. Pages use one-based pagination with at most 50 rows. The medicines API accepts `q`, `category`, `form` and `sort` (name, brand-desc or recent).

The public renderer uses request-time data, canonical links, Open Graph metadata and homepage Pharmacy structured data. Filtered pages request no indexing. The sitemap consumes GET `/api/v1/public/pharmacies/index/slugs` and includes eligible sites only. Private previews are excluded.
