import { Injectable, Module } from "@nestjs/common";
import { Store, StoreModule } from "../auth/store";
@Injectable()
export class Tenants {
  constructor(private db: Store) {}
  async owned(userId: string) {
    const ids = await this.db.memberships.distinct("tenantId", {
      userId,
      status: "ACTIVE",
      role: "PHARMACY_OWNER",
    });
    return this.db.tenants
      .find({ _id: { $in: ids }, status: "ACTIVE" })
      .distinct("_id");
  }
  async create(userId: string, name: string) {
    const tenant = await this.db.tenants.create({
      createdByUserId: userId,
      name,
    });
    await this.db.log("TENANT_CREATED", userId, tenant.id);
    return tenant.id as string;
  }
}
@Module({ imports: [StoreModule], providers: [Tenants], exports: [Tenants] })
export class TenantsModule {}
