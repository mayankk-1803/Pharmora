# Tenant isolation

A user reaches a pharmacy through an active membership in its tenant. The first pharmacy creates one tenant. The tenantId index on pharmacies allows later branches. Authorization currently applies to the tenant as a whole. Branch-specific grants are outside Module 03.

| Record            | Links and purpose                                                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| tenants           | createdByUserId identifies the creator. ACTIVE and SUSPENDED control access.                                         |
| memberships       | Unique userId and tenantId pair. PHARMACY_OWNER is the only role accepted by the private admin route.                |
| pharmacies        | tenantId links to the tenant. The nested address, contact details and seven daily schedules belong to this location. |
| themes            | tenantId and pharmacyId identify the Clinical Premium configuration.                                                 |
| websites          | tenantId, pharmacyId and themeId link the unpublished DRAFT to the same scope. publishedAt is null.                  |
| onboarding_drafts | Only userId is known before creation. No tenant exists yet.                                                          |

References are BSON ObjectIds. The creator field conveys no access by itself. The user's platform role stays USER. A platform administrator has no automatic access.

## Routes and policy

Nest authenticates the session and checks live verified account state. For /[identifier]/admin, Next rejects malformed codes before rendering. The browser requests /api/v1/pharmacies/admin-context/{adminCode}. The existing membership guard resolves an active pharmacy and checks its tenant and the user's active membership. The role guard checks PHARMACY_OWNER. The controller uses the resolved tenantId and adminCode together and returns a limited projection. Unknown and unauthorized codes receive HTTP 403. Signed-out users see the login page. The private shell contains no embedded business records and is marked noindex.

Login and /auth/me resolve permitted choices from active memberships, active tenants and active pharmacies. Multiple choices route to account security for selection. Zero choices also lead there. No redirect URL is accepted from the browser.

## Identifiers

The server uses Node crypto.randomInt(100000, 1000000) and stores an immutable six-character string. A unique index arbitrates collisions. A duplicate code restarts the entire transaction with a fresh draw. Six unsuccessful attempts return 503. The code grants no access.

Public slugs are separate. Generated suggestions normalize punctuation, whitespace and accents, then try the name, city or locality suffixes and bounded numeric alternatives. Names without Latin letters can use a pharmacy fallback or an owner-supplied Latin slug. Explicit slugs require lowercase ASCII words or digits separated by single hyphens, a letter, at most 80 characters and no reserved route. The unique index and final availability check protect against races. Changing a suggestion does not publish or reserve it before completion.

Run the isolated tests in [Onboarding](ONBOARDING.md) to exercise these boundaries.
