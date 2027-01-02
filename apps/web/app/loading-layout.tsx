"use client";
import { Skeleton } from "@pharmora/ui";
import { usePathname } from "next/navigation";

function Lines({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-3 min-w-0">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={i % 2 ? "h-4 w-2/3" : "h-4 w-11/12"} />
      ))}
    </div>
  );
}
export function ImagePlaceholder() {
  return (
    <Skeleton className="absolute inset-0 size-full pointer-events-none" />
  );
}
function Panel({
  image = false,
  profile = false,
}: {
  image?: boolean;
  profile?: boolean;
}) {
  return (
    <div className="min-w-0 grid gap-4 rounded-2xl border p-5">
      {image && (
        <Skeleton className={profile ? "size-20 rounded-full" : "h-36"} />
      )}
      <Skeleton className="h-6 w-3/4" />
      <Lines />
      <Skeleton className="mt-auto h-10 w-32 max-w-full" />
    </div>
  );
}
function Cards({
  kind,
}: {
  kind: "medicine" | "licence" | "pharmacist" | "pair";
}) {
  return (
    <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
      {Array.from({ length: kind === "medicine" ? 4 : 2 }, (_, i) => (
        <Panel
          key={i}
          image={kind !== "medicine"}
          profile={kind === "pharmacist" || (kind === "pair" && !i)}
        />
      ))}
    </div>
  );
}
function Rows({
  table = false,
  medicine = false,
}: {
  table?: boolean;
  medicine?: boolean;
}) {
  return (
    <div className="divide-y">
      {table && <Skeleton className="h-11" />}
      {Array.from({ length: medicine ? 4 : 5 }, (_, i) => (
        <div key={i} className="flex gap-4 items-center py-4">
          {medicine && <Skeleton className="size-16 shrink-0" />}
          <div className="flex-1">
            <Lines count={medicine ? 3 : 2} />
          </div>
          {table && <Skeleton className="hidden sm:block h-5 w-1/4" />}
          <Skeleton className="h-9 w-16" />
        </div>
      ))}
    </div>
  );
}
function Stats() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
  );
}
function Content({ path: p }: { path: string }) {
  if (p === "admin/settings")
    return (
      <>
        <Skeleton className="h-40" />
        <Panel />
      </>
    );
  if (p.startsWith("admin/")) return <Rows table />;
  if (/credential-status/.test(p)) return <Skeleton className="h-32" />;
  if (/detail|history|^(medicines|pharmacists|licences)\/[a-f0-9]{24}/.test(p))
    return <Panel />;
  if (/analytics|reports/.test(p))
    return (
      <>
        <Stats />
        <div className="flex items-end gap-3 h-64 border-b">
          {[42, 65, 34, 58, 88, 60, 78].map((h) => (
            <Skeleton key={h} style={{ height: h + "%" }} className="flex-1" />
          ))}
        </div>
      </>
    );
  if (/preview|appearance|theme|publishing|website|studio/.test(p))
    return (
      <>
        <Skeleton className="h-64" />
        <Cards kind="medicine" />
      </>
    );
  if (/qr/.test(p))
    return (
      <>
        <Skeleton className="size-56 max-w-full" />
        <Lines />
      </>
    );
  if (
    /profile|settings|contact|security|onboarding|login|register|reset|verify|password/.test(
      p,
    )
  )
    return (
      <>
        {p.includes("profile") && <Skeleton className="size-20 rounded-full" />}
        <div className="grid sm:grid-cols-2 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="grid gap-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-12" />
            </div>
          ))}
        </div>
        <Skeleton className="w-36 h-11" />
      </>
    );
  if (p === "medicines")
    return (
      <>
        <Skeleton className="h-56" />
        <Skeleton className="h-11" />
        <Rows medicine />
      </>
    );
  if (p === "medicine-rows") return <Rows medicine />;
  if (p === "about")
    return (
      <>
        <Lines />
        <Cards kind="pair" />
      </>
    );
  if (p === "home")
    return (
      <>
        <Skeleton className="h-72" />
        <Cards kind="medicine" />
      </>
    );
  if (/pharmacists?|licences?/.test(p))
    return <Cards kind={p.includes("licence") ? "licence" : "pharmacist"} />;
  if (/dashboard|admin$|compliance|readiness/.test(p))
    return (
      <>
        <Stats />
        <Rows />
      </>
    );
  return (
    <Rows
      table={/inventory|import|staff|admin|licence|pharmacist|medicine/.test(p)}
    />
  );
}
export function LoadingLayout({
  path,
  header = false,
}: {
  path: string;
  header?: boolean;
}) {
  return (
    <div className="loading-layout grid gap-5 min-w-0" role="status">
      <span className="sr-only">Loading / लोड हो रहा है</span>
      {header && (
        <div className="grid gap-3">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      )}
      <Content path={path} />
    </div>
  );
}
export default function RouteLoading() {
  const path = usePathname(),
    parts = path.split("/").filter(Boolean);
  const admin = /^\/[1-9]\d{5}\/(super-)?admin(\/|$)/.test(path);
  const section = parts.slice(2).join("/");
  return (
    <div className={admin ? "min-w-0" : "mx-auto max-w-6xl px-5 py-10"}>
      <LoadingLayout
        header
        path={
          admin
            ? !section
              ? "dashboard"
              : parts[1] === "super-admin"
                ? "admin/" + section
                : section
            : parts[1] ||
              (/login|register|reset|verify|password|onboarding/.test(path)
                ? path
                : "home")
        }
      />
    </div>
  );
}
