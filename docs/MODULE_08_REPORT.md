# Module 08 — Public Pharmacy Websites

**Implementation complete. Verification deferred.** No publishing controls, automatic publication, deployment, test changes or new dependencies.

- Implemented [six website routes, API contracts and private preview](PUBLIC_WEBSITES.md). Shared responsive components render the current pharmacy theme, actual business details, approved credentials, eligible stock and local hours.
- The Nest website module gates anonymous reads by slug, active pharmacy, tenant and publication. Owner reads and display changes use existing session and membership guards. Changes are scoped, validated, transactional and audited. Public projections omit private records, raw media identifiers and stock quantities.
- Existing collections gained website display settings and publication eligibility, record approval versions, optional WebP thumbnails and scoped indexes. No collection or data migration was added. DRAFT remains the default.
- API changes cover `src/websites`, application registration, management profile and schemas, media provider export, inventory queries and indexes, and dashboard aggregation. Web changes cover the identifier routes, shared renderer, owner dashboard and preview, robots and sitemap. Updated shared types, README, architecture, dashboard guide and tracker.

## Limitations

Published rendering is dormant for existing drafts. The directory offers up to 100 category choices. The sitemap currently covers up to 8,000 eligible pharmacies per document. Public thumbnails require working private Cloudinary access at approval time. Credentials and availability are informational. Module 07 and 08 runtime, security, build and browser verification remain deferred.
