import { z } from "zod";
import type {
  ReadinessRule,
  Finding,
  RuleStatus,
  ReadinessCategory,
} from "../../../../packages/types/compliance";
import { windowDates } from "../management/rules";
import { expiryEnd } from "../inventory/rules";
import type { Evidence } from "./evidence";
import { known, type Code } from "./rules";
type Check = {
  record: string;
  detail: string;
  date?: string;
  unknown?: boolean;
};
type Outcome = Check[] | null;
type Credential = Evidence["licences"][number];
const paths: Record<ReadinessCategory, Finding["path"]> = {
  PROFILE: "profile",
  LICENCES: "licences",
  PHARMACISTS: "pharmacists",
  INVENTORY: "inventory",
  WEBSITE: "website-preview",
};
const date = z.iso.date();
const valid = (v?: string | null) => !!v && date.safeParse(v).success;
const dated = (r: Credential) => ["EXPIRY", "RENEWAL"].includes(r.validity);
const label = (r: Credential) =>
  [r.name, r.number].filter(Boolean).join(" · ") || "Unnamed record";
const problem = (
  record: string,
  detail: string,
  due?: string | null,
  unknown = false,
): Check => ({ record, detail, date: due || undefined, unknown });
function checkRows<T>(rows: T[], fn: (r: T) => Check | undefined): Outcome {
  if (!rows.length) return null;
  const problems: Check[] = [];
  for (const row of rows) {
    const issue = fn(row);
    if (issue) problems.push(issue);
  }
  return problems;
}
export function evaluators(data: Evidence, now: Date) {
  const {
    p,
    missing,
    validHours,
    licences,
    staff,
    stock,
    batches,
    byId,
    totals,
    web,
    preferences,
  } = data;
  const active = licences.filter((r) => r.status === "ACTIVE");
  const name = p.name || "Pharmacy";
  const { today } = windowDates("Asia/Kolkata", 0, now);
  function test(ok: unknown, detail: string, record = name): Check[] {
    return ok ? [] : [problem(record, detail)];
  }
  function incomplete(
    rows: Credential[],
    keys: (
      "number" | "name" | "category" | "authority" | "issued" | "qualification"
    )[],
  ) {
    return checkRows(rows, (r) => {
      const absent = keys.filter((k) => !r[k]?.trim());
      if (absent.length)
        return problem(label(r), "Missing " + absent.join(", "));
    });
  }
  function documents(rows: Credential[], kind: string, slots: string[]) {
    return checkRows(rows, (r) => {
      if (
        !slots.some((slot) =>
          data.docs.has(kind + ":" + String(r._id) + ":" + slot),
        )
      )
        return problem(
          label(r),
          "No matching private supporting document is attached.",
        );
    });
  }
  function dates(rows: Credential[]) {
    return checkRows(rows, (r) => {
      if (
        (r.issued && (!valid(r.issued) || r.issued > today)) ||
        (r.due && (!valid(r.due) || (!!r.issued && r.issued > r.due))) ||
        (!dated(r) && r.due)
      )
        return problem(
          label(r),
          "Review inconsistent or future issue dates and validity information.",
          r.due,
        );
      if (
        !["NONE", "EXPIRY", "RENEWAL"].includes(r.validity) ||
        (dated(r) && !r.due)
      )
        return problem(
          label(r),
          "Validity or due date is unknown.",
          undefined,
          true,
        );
    });
  }
  function deadlines(rows: Credential[], days?: number) {
    const { until } = windowDates("Asia/Kolkata", days ?? 0, now);
    return checkRows(
      rows.filter((r) => dated(r) && valid(r.due)),
      (r) => {
        const due = r.due!;
        if (days ? due >= today && due <= until : due < today)
          return problem(
            label(r),
            (r.validity === "RENEWAL" ? "Renewal" : "Expiry") +
              (days ? " within " + days + " days." : " date has passed."),
            due,
          );
      },
    );
  }
  const items = stock.filter((i) => i.onHand > 0);
  const product = (i: Evidence["stock"][number]) =>
    i.name || "Inventory item " + String(i._id).slice(-6);
  const batchLabel = (b: Evidence["batches"][number]) =>
    product(byId.get(String(b.inventoryId))!) + " · Batch " + b.number;
  const usable = (b: Evidence["batches"][number]) =>
    !!b.expiry &&
    (valid(b.expiry) || /^\d{4}-(0[1-9]|1[0-2])$/.test(b.expiry)) &&
    expiryEnd(b.expiry) === b.end;
  function batchDates(days?: number) {
    const { until } = windowDates("Asia/Kolkata", days ?? 0, now);
    return checkRows(batches.filter(usable), (b) => {
      const due = b.end!;
      if (days ? due >= today && due <= until : due < today)
        return problem(
          batchLabel(b),
          days
            ? "Expiry within " + days + " days."
            : "Expired batch still has stock.",
          b.expiry,
        );
    });
  }
  const website = (ok: unknown, detail: string) =>
    preferences
      ? test(ok, detail)
      : [
          problem(
            name,
            "Website preferences are unavailable.",
            undefined,
            true,
          ),
        ];
  const checks: Record<Code, (days: number) => Outcome> = {
    BUSINESS: () =>
      test(
        p.name?.trim() && ["HOSPITAL", "RETAIL"].includes(p.pharmacyType),
        "Business name or pharmacy type is missing.",
      ),
    ADDRESS: () => {
      const fields = missing.filter(
        (k) =>
          !["name", "pharmacyType", "businessPhone", "businessEmail"].includes(
            k,
          ),
      );
      return test(
        !fields.length,
        "Missing address fields: " + fields.join(", "),
      );
    },
    CONTACT: () =>
      test(
        p.businessPhone?.trim() && p.businessEmail?.trim(),
        "Business phone or email is missing.",
      ),
    HOURS: () =>
      test(
        validHours,
        "Opening hours are missing, inconsistent or closed all week.",
      ),
    HOSPITAL: () =>
      test(
        p.hospital?.trim() && p.department?.trim() && p.unitLocation?.trim(),
        "Hospital, department or unit location is missing.",
      ),
    RETAIL: () =>
      test(p.description?.trim(), "No retail introduction has been entered."),
    LICENCE_ACTIVE: () =>
      test(active.length, "No active licence record was found."),
    LICENCE_FIELDS: () =>
      incomplete(active, ["number", "category", "authority", "issued"]),
    LICENCE_DATES: () => dates(active),
    LICENCE_PAST: () => deadlines(active),
    LICENCE_SOON: (d) => deadlines(active, d),
    LICENCE_FILE: () =>
      documents(active, "licences", ["certificate", "support", "renewal"]),
    STAFF_ACTIVE: () =>
      test(staff.length, "No active pharmacist record was found."),
    PRIMARY: () =>
      staff.length
        ? test(
            staff.some((r) => String(r._id) === String(p.primaryPharmacist)),
            "No active primary pharmacist is designated.",
          )
        : null,
    STAFF_FIELDS: () => incomplete(staff, ["name", "number", "authority"]),
    QUALIFICATION: () => incomplete(staff, ["qualification"]),
    STAFF_DATES: () => dates(staff),
    STAFF_PAST: () => deadlines(staff),
    STAFF_SOON: (d) => deadlines(staff, d),
    STAFF_FILE: () =>
      documents(staff, "pharmacists", ["registration", "renewal"]),
    EXPIRED: () => batchDates(),
    EXPIRING: (d) => batchDates(d),
    DAMAGE: () =>
      checkRows(items, (i) =>
        i.damaged > 0
          ? problem(product(i), "Stock is marked damaged.")
          : undefined,
      ),
    HOLD: () =>
      checkRows(items, (i) =>
        i.quarantined > 0
          ? problem(product(i), "Stock remains in quarantine.")
          : undefined,
      ),
    EXPIRY_DATA: () => {
      const tracked = items.filter((i) => i.tracked);
      if (!tracked.length && !batches.length) return null;
      return [
        ...batches
          .filter((b) => !usable(b))
          .map((b) =>
            problem(
              batchLabel(b),
              "Missing or inconsistent expiry information.",
              undefined,
              true,
            ),
          ),
        ...tracked
          .filter((i) => totals.get(String(i._id)) !== i.onHand)
          .map((i) =>
            problem(
              product(i),
              "Physical quantity does not match stocked batches.",
              undefined,
              true,
            ),
          ),
      ];
    },
    MANUAL: () =>
      checkRows(items, (i) =>
        !i.tracked
          ? problem(
              product(i),
              "Expiry is monitored manually for this untracked item.",
            )
          : undefined,
      ),
    LOW: () =>
      checkRows(stock, (i) =>
        i.status === "LOW_STOCK"
          ? problem(
              product(i),
              "Available stock is low. This is an operational reminder.",
            )
          : undefined,
      ),
    EMPTY: () =>
      checkRows(stock, (i) =>
        i.status === "OUT_OF_STOCK"
          ? problem(product(i), "No eligible stock is available.")
          : undefined,
      ),
    WEB_BUSINESS: () =>
      test(
        web && !missing.length && validHours,
        web
          ? "Review the business details and hours used by the website."
          : "Website record missing.",
      ),
    WEB_APPROVAL: () =>
      website(
        preferences?.about && p.description?.trim(),
        "A current introduction is missing or private.",
      ),
    WEB_STALE: () => {
      if (!web) return null;
      const issues = [...staff, ...licences]
        .filter((r) => r.publicVersion != null && r.publicVersion !== r.version)
        .map((r) =>
          problem(label(r), "Display approval relates to an earlier version."),
        );
      if (
        [web.aboutVersion, web.whatsappVersion].some(
          (v) => v != null && v !== (p.profileVersion ?? 0),
        )
      )
        issues.push(
          problem(
            name,
            "Business display approval relates to an earlier profile.",
          ),
        );
      return issues;
    },
    WEB_EXTRAS: () =>
      website(
        preferences?.services.length || preferences?.facilities.length,
        "No services or facilities are listed.",
      ),
    LOGO: () => website(preferences?.logo, "The website uses a fallback logo."),
    PHOTO: () =>
      web
        ? checkRows(
            staff.filter((r) => r.publicVersion === r.version),
            (r) =>
              !data.portraits.has(String(r._id))
                ? problem(label(r), "Public profile uses a fallback portrait.")
                : undefined,
          )
        : null,
    DIRECTORY: () =>
      stock.length && web
        ? test(
            stock.some((i) => i.visible && i.name),
            "All active medicines are hidden from the directory.",
          )
        : null,
  };
  return checks;
}
export type Evaluation = {
  rule: ReadinessRule;
  status: RuleStatus;
  issues: Finding[];
};
export function evaluate(
  rule: ReadinessRule,
  checks: ReturnType<typeof evaluators>,
): Evaluation {
  const key = rule.evaluatorKey;
  const rows =
    known(key) && rule.ruleCode === key
      ? checks[key](rule.configuration.warningDays ?? 60)
      : [
          problem(
            "Rule configuration",
            "This evaluator is unavailable.",
            undefined,
            true,
          ),
        ];
  const issues: Finding[] = (rows ?? []).map((r) => ({
    ruleCode: rule.ruleCode,
    title: rule.name,
    description: r.detail,
    category: rule.category,
    severity: rule.severity,
    status: r.unknown
      ? "UNABLE_TO_ASSESS"
      : rule.severity === "CRITICAL"
        ? "CRITICAL"
        : "NEEDS_ATTENTION",
    record: r.record,
    date: r.date,
    action: rule.remediation,
    path: paths[rule.category],
    weight: rule.weight,
    version: rule.version,
  }));
  const status: RuleStatus =
    rows === null
      ? "NOT_APPLICABLE"
      : !issues.length
        ? "SATISFIED"
        : issues.some((i) => i.status === "UNABLE_TO_ASSESS")
          ? "UNABLE_TO_ASSESS"
          : rule.severity === "CRITICAL"
            ? "CRITICAL"
            : "NEEDS_ATTENTION";
  return { rule, status, issues };
}
