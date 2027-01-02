"use client";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { captureSuccess } from "@/app/burst";

import { confirmAction } from "@/app/confirmation";
import { CopyButton } from "@/app/action-motion";
import { useCopy } from "@/i18n/copy";

import { useEffect, useState } from "react";
import Image from "next/image";
import { CurtainLink as Link, swashTab } from "@/app/transitions";
import { motion, MotionConfig } from "motion/react";
import {
  Check,
  Copy,
  Download,
  Printer,
  RefreshCw,
  Save,
  QrCode,
  FileText,
  LockKeyhole,
} from "lucide-react";
import { Button, Card } from "@pharmora/ui";
import type {
  QrSettings,
  QrPreview,
  QrStudio,
} from "../../../../../../packages/types/qr";
import {
  Title,
  control,
  useDirty,
  useResource,
  useOwner,
  message,
} from "../controls";
import { contrast } from "../../_site/colors";

const templates = [
  ["clinical", "Clinical Premium", "Plum & white", "#713B85"],
  ["minimal", "Minimal Professional", "Black & white", "#000000"],
  ["branded", "Pharmacy Branded", "Published theme", ""],
] as const;
export default function QrPage() {
  const { value, pending, reload } = useResource<QrStudio>("qr");
  return value ? <Editor initial={value} reload={reload} /> : pending;
}
function Editor({
  initial: s,
  reload,
}: {
  initial: QrStudio;
  reload: () => void;
}) {
  const ui = useCopy();

  const { base, request } = useOwner();
  const [saved, save] = useState(s.settings),
    [settings, set] = useState(s.settings),
    [revision, version] = useState(s.revision);
  const [notice, notify] = useState(""),
    [error, fail] = useState(""),
    [busy, working] = useState(false);
  const [view, select] = useState<"qr" | "poster">("qr");
  const [result, render] = useState<{
      key: string;
      data?: QrPreview;
      error?: string;
    }>(),
    [attempt, retry] = useState(0);
  const dirty = JSON.stringify(saved) !== JSON.stringify(settings);
  useDirty(dirty);
  const ratio = contrast(settings.foreground, settings.background);
  const safe = ratio >= 7 && contrast("#000000", settings.background) >= 16;
  const key = JSON.stringify([settings, attempt, s.stamp]);
  const current = result?.key === key ? result : undefined;
  useEffect(() => {
    if (!s.eligible || !safe) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      request<QrPreview>(
        "qr/preview",
        "POST",
        { settings, stamp: s.stamp },
        { signal: controller.signal },
      )
        .then((data) => {
          if (!controller.signal.aborted) render({ key, data });
        })
        .catch((e) => {
          if (!controller.signal.aborted) render({ key, error: message(e) });
        });
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, settings, key, s.stamp, s.eligible, safe]);
  function update(change: Partial<QrSettings>, poster = false) {
    set((v) => ({ ...v, ...change }));
    notify("");
    fail("");
    if (poster) select("poster");
  }
  async function run(task: () => Promise<void>) {
    working(true);
    notify("");
    fail("");
    try {
      await task();
    } catch (e) {
      fail(message(e));
    } finally {
      savingNow(false);
      working(false);
    }
  }
  const tick = useSuccess(),
    [saving, savingNow] = useState(false);
  function persist() {
    const success = captureSuccess(
      document.querySelector("[data-pop=qr-settings]"),
    );
    void run(async () => {
      savingNow(true);
      const next = await request<{ revision: number }>("qr", "PUT", {
        settings,
        revision,
      });
      version(next.revision);
      save(settings);
      tick.mark();
      success();
      notify(ui("Preferences saved."));
    });
  }
  function download(format: "png" | "svg" | "pdf", print = false) {
    const pop = captureSuccess();
    void run(async () => {
      const file = await request<Blob>(
        "qr/download/" + format,
        "POST",
        { settings, stamp: s.stamp },
        { binary: true },
      );
      if (!print && file.size) pop("standard");
      const url = URL.createObjectURL(file);
      if (print) {
        const frame = document.createElement("iframe");
        frame.title = "Print A4 poster";
        frame.style.cssText =
          "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0";
        frame.onload = () => {
          try {
            frame.contentWindow?.focus();
            frame.contentWindow?.print();
          } catch {
            fail("Download the A4 PDF and print it from your PDF viewer.");
          }
        };
        frame.src = url;
        document.body.appendChild(frame);
        setTimeout(() => {
          frame.remove();
          URL.revokeObjectURL(url);
        }, 120000);
        notify(
          ui(
            "If the print dialog does not open, download the A4 PDF to print.",
          ),
        );
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download =
          (format === "pdf" ? "pharmora-poster" : "pharmora-qr") + "." + format;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        notify(format.toUpperCase() + ui(" download requested."));
      }
    });
  }
  function choice(
    k: "layout" | "heading" | "border" | "language" | "logo" | "size",
    label: string,
    opts: [string, string][],
  ) {
    return (
      <label className="font-medium text-sm min-w-0">
        {ui(label)}
        <select
          className={control}
          value={settings[k]}
          onChange={(e) =>
            update(
              { [k]: k === "size" ? Number(e.target.value) : e.target.value },
              k !== "size",
            )
          }
        >
          {opts.map(([v, t]) => (
            <option key={v} value={v}>
              {ui(t)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const disabled = busy || !s.eligible || !safe || !current?.data;
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-5 min-w-0">
        <Title
          title={ui("QR Studio")}
          subtitle={ui(
            "Create a scannable link to your public pharmacy website.",
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              disabled={busy}
              onClick={async () => {
                if (
                  !dirty ||
                  (await confirmAction(
                    ui("Discard unsaved preferences and refresh?"),
                  ))
                )
                  reload();
              }}
            >
              <RefreshCw size={16} />
              {ui("Refresh")}
            </Button>
            <AnimatedButton
              success={tick.success}
              busy={saving}
              disabled={!dirty || busy || !safe || s.status === "SUSPENDED"}
              data-liquid="subtle"
              data-pop="qr-settings"
              onClick={persist}
            >
              <Save size={16} />
              {ui("Save preferences")}
            </AnimatedButton>
          </div>
        </Title>
        <Card className="p-4 flex items-center gap-4 flex-wrap min-w-0">
          {s.logo ? (
            <Image
              unoptimized
              src={s.logo}
              width={52}
              height={52}
              alt={ui("Approved pharmacy logo")}
              className="size-13 object-contain rounded-xl bg-white"
            />
          ) : (
            <span className="p-3 rounded-xl bg-muted">
              <QrCode />
            </span>
          )}
          <div className="mr-auto min-w-0 flex-1 basis-56 wrap-anywhere">
            <h2 className="font-bold">{s.name}</h2>
            <span className="text-sm text-secondary">{s.url}</span>
          </div>
          <span className="rounded-full bg-muted px-3 py-2 text-xs font-semibold">
            {s.status}
          </span>
          <CopyButton
            variant="ghost"
            value={s.url}
            onCopied={() => {
              notify(ui("Website URL copied."));
            }}
            onFailure={() => {
              fail("Select the website address to copy it manually.");
            }}
          >
            <Copy size={16} />
            {ui("Copy URL")}
          </CopyButton>
        </Card>
        {notice && <p role="status">{ui(notice)}</p>}
        {error && <p role="alert">{ui(error)}</p>}
        <div className="grid gap-5 lg:grid-cols-[minmax(17rem,21rem)_minmax(0,1fr)] items-start">
          <Card className="min-w-0 p-5">
            <fieldset
              disabled={busy || s.status === "SUSPENDED"}
              className="grid gap-5 min-w-0"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold">{ui("Appearance")}</h2>
                <span className="text-xs text-secondary">
                  {dirty ? ui("Unsaved edits") : ui("Saved")}
                </span>
              </div>
              {(["foreground", "background"] as const).map((k) => (
                <label
                  key={k}
                  className="flex items-center gap-2 text-sm capitalize"
                >
                  {ui(k)}
                  <code className="ml-auto text-xs">{settings[k]}</code>
                  <input
                    type="color"
                    className="size-10 cursor-pointer rounded-lg"
                    value={settings[k]}
                    onChange={(e) => update({ [k]: e.target.value })}
                  />
                </label>
              ))}
              <div className="rounded-xl bg-muted p-3 text-sm" role="status">
                {safe ? (
                  <>
                    <Check size={15} className="inline" /> {ui("Contrast")}{" "}
                    {ratio.toFixed(1)}
                    {ui(":1 · High correction")}
                  </>
                ) : (
                  ui(
                    "Use a lighter background and dark foreground for at least 7:1 contrast.",
                  )
                )}
              </div>
              {choice(
                "size",
                "QR dimensions",
                ["1024", "1536", "2048", "3072"].map((n) => [
                  n,
                  n + " × " + n + " px",
                ]),
              )}
              <div className="border-t pt-4 grid gap-2">
                <h3 className="font-semibold">{ui("Poster template")}</h3>
                <p className="text-xs text-secondary">
                  {ui(
                    "Selecting a template also resets QR colours. You can adjust them afterwards.",
                  )}
                </p>
                {templates.map(([value, title, subtitle, color]) => (
                  <button
                    key={value}
                    onClick={() => {
                      const ink = color || s.primary || "#713B85";
                      update(
                        {
                          template: value,
                          foreground:
                            contrast(ink, "#FFFFFF") >= 7 ? ink : "#24172E",
                          background: "#FFFFFF",
                        },
                        true,
                      );
                    }}
                    aria-pressed={settings.template === value}
                    className="flex items-center gap-3 text-left rounded-xl border p-3 aria-pressed:bg-muted aria-pressed:border-primary"
                  >
                    <span className="w-8 h-11 shrink-0 rounded border bg-white p-1">
                      <span
                        className="block h-3 rounded-sm"
                        style={{
                          backgroundColor: color || s.primary || "#713B85",
                        }}
                      />
                      <QrCode className="mx-auto mt-1 text-black" size={16} />
                    </span>
                    <span className="text-sm font-medium">
                      {ui(title)}
                      <span className="block text-xs text-secondary">
                        {ui(subtitle)}
                      </span>
                    </span>
                    {settings.template === value && (
                      <Check className="ml-auto" size={15} />
                    )}
                  </button>
                ))}
              </div>
              {choice("layout", "Layout", [
                ["centered", "Centered"],
                ["split", "Side by side"],
              ])}
              {choice("logo", "Logo placement", [
                ["top", "Above pharmacy name"],
                ["bottom", "Beside contact details"],
              ])}
              {!s.logo && (
                <p className="text-xs text-secondary">
                  {ui(
                    "No approved logo is available. The poster will use your pharmacy name.",
                  )}
                </p>
              )}
              {choice("language", "Instructions", [
                ["en", "English"],
                ["hi", "हिन्दी"],
              ])}
              <div className="grid grid-cols-2 gap-3">
                {choice("border", "Border", [
                  ["none", "None"],
                  ["line", "Single"],
                  ["double", "Double"],
                ])}
                {choice("heading", "Heading", [
                  ["bold", "Bold"],
                  ["regular", "Regular"],
                ])}
              </div>
            </fieldset>
          </Card>
          <Card className="p-4 sm:p-6 grid min-w-0 gap-5 lg:sticky lg:top-4">
            <div className="flex items-center justify-center flex-wrap gap-2">
              <Button
                variant={view === "qr" ? "default" : "ghost"}
                data-subnav=""
                aria-pressed={view === "qr"}
                onClick={(e) => {
                  if (view !== "qr")
                    swashTab(e.currentTarget, "qr:qr", () => select("qr"));
                }}
              >
                <QrCode size={16} />
                {ui("QR code")}
              </Button>
              <Button
                variant={view === "poster" ? "default" : "ghost"}
                data-subnav=""
                aria-pressed={view === "poster"}
                onClick={(e) => {
                  if (view !== "poster")
                    swashTab(e.currentTarget, "qr:poster", () =>
                      select("poster"),
                    );
                }}
              >
                <FileText size={16} />
                {ui("A4 poster")}
              </Button>
            </div>
            <div className="rounded-2xl bg-muted min-h-72 grid place-items-center p-5 text-center">
              {!s.eligible ? (
                <div className="grid gap-3 max-w-sm justify-items-center">
                  <LockKeyhole />
                  <strong>{ui("Publication required")}</strong>
                  <p className="text-sm text-secondary">
                    {ui(
                      "Only an active published website can generate a QR code or poster.",
                    )}
                  </p>
                  <Link className="underline" href={base + "/publishing"}>
                    {ui("Open publishing")}
                  </Link>
                </div>
              ) : !safe ? (
                <p>{ui("Adjust QR colours to restore the preview.")}</p>
              ) : current?.error ? (
                <div role="alert">
                  {ui(current.error)}{" "}
                  <button
                    className="underline"
                    onClick={() => retry((n) => n + 1)}
                  >
                    {ui("Retry")}
                  </button>
                </div>
              ) : current?.data ? (
                <motion.div
                  key={view}
                  initial={{ opacity: 0.8, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Image
                    unoptimized
                    alt={
                      view === "qr"
                        ? ui("QR code for ") + s.url
                        : ui("A4 poster for ") +
                          s.name +
                          ui(" with ") +
                          (settings.language === "hi"
                            ? ui("Hindi")
                            : ui("English")) +
                          ui(" instructions")
                    }
                    src={current.data[view]}
                    width={view === "qr" ? 420 : 840}
                    height={view === "qr" ? 420 : 1188}
                    className="w-auto max-w-full max-h-[58dvh] shadow-md object-contain"
                  />
                </motion.div>
              ) : (
                <span role="status">{ui("Preparing artwork…")}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {(["png", "svg", "pdf"] as const).map((fmt) => (
                <Button
                  key={fmt}
                  variant={fmt === "pdf" ? "default" : "ghost"}
                  disabled={disabled}
                  onClick={() => download(fmt)}
                >
                  <Download size={16} />
                  {fmt === "pdf" ? ui("A4 PDF") : fmt.toUpperCase()}
                </Button>
              ))}
              <Button
                disabled={disabled}
                variant="ghost"
                onClick={() => download("pdf", true)}
              >
                <Printer size={16} />
                {ui("Print")}
              </Button>
            </div>
            <p className="text-xs text-secondary text-center">
              {ui(
                "PNG and SVG contain the QR code alone. A4 uses the selected poster design. Keep the clear margin intact. Previously printed links follow published address changes.",
              )}
            </p>
          </Card>
        </div>
      </div>
    </MotionConfig>
  );
}
