import {
  Injectable,
  type OnModuleInit,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Store } from "../auth/store";
import type { ReadinessRule } from "../../../../packages/types/compliance";
import { defaults } from "./rules";
import { categories, risks } from "./schema";
import { z } from "zod";
const shape = z.object({
  ruleCode: z.string().regex(/^[A-Z_]{1,60}$/),
  evaluatorKey: z.string().max(60),
  category: z.enum(categories),
  severity: z.enum(risks),
  name: z.string().min(1).max(160),
  description: z.string().min(1).max(500),
  applicablePharmacyTypes: z.array(z.enum(["RETAIL", "HOSPITAL"])).min(1),
  configuration: z
    .object({ warningDays: z.int().min(1).max(365).optional() })
    .strict()
    .default({}),
  remediation: z.string().min(1).max(500),
  version: z.int().positive(),
  weight: z.int().min(1).max(100),
  isActive: z.boolean(),
  requirementType: z.literal("INTERNAL"),
  sourceReference: z.null().default(null),
});
@Injectable()
export class RuleCatalogue implements OnModuleInit {
  constructor(private db: Store) {}
  async onModuleInit() {
    // Insert only missing versions. Never overwrite an existing configuration or re-enable disabled rules.
    const seed = () =>
      this.db.connection.transaction(async () => {
        const versions = await this.db.complianceRules
          .find({
            $or: defaults.map(({ ruleCode, version }) => ({
              ruleCode,
              version,
            })),
          })
          .select("ruleCode version")
          .lean();
        const pending = defaults.filter(
          (d) =>
            !versions.some(
              (v) => v.ruleCode === d.ruleCode && v.version === d.version,
            ),
        );
        if (!pending.length) return;
        await this.db.complianceRules.insertMany(pending, { ordered: true });
        await this.db.logs.create({
          event: "READINESS_RULES_SEEDED",
          resourceType: "compliance_rules",
          fields: pending.map((r) => r.ruleCode + "@" + r.version),
        });
      });
    try {
      await seed();
    } catch (e) {
      if (!(e instanceof Error && "code" in e && e.code === 11000)) throw e;
      await seed();
    }
  }
  async active(): Promise<ReadinessRule[]> {
    // A disabled newest revision retires its rule, including all earlier versions.
    const rows = await this.db.complianceRules.aggregate([
      { $sort: { ruleCode: 1, version: 1 } },
      { $group: { _id: "$ruleCode", latest: { $last: "$$ROOT" } } },
      { $replaceRoot: { newRoot: "$latest" } },
      { $match: { isActive: true } },
      { $sort: { ruleCode: 1 } },
      { $limit: 101 },
    ]);
    const result = z.array(shape).max(100).safeParse(rows);
    if (!result.success) throw new ServiceUnavailableException();
    return result.data;
  }
}
