import {
  Injectable,
  ConflictException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Store } from "../auth/store";
import { Tenants } from "../tenants/module";
import { InitializeWebsite } from "../websites/initialize";
import { Identifiers } from "./identifiers";
import { validateFinal, type Draft, type Result } from "./dto";
const pending = (id: string) =>
  ({
    _id: id,
    status: "ACTIVE",
    emailVerifiedAt: { $ne: null },
    platformRole: "USER",
    onboardingStatus: "PENDING",
  }) as const;
function duplicate(error: unknown) {
  const e = error as { code?: number; keyPattern?: Record<string, number> };
  return e?.code === 11000 ? e.keyPattern : undefined;
}
@Injectable()
export class Onboarding {
  constructor(
    private db: Store,
    private tenants: Tenants,
    private sites: InitializeWebsite,
    private ids: Identifiers,
  ) {}
  async read(userId: string): Promise<Draft> {
    if (!(await this.db.users.exists(pending(userId))))
      throw new ConflictException();
    const draft = await this.db.drafts.findOne({ userId });
    return {
      version: draft?.version ?? 0,
      currentStep: draft?.currentStep ?? 1,
      formData: draft?.formData ?? {},
    };
  }
  async save(userId: string, input: Draft): Promise<Draft> {
    const { currentStep, version, formData } = input;
    try {
      return await this.db.connection.transaction(async () => {
        // Serialize even a first insert against completion for the same account.
        if (
          !(
            await this.db.users.updateOne(
              pending(userId),
              { $inc: { __v: 1 } },
              { timestamps: false },
            )
          ).matchedCount
        )
          throw new ConflictException();
        if (!version) {
          await this.db.drafts.create({
            userId,
            currentStep,
            version: 1,
            formData,
          });
          await this.db.log("ONBOARDING_STARTED", userId);
        } else if (
          !(
            await this.db.drafts.updateOne(
              { userId, version },
              { $set: { currentStep, formData }, $inc: { version: 1 } },
            )
          ).matchedCount
        )
          throw new ConflictException();
        return { version: version + 1, currentStep, formData };
      });
    } catch (error) {
      if (duplicate(error)) throw new ConflictException();
      throw error;
    }
  }
  async complete(userId: string, version: number): Promise<Result> {
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        return await this.db.connection.transaction(async () => {
          const draft = await this.db.drafts.findOne({ userId, version });
          if (!draft) throw new ConflictException();
          const data = validateFinal(draft.formData);
          if (
            !(
              await this.db.users.updateOne(pending(userId), {
                $set: { onboardingStatus: "COMPLETED" },
              })
            ).matchedCount
          )
            throw new ConflictException();
          const { slug, available } = await this.ids.propose({
            name: data.name,
            city: data.address.city,
            locality: data.address.locality,
            slug: data.slug,
          });
          if (!available) throw new ConflictException();
          const adminCode = this.ids.code();
          const tenantId = await this.tenants.create(userId, data.name);
          const p = await this.db.pharmacies.create({
            ...data,
            description:
              data.description?.trim() ||
              [data.name, data.address.locality, data.address.city].join(", "),
            slug,
            adminCode,
            tenantId,
          });
          await this.db.aliases.create({ tenantId, pharmacyId: p._id, slug });
          await this.db.log("PHARMACY_CREATED", userId, tenantId);
          await this.db.memberships.create({
            tenantId,
            userId,
            role: "PHARMACY_OWNER",
            status: "ACTIVE",
          });
          await this.db.log("OWNER_MEMBERSHIP_CREATED", userId, tenantId);
          await this.sites.create(userId, tenantId, p.id);
          if (
            !(await this.db.drafts.deleteOne({ userId, version })).deletedCount
          )
            throw new ConflictException();
          await this.db.log("ONBOARDING_COMPLETED", userId, tenantId);
          return { adminCode, destination: "/" + adminCode + "/admin" };
        });
      } catch (error) {
        const key = duplicate(error);
        if (key?.adminCode || key?.slug) continue;
        if (key) throw new ConflictException();
        throw error;
      }
    }
    throw new ServiceUnavailableException();
  }
}
