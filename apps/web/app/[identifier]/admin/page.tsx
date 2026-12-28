"use client";
import { useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Store,
  Globe,
  Pill,
  ShieldCheck,
  ArrowUpRight,
  Copy,
  CheckCircle2,
  Circle,
  Clock3,
  Compass,
  Activity,
  type LucideIcon,
} from "lucide-react";
import { Button, Card } from "@pharmora/ui";
import type { Dashboard } from "@pharmora/types";
import { Stats } from "./controls";
import { Avatar } from "./uploads";
import { Workspace, ViewSite } from "./welcome";
import { sections } from "./sections";

function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-lg font-bold mb-5">
        <Icon className="text-primary dark:text-blue-300" size={21} />
        {title}
      </h2>
      {children}
    </Card>
  );
}
function Details({ rows }: { rows: [string, string | null][] }) {
  return (
    <dl className="grid gap-3">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-1 sm:grid-cols-[8rem_1fr]">
          <dt className="text-secondary">{label}</dt>
          <dd className="font-medium">{value || "Not provided"}</dd>
        </div>
      ))}
    </dl>
  );
}
function planned(base: string, path: string, label: string) {
  return (
    <Link
      className="inline-flex items-center gap-1 min-h-11 font-semibold text-blue-700 dark:text-blue-300 hover:underline"
      href={base + "/" + path}
    >
      {label}
      {["profile", "appearance", "publishing"].includes(path)
        ? ""
        : " · Soon"}{" "}
      <ArrowUpRight size={15} />
    </Link>
  );
}
function date(value: string | null) {
  return value
    ? new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;
}
function Website({ site, base }: { site: Dashboard["website"]; base: string }) {
  const [message, set] = useState("");
  if (!site)
    return <p>Website details are unavailable. No public page is active.</p>;
  const url = new URL(site.publicPath, process.env.NEXT_PUBLIC_APP_URL).href;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      set("Website link copied.");
    } catch {
      set("Select the address above to copy it manually.");
    }
  }
  return (
    <>
      <div className="rounded-2xl bg-muted p-4 mb-5">
        <strong className="block mb-2">{url}</strong>
        {site.status !== "PUBLISHED"
          ? "This address is private."
          : "Published website"}
      </div>
      <Details
        rows={[
          ["Status", site.status],
          ["Theme", site.theme?.replaceAll("_", " ") ?? null],
          ["Last updated", date(site.updatedAt)],
          ["Published", date(site.publishedAt) ?? "Not published"],
        ]}
      />
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={copy}>
          <Copy size={16} />
          Copy Website Link
        </Button>
        <ViewSite />
      </div>
      <p role="status">{message}</p>
      <div className="flex flex-wrap gap-x-5 mt-2">
        {planned(base, "appearance", "Customize Website")}
        {planned(base, "publishing", "Manage Publishing")}
      </div>
    </>
  );
}
function Progress({ setup: s }: { setup: Dashboard["setup"] }) {
  return (
    <>
      <div className="flex justify-between items-center">
        <span>
          {s.completed} of {s.total} available steps
        </span>
        <strong className="text-xl">{s.percentage}%</strong>
      </div>
      <progress
        aria-label="Pharmacy setup"
        value={s.percentage}
        max={100}
        className="my-3 w-full h-2 accent-primary"
      />
      <ul>
        {s.items.map((i) => {
          const Icon =
            i.state === "Completed"
              ? CheckCircle2
              : i.state === "Pending"
                ? Circle
                : Clock3;
          return (
            <li key={i.label} className="flex items-center gap-2 py-2">
              <Icon
                size={16}
                className={
                  i.state === "Completed"
                    ? "text-emerald-700 dark:text-emerald-300"
                    : "text-secondary"
                }
              />
              {i.label}
              <span className="ml-auto text-xs text-secondary">{i.state}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-secondary text-xs">
        Only available steps count. Setup progress does not assess regulatory
        compliance.
      </p>
    </>
  );
}
function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3 mb-4 text-secondary font-medium">
        <Icon className="size-10 p-2.5 rounded-xl bg-muted text-blue-700 dark:text-blue-300" />
        {label}
      </div>
      <strong className="text-lg capitalize">{value}</strong>
    </Card>
  );
}
export default function Overview() {
  const { data, profile, base } = useContext(Workspace)!;
  const { pharmacy: p, website, metrics, setup, recentActivity } = data;
  const { licences: x, pharmacists: y } = data.summary;
  const hour = new Date().getHours();
  return (
    <motion.div initial={{ y: 5 }} animate={{ y: 0 }} className="grid gap-5">
      <div className="py-2">
        <div className="mb-3">
          <Avatar
            name={p.name}
            path={data.logo ? "profile/self/media/" + data.logo : undefined}
          />
        </div>
        <p className="text-secondary font-medium capitalize">
          {p.pharmacyType.toLowerCase()} pharmacy · {p.name}
        </p>
        <h1 className="text-2xl sm:text-3xl tracking-tight font-bold mt-2">
          Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"},{" "}
          {profile.fullName}.
        </h1>
        <p className="mt-2 text-secondary">
          Review your pharmacy details and see what’s ready for your website.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat
          icon={Store}
          label="Pharmacy Profile"
          value={data.completion.percentage + "% complete"}
        />
        <Stat
          icon={Globe}
          label="Website Status"
          value={website?.status.toLowerCase() ?? "Unavailable"}
        />
        <Stat
          icon={Pill}
          label="Medicine Inventory"
          value={String(metrics.inventory.count)}
        />
        <Stat
          icon={ShieldCheck}
          label="Compliance Readiness"
          value={
            metrics.compliance?.overallScore == null
              ? "Incomplete"
              : metrics.compliance.overallScore + "/100"
          }
        />
      </div>
      <section className="grid gap-3">
        <h2 className="font-bold text-lg">
          <Link href={base + "/compliance"}>Internal readiness ↗</Link>
        </h2>
        {metrics.compliance ? (
          <>
            <p>
              {metrics.compliance.readinessStatus} ·{" "}
              {metrics.compliance.assessmentCoverage ?? "—"}% coverage · Last
              assessment{" "}
              {metrics.compliance.lastAssessment
                ? date(metrics.compliance.lastAssessment)
                : "None saved"}
            </p>
            {metrics.compliance.critical > 0 && (
              <strong className="text-red-700 dark:text-red-300">
                {metrics.compliance.critical} critical findings need attention
              </strong>
            )}
            <Stats
              items={[
                ["Recommendations", metrics.compliance.outstanding],
                ["Licence dates coming up", metrics.compliance.licenceExpiries],
                [
                  "Registration dates coming up",
                  metrics.compliance.registrationExpiries,
                ],
                ["All upcoming warnings", metrics.compliance.upcoming],
              ]}
            />
          </>
        ) : (
          <p>Readiness data is unavailable. Open the workspace to retry.</p>
        )}
        <p className="text-secondary">
          Internal guidance only. Scores do not establish legal or regulatory
          compliance.
        </p>
      </section>
      <section className="grid gap-3">
        <h2 className="font-bold text-lg">
          <Link href={base + "/inventory"}>Medicine Inventory ↗</Link>
        </h2>
        <Stats
          items={[
            ["In stock", metrics.inventory.inStock],
            ["Low stock", metrics.inventory.low],
            ["Out of stock", metrics.inventory.out],
            ["Expiring batches", metrics.inventory.soon],
            ["Expired batches", metrics.inventory.expired],
          ]}
        />
        <p>
          Last inventory update ·{" "}
          {metrics.inventory.lastUpdate
            ? new Date(metrics.inventory.lastUpdate).toLocaleString("en-IN")
            : "No updates yet"}
        </p>
      </section>
      {data.completion.missing.length > 0 && (
        <p>
          Required profile details missing ·{" "}
          {data.completion.missing.join(", ")}
        </p>
      )}
      <div className="grid gap-4">
        <h2 className="font-bold text-lg">
          <Link href={base + "/licences"}>Drug licences ↗</Link>
        </h2>
        <Stats
          items={[
            ["Non-archived licences", x.total],
            ["Due soon", x.soon],
            ["Date passed", x.passed],
            ["Incomplete validity", x.unknown],
          ]}
        />
        <h2 className="font-bold text-lg">
          <Link href={base + "/pharmacists"}>Pharmacists ↗</Link>
        </h2>
        <Stats
          items={[
            ["Non-archived records", y.total],
            ["Active associations", y.active],
            ["Primary pharmacist", y.primary ?? "Unassigned"],
            ["Dates to review", y.review],
          ]}
        />
      </div>
      <div className="grid xl:grid-cols-[1.25fr_1fr] gap-5">
        <div className="grid content-start gap-5">
          <Panel title="Pharmacy information" icon={Store}>
            <Details
              rows={[
                ["Pharmacy", p.name],
                ["Type", p.pharmacyType],
                ["Address", p.address],
                ["Phone", p.businessPhone],
                ["Business email", p.businessEmail],
                ["Website slug", p.slug],
                ["Admin code", p.adminCode],
                ["Onboarding", p.onboardingStatus],
              ]}
            />
            <div className="border-t mt-5 pt-2">
              {planned(base, "profile", "Manage Profile")}
            </div>
          </Panel>
          <Panel title="Digital website" icon={Globe}>
            <Website site={website} base={base} />
          </Panel>
          <Panel title="Quick actions" icon={ArrowUpRight}>
            <div className="grid sm:grid-cols-2 gap-3">
              {[
                ["profile", "Manage Pharmacy Profile"],
                ["licences", "Add Drug Licence"],
                ["pharmacists", "Manage Pharmacists"],
                ["inventory", "Manage Inventory"],
                ["compliance", "Review readiness"],
                ["appearance", "Customize Website"],
                ["qr", "Generate QR Code"],
              ].map(([path, label]) => {
                const Icon = sections.find((s) => s.path === path)!.icon;
                return (
                  <Link
                    key={path}
                    className="flex items-center gap-3 border rounded-2xl p-4 hover:bg-muted"
                    href={
                      base + "/" + path + (path === "licences" ? "?add=1" : "")
                    }
                  >
                    <Icon size={19} />
                    <span>
                      {label}
                      <span className="block text-xs text-secondary">
                        {[
                          "profile",
                          "licences",
                          "pharmacists",
                          "inventory",
                          "compliance",
                          "appearance",
                          "qr",
                        ].includes(path)
                          ? "Open →"
                          : "Coming soon"}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </Panel>
        </div>
        <div className="grid content-start gap-5">
          <Panel title="Pharmacy setup" icon={CheckCircle2}>
            <Progress setup={setup} />
          </Panel>
          <Panel title="Recent activity" icon={Activity}>
            {recentActivity.length ? (
              <ol className="grid gap-5">
                {recentActivity.map((item) => (
                  <li className="flex gap-3" key={item.description + item.at}>
                    <CheckCircle2 size={18} className="text-primary" />
                    <div>
                      {item.description}
                      <time
                        dateTime={item.at}
                        className="block text-xs mt-1 text-secondary"
                      >
                        {date(item.at)}
                      </time>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p>No pharmacy activity yet.</p>
            )}
          </Panel>
          <section className="rounded-3xl bg-blue-900 text-white p-6">
            <Compass />
            <h2 className="my-3 font-bold text-lg">Getting started</h2>
            <p className="text-blue-100 leading-relaxed">
              Check your address and contact information. Add your licences and
              pharmacist records, then review reminder dates. Wait until your
              site is published before sharing its address.
            </p>
          </section>
        </div>
      </div>
    </motion.div>
  );
}
