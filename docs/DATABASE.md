# Atlas isolation

Only cluster0.le5r0ng.mongodb.net is configured. Supply a credentialed SRV URI without a database path. TLS and explicit Mongoose dbName are required. Atlas uses admin for credential authentication. No application operations target admin.

| Environment | MONGODB_DB_NAME | Effective database |
| ----------- | --------------- | ------------------ |
| development | pharmora_dev    | pharmora_dev       |
| test        | pharmora_dev    | pharmora_test      |
| production  | pharmora        | pharmora           |

MONGODB_TEST_DB_NAME must equal pharmora_test. Validation rejects mismatches before connecting. The standalone service check forces test mode. Application health checks only ping. The standalone test also creates a uniquely named probe collection in pharmora_test, inserts and reads a marker, and drops that collection in a finally block. Automatic collection and index creation are disabled.

Future collections should use plural snake_case names. Use BSON ObjectId references and a required tenantId for tenant-owned data. Put tenantId first in compound indexes for tenant queries and enforce tenant-local uniqueness with compound unique indexes. Verify referenced documents belong to the same tenant. Review indexes per module before migration.
