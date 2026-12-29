"use client";
import { useNow } from "next-intl";
import { useCopy, useIndia } from "@/i18n/copy";

import { useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import { Counter, RevealText } from "../../motion";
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
  const ui = useCopy();

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-lg font-bold mb-5">
        <Icon className="text-primary dark:text-blue-300" size={21} />
        {ui(title)}
      </h2>
      {children}
    </Card>
  );
}
function Details({ rows }: { rows: [string, string | null][] }) {
  const ui = useCopy();

  return (
    <dl className="grid gap-3">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-1 sm:grid-cols-[8rem_1fr]">
          <dt className="text-secondary">{ui(label)}</dt>
          <dd className="font-medium">
            {value
              ? ["Theme", "Status", "Type", "Onboarding", "Published"].includes(
                  label,
                )
                ? ui(value)
                : value
              : ui("Not provided")}
          </dd>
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

function Website({ site, base }: { site: Dashboard["website"]; base: string }) {
  const india = useIndia();
  const ui = useCopy();

  const [message, set] = useState("");
  if (!site)
    return (
      <p>{ui("Website details are unavailable. No public page is active.")}</p>
    );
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
          ? ui("This address is private.")
          : ui("Published website")}
      </div>
      <Details
        rows={[
          ["Status", site.status],
          ["Theme", site.theme?.replaceAll("_", " ") ?? null],
          ["Last updated", india.stamp(site.updatedAt)],
          ["Published", india.stamp(site.publishedAt) ?? ui("Not published")],
        ]}
      />
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={copy}>
          <Copy size={16} />
          {ui("Copy Website Link")}
        </Button>
        <ViewSite />
      </div>
      <p role="status">{ui(message)}</p>
      <div className="flex flex-wrap gap-x-5 mt-2">
        {planned(base, "appearance", ui("Customize Website"))}
        {planned(base, "publishing", ui("Manage Publishing"))}
      </div>
    </>
  );
}
function Progress({ setup: s }: { setup: Dashboard["setup"] }) {
  const ui = useCopy();

  return (
    <>
      <div className="flex justify-between items-center">
        <span>
          {s.completed} {ui("of")} {s.total} {ui("available steps")}
        </span>
        <strong className="text-xl">
          <Counter value={s.percentage + "%"} />
        </strong>
      </div>
      <progress
        aria-label={ui("Pharmacy setup")}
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
              {ui(i.label)}
              <span className="ml-auto text-xs text-secondary">
                {ui(i.state)}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-secondary text-xs">
        {ui(
          "Only available steps count. Setup progress does not assess regulatory compliance.",
        )}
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
  const ui = useCopy();

  return (
    <Card className="p-5">
      <div className="flex items-center gap-3 mb-4 text-secondary font-medium">
        <Icon className="size-10 p-2.5 rounded-xl bg-muted text-blue-700 dark:text-blue-300" />
        {ui(label)}
      </div>
      <strong className="text-lg capitalize">
        <Counter value={ui(value)} />
      </strong>
    </Card>
  );
}
export default function Overview() {
  const now = useNow({ updateInterval: 60000 });
  const ui = useCopy();
  const india = useIndia();

  const { data, profile, base } = useContext(Workspace)!;
  const { pharmacy: p, website, metrics, setup, recentActivity } = data;
  const { licences: x, pharmacists: y } = data.summary;
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Asia/Kolkata",
    }).format(now),
  );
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
          {ui(p.pharmacyType.toLowerCase())} {ui("pharmacy ·")} {p.name}
        </p>
        <h1 className="text-2xl sm:text-3xl tracking-tight font-bold mt-2">
          <RevealText>
            {ui(
              hour < 12
                ? "Good morning"
                : hour < 17
                  ? "Good afternoon"
                  : "Good evening",
            ) +
              ", " +
              profile.fullName +
              "."}
          </RevealText>
        </h1>
        <p className="mt-2 text-secondary">
          {ui(
            "Review your pharmacy details and see what’s ready for your website.",
          )}
        </p>
      </div>
      <div className="metrics grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat
          icon={Store}
          label={ui("Pharmacy Profile")}
          value={data.completion.percentage + "% complete"}
        />
        <Stat
          icon={Globe}
          label={ui("Website Status")}
          value={website?.status.toLowerCase() ?? "Unavailable"}
        />
        <Stat
          icon={Pill}
          label={ui("Medicine Inventory")}
          value={String(metrics.inventory.count)}
        />
        <Stat
          icon={ShieldCheck}
          label={ui("Compliance Readiness")}
          value={
            metrics.compliance?.overallScore == null
              ? "Incomplete"
              : metrics.compliance.overallScore + "/100"
          }
        />
      </div>
      <section className="grid gap-3">
        <h2 className="font-bold text-lg">
          <Link href={base + "/compliance"}>{ui("Internal readiness ↗")}</Link>
        </h2>
        {metrics.compliance ? (
          <>
            <p>
              {ui(metrics.compliance.readinessStatus)} ·{" "}
              {metrics.compliance.assessmentCoverage ?? "—"}
              {ui("% coverage · Last assessment")}{" "}
              {metrics.compliance.lastAssessment
                ? india.date(metrics.compliance.lastAssessment)
                : ui("None saved")}
            </p>
            {metrics.compliance.critical > 0 && (
              <strong className="text-red-700 dark:text-red-300">
                {india.number(metrics.compliance.critical)}{" "}
                {ui("critical findings need attention")}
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
          <p>
            {ui("Readiness data is unavailable. Open the workspace to retry.")}
          </p>
        )}
        <p className="text-secondary">
          {ui(
            "Internal guidance only. Scores do not establish legal or regulatory compliance.",
          )}
        </p>
      </section>
      <section className="grid gap-3">
        <h2 className="font-bold text-lg">
          <Link href={base + "/inventory"}>{ui("Medicine Inventory ↗")}</Link>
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
          {ui("Last inventory update ·")}{" "}
          {metrics.inventory.lastUpdate
            ? india.date(metrics.inventory.lastUpdate)
            : ui("No updates yet")}
        </p>
      </section>
      {data.completion.missing.length > 0 && (
        <p>
          {ui("Required profile details missing ·")}{" "}
          {data.completion.missing.map((k) => ui(k)).join(", ")}
        </p>
      )}
      <div className="grid gap-4">
        <h2 className="font-bold text-lg">
          <Link href={base + "/licences"}>{ui("Drug licences ↗")}</Link>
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
          <Link href={base + "/pharmacists"}>{ui("Pharmacists ↗")}</Link>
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
          <Panel title={ui("Pharmacy information")} icon={Store}>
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
              {planned(base, "profile", ui("Manage Profile"))}
            </div>
          </Panel>
          <Panel title={ui("Digital website")} icon={Globe}>
            <Website site={website} base={base} />
          </Panel>
          <Panel title={ui("Quick actions")} icon={ArrowUpRight}>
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
                      {ui(label)}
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
                          ? ui("Open →")
                          : ui("Coming soon")}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </Panel>
        </div>
        <div className="grid content-start gap-5">
          <Panel title={ui("Pharmacy setup")} icon={CheckCircle2}>
            <Progress setup={setup} />
          </Panel>
          <Panel title={ui("Recent activity")} icon={Activity}>
            {recentActivity.length ? (
              <ol className="grid gap-5">
                {recentActivity.map((item) => (
                  <li className="flex gap-3" key={item.description + item.at}>
                    <CheckCircle2 size={18} className="text-primary" />
                    <div>
                      {ui(item.description)}
                      <time
                        dateTime={item.at}
                        className="block text-xs mt-1 text-secondary"
                      >
                        <span title={india.date(item.at)}>
                          {india.relative(item.at, now.getTime())}
                        </span>
                      </time>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p>{ui("No pharmacy activity yet.")}</p>
            )}
          </Panel>
          <section className="rounded-3xl bg-blue-900 text-white p-6">
            <Compass />
            <h2 className="my-3 font-bold text-lg">{ui("Getting started")}</h2>
            <p className="text-blue-100 leading-relaxed">
              {ui(
                "Check your address and contact information. Add your licences and pharmacist records, then review reminder dates. Wait until your site is published before sharing its address.",
              )}
            </p>
          </section>
        </div>
      </div>
    </motion.div>
  );
}
