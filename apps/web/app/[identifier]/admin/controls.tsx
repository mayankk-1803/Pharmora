"use client";
import { confirmAction } from "@/app/confirmation";
import { shakeOnError } from "@/app/action-motion";

import { useCopy, useIndia } from "@/i18n/copy";

import { motion } from "motion/react";
import {
  useCallback,
  useRef,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { CurtainLink as Link } from "@/app/transitions";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { LoadingLayout } from "@/app/loading-layout";
import { Button, Card } from "@pharmora/ui";
import { Workspace } from "./welcome";
import { api, FieldError } from "../../(auth)/client";

export function useOwner() {
  const ctx = useContext(Workspace)!;
  const code = ctx.data.pharmacy.adminCode,
    owner = ctx.profile.id;
  const request = useCallback(
    <T,>(
      path: string,
      method = "GET",
      body?: unknown,
      options?: Parameters<typeof api>[5],
    ): Promise<T> =>
      api(
        "pharmacies/" + code + "/" + path,
        method,
        body,
        true,
        owner,
        options,
      ),
    [code, owner],
  );
  return { ...ctx, request };
}
export const refreshDashboard = () =>
  window.dispatchEvent(new Event("workspace-update"));
export function notifyMedia(code: string, slug?: string) {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel("pharmora:media:" + code);
    channel.postMessage("refresh");
    channel.close();
    if (slug) {
      const website = new BroadcastChannel("pharmora:public-media:" + slug);
      website.postMessage("refresh");
      website.close();
    }
  } catch {
    /* Restricted browsing contexts can still refresh manually. */
  }
}
export function useResource<T>(path: string) {
  const ui = useCopy();

  const { request, data } = useOwner();
  const [n, bump] = useState(0);
  useEffect(() => {
    if (
      !/^(website\/(preview|choices|medicines|credential-status)|inventory|publishing\/)/.test(
        path,
      ) ||
      typeof BroadcastChannel === "undefined"
    )
      return;
    try {
      const channel = new BroadcastChannel(
        "pharmora:media:" + data.pharmacy.adminCode,
      );
      channel.onmessage = () => bump((v) => v + 1);
      return () => channel.close();
    } catch {
      return;
    }
  }, [data.pharmacy.adminCode, path]);
  const [res, set] = useState<{
    path: string;
    n: number;
    value?: T;
    error?: string;
    missing?: boolean;
    denied?: boolean;
  }>();
  useEffect(() => {
    let live = true;
    // Skip a superseded render before issuing the GET.
    const timer = window.setTimeout(() => {
      request<T>(path)
        .then((value) => {
          if (live) set({ path, n, value });
        })
        .catch((e) => {
          if (live)
            set({
              path,
              n,
              error: message(e),
              missing: problemCode(e) === "MISSING",
              denied: problemCode(e) === "DENIED",
            });
        });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      live = false;
    };
  }, [n, path, request]);
  const reload = useCallback(() => bump((v) => v + 1), []);
  useEffect(() => {
    function refresh(e: Event) {
      if (path.split(/[/?]/)[0] === (e as CustomEvent).detail) reload();
    }
    window.addEventListener("record-change", refresh);
    return () => window.removeEventListener("record-change", refresh);
  }, [path, reload]);
  const current = res?.path === path && res.n === n ? res : undefined;
  return {
    value:
      current?.value ??
      (!current &&
      res?.path === path &&
      /^(dashboard\/|inventory\?|medicines\?|licences\?|pharmacists\?|staff)/.test(
        path,
      )
        ? res.value
        : undefined),
    reload,
    pending: current?.error ? (
      <div
        role={current.missing ? "status" : "alert"}
        className="rounded-xl border bg-card p-5 grid justify-items-start gap-3"
      >
        {ui(current.error)}{" "}
        {!current.denied && (
          <Button onClick={reload}>
            <RefreshCw size={16} />
            {ui(current.missing ? "Refresh" : "Retry")}
          </Button>
        )}
      </div>
    ) : (
      <LoadingLayout path={path} />
    ),
  };
}
export function useDirty(dirty: boolean) {
  const ui = useCopy();

  useEffect(() => {
    if (!dirty) return;
    function unload(e: BeforeUnloadEvent) {
      if (document.documentElement.hasAttribute("data-signed-out")) return;
      e.preventDefault();
      e.returnValue = true;
    }
    let replay = false;
    function guard(e: MouseEvent) {
      const link =
        e.target instanceof Element
          ? e.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (replay || !link || link.target === "_blank") return;
      e.stopPropagation();
      e.preventDefault();
      void confirmAction(ui("Discard your unsaved changes?")).then((ok) => {
        if (ok && link.isConnected) {
          replay = true;
          try {
            link.click();
          } finally {
            replay = false;
          }
        }
      });
    }
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", guard, true);
    };
  }, [dirty, ui]);
}
import { message, problemCode } from "@/app/errors";
export { message };
export const control =
  "block bg-background text-foreground min-h-11 w-full min-w-0 max-w-full px-3 py-2.5 rounded-xl border font-normal mt-1.5";
