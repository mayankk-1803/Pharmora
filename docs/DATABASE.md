# Atlas isolation

Only cluster0.le5r0ng.mongodb.net is configured. Supply a credentialed SRV URI without a database path. TLS and explicit Mongoose dbName are required. Atlas uses admin for credential authentication. No application operations target admin.

| Environment | MONGODB_DB_NAME | Effective database |
| ----------- | --------------- | ------------------ |
| development | pharmora_dev    | pharmora_dev       |
| test        | pharmora_dev    | pharmora_test      |
| production  | pharmora        | pharmora           |

MONGODB_TEST_DB_NAME must equal pharmora_test. Validation rejects mismatches before connecting. The standalone service check forces test mode. Application health checks only ping. Authentication uses the six collections below. The standalone test also creates a uniquely named probe collection in pharmora_test, inserts and reads a marker, and drops that collection in a finally block. Automatic collection and index creation are disabled.

Future collections should use plural snake_case names. Use BSON ObjectId references and a required tenantId for tenant-owned data. Put tenantId first in compound indexes for tenant queries and enforce tenant-local uniqueness with compound unique indexes. Verify referenced documents belong to the same tenant. Review indexes per module before migration.

## Module 02 collections

Mongoose explicitly builds the following indexes during authentication startup. The server requires transaction support and permissions to create these indexes.

| Collection                | Indexes in addition to _id                                                      |
| ------------------------- | ------------------------------------------------------------------------------- |
| users                     | Unique normalized email                                                         |
| memberships               | Unique userId and tenantId pair                                                 |
| refresh_sessions          | Unique tokenHash, sessionFamilyId, compound userId and revokedAt, TTL expiresAt |
| email_verification_tokens | Unique tokenHash, partial unique userId for unused links, TTL expiresAt         |
| password_reset_tokens     | Unique tokenHash, partial unique userId for unused links, TTL expiresAt         |
| audit_logs                | userId                                                                          |

All TTL indexes expire at the stored instant with expireAfterSeconds zero. Requests check expiry independently of background deletion. Sessions retain the original family expiry during rotation. Auth records reference user ObjectIds. No pharmacy is created by registration. Tests clean up only their generated accounts, drafts and related tenant records.

## Onboarding collections

| Collection        | Indexes beyond _id                                |
| ----------------- | ------------------------------------------------- |
| tenants           | None initially                                    |
| pharmacies        | Unique adminCode, unique slug, nonunique tenantId |
| onboarding_drafts | Unique userId                                     |
| themes            | Unique pair of tenantId and pharmacyId            |
| websites          | Unique pharmacyId                                 |

The existing unique memberships pair remains in force. Startup uses createIndexes without dropping existing indexes. Tenant audit events reference tenantId. See [relationships](MULTI_TENANCY.md) and [transaction rules](ONBOARDING.md).