export function Title({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children?: ReactNode;
}) {
  const ui = useCopy();

  const { base } = useOwner();
  return (
    <div>
      <Link
        href={base}
        className="inline-flex items-center gap-2 mb-4 text-secondary hover:underline"
      >
        <ArrowLeft size={16} />
        {ui("Back to Dashboard")}
      </Link>
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{ui(title)}</h1>
          <p className="mt-2 text-secondary">{ui(subtitle)}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Block({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const ui = useCopy();

  return (
    <motion.div
      className="min-w-0"
      initial={{ y: 4 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.16 }}
    >
      <Card className="min-w-0 p-4 sm:p-6">
        <h2 className="font-bold text-lg mb-4">{ui(title)}</h2>
        {children}
      </Card>
    </motion.div>
  );
}
export function Stats({ items }: { items: [string, string | number][] }) {
  const india = useIndia();
  const ui = useCopy();

  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {items.map(([label, value]) => (
        <Card key={label} className="p-4 sm:p-5">
          <p className="text-secondary text-xs font-semibold">{ui(label)}</p>
          <strong className="mt-2 block text-xl">
            {typeof value === "number" ? india.number(value) : ui(value)}
          </strong>
        </Card>
      ))}
    </div>
  );
}
export type Values = Record<string, string>;
export type Spec = [string, string, (string | string[])?];
export function Fields({
  reviewField,
  scanned,
  uncertain,
  spec,
  values,
  change,
  error,
}: {
  reviewField?: (key: string) => ReactNode;
  scanned?: string[];
  uncertain?: string[];
  spec: Spec[];
  values: Values;
  change: (key: string, v: string) => void;
  error: unknown;
}) {
  const ui = useCopy();
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error instanceof FieldError) {
      const field = group.current?.querySelector<HTMLElement>(
        '[aria-invalid="true"]',
      );
      if (field?.getAttribute("aria-invalid") === "true") {
        field.closest("details")?.setAttribute("open", "");
        field.focus();
        shakeOnError(field);
      }
    }
  }, [error]);
  return (
    <div ref={group} className="grid gap-4 sm:grid-cols-2">
      {spec.map(([key, title, type], index) => {
        const required = title.endsWith("*");
        const problem =
          error instanceof FieldError && error.field.split(".").pop() === key
            ? error.message
            : "";
        const props = {
          id: key,
          name: key,
          required,
          value: values[key] ?? "",
          className: control,
          "aria-label": ui(title),
          "aria-invalid": Boolean(problem),
          "aria-describedby": problem ? key + "-issue" : undefined,
        };
        return (
          <div
            data-read={
              uncertain?.includes(key) ||
              (scanned && required && !values[key]?.trim())
                ? "review"
                : scanned?.includes(key)
                  ? "filled"
                  : undefined
            }
            style={{ animationDelay: Math.min(index * 40, 240) + "ms" }}
            key={key}
            className={type === "textarea" ? "sm:col-span-2" : "min-w-0"}
          >
            <label className="font-medium" htmlFor={key}>
              {ui(title)}{" "}
              {scanned?.includes(key) && (
                <span className="font-semibold">✓ OCR</span>
              )}
            </label>
            {Array.isArray(type) ? (
              <select {...props} onChange={(e) => change(key, e.target.value)}>
                {type.map((v) => (
                  <option key={v} value={v}>
                    {ui(
                      (
                        {
                          Show: "Show on website",
                          Hidden: "Hide from website",
                          EXPIRY: "Fixed expiry",
                          RENEWAL: "Retention / renewal",
                          NONE: "No specified expiry",
                          UNKNOWN: "Unknown",
                        } as Values
                      )[v] ?? v,
                    )}
                  </option>
                ))}
              </select>
            ) : type === "textarea" ? (
              <textarea
                {...props}
                placeholder={
                  key === "composition"
                    ? ui("Example: Paracetamol | 500 | mg")
                    : undefined
                }
                rows={3}
                onChange={(e) => change(key, e.target.value)}
              />
            ) : (
              <input
                {...props}
                type={type ?? "text"}
                list={key === "category" ? "licence-categories" : undefined}
                onChange={(e) => change(key, e.target.value)}
              />
            )}
            {reviewField?.(key)}
            {problem && (
              <p id={key + "-issue"} className="text-red-700 dark:text-red-300">
                {ui(problem)}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
export function changed(prev: Values, next: Values) {
  return Object.fromEntries(
    Object.entries(next).filter(([k, v]) => v !== prev[k]),
  );
}
