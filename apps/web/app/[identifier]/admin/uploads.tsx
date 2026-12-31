"use client";
import { explanation } from "@/app/errors";
import { captureSuccess } from "@/app/burst";

import { Removal } from "./removal";

import { UploadProgress } from "./upload-progress";
import { confirmAction } from "@/app/confirmation";
import { PortraitCrop } from "./portrait-crop";
import { Zoom } from "../_site/gallery";
import { notifyMedia } from "./controls";
import { ImageReview } from "./image-review";
import { AnimatedButton, useSuccess, shakeOnError } from "../../action-motion";
import { useIndia, useCopy } from "@/i18n/copy";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { LockKeyhole, Upload, Download, Trash2 } from "lucide-react";
import { Button } from "@pharmora/ui";
import type { FileInfo } from "@pharmora/types";
import { useOwner, refreshDashboard, message, useResource } from "./controls";

export function usePreview(blob?: Blob) {
  const [loaded, set] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    if (!blob) return;
    const reader = new FileReader();
    reader.onload = () => set({ blob, url: String(reader.result) });
    reader.readAsDataURL(blob);
    return () => reader.abort();
  }, [blob]);
  return blob && loaded?.blob === blob ? loaded.url : "";
}
export function Avatar({ name, path }: { name: string; path?: string }) {
  const { request } = useOwner();
  const [loaded, set] = useState<{ path: string; file: Blob }>();
  useEffect(() => {
    let live = true;
    if (path)
      request<Blob>(path, "GET", undefined, { binary: true })
        .then((file) => {
          if (live) set({ file, path });
        })
        .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [path, request]);
  const url = usePreview(loaded?.path === path ? loaded?.file : undefined);
  return url ? (
    <Image
      width={64}
      height={64}
      unoptimized
      src={url}
      alt={name}
      className="size-16 object-contain rounded-2xl border"
    />
  ) : (
    <span className="grid place-items-center bg-muted rounded-2xl size-16 shrink-0 font-bold text-lg">
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((x) => x[0])
        .join("")}
    </span>
  );
}
export function Uploads({
  path,
  initial,
  name,
  readonly = false,
  recordVersion,
}: {
  path: string;
  initial: FileInfo[];
  name: string;
  readonly?: boolean;
  recordVersion?: number;
}) {
  const ui = useCopy();

  const { hindi } = useIndia();
  const slots = path.startsWith("medicines")
    ? ["photo"]
    : path.startsWith("profile")
      ? ["logo"]
      : path.startsWith("licences")
        ? ["website", "certificate", "renewal", "support"]
        : [
            "website",
            "photo",
            "registration",
            "qualification",
            "renewal",
            "support",
          ];
  const [files, set] = useState(initial);
  const [adding, add] = useState(false),
    [selected, pick] = useState("");
  const credentials = slots.includes("website");
  const types: Record<string, string> = hindi
    ? {
        certificate: "लाइसेंस प्रमाणपत्र",
        renewal: "नवीनीकरण दस्तावेज़",
        support: "सहायक दस्तावेज़",
        registration: "पंजीकरण प्रमाणपत्र",
        qualification: "योग्यता प्रमाणपत्र",
        photo: "निजी फ़ोटो",
      }
    : {
        certificate: "Licence certificate",
        renewal: "Renewal document",
        support: "Supporting document",
        registration: "Registration certificate",
        qualification: "Qualification certificate",
        photo: "Private photograph",
      };
  const unused = slots.filter(
    (k) => k !== "website" && !files.some((f) => f.slot === k),
  );
  function picker(slot: string) {
    const current = files.find((f) => f.slot === slot);
    if (readonly && !current) return null;
    return (
      <Picker
        key={slot}
        privateLabel={credentials ? types[slot] : undefined}
        legacy={
          slot === "website" && !current
            ? files.find(
                (f) =>
                  f.slot ===
                  (path.startsWith("licences/") ? "certificate" : "photo"),
              )?.id
            : undefined
        }
        {...{ path, name, slot, current, readonly, recordVersion }}
        update={(v) => {
          set((old) => [
            ...old.filter((x) => x.slot !== slot),
            ...(v ? [v] : []),
          ]);
          if (slot !== "website") {
            add(false);
            pick("");
          }
          refreshDashboard();
        }}
      />
    );
  }
  return (
    <section className="grid gap-3 min-w-0">
      {credentials ? (
        <>
          {picker("website")}
          <details className="rounded-xl border p-4 min-w-0">
            <summary className="cursor-pointer font-semibold">
              <LockKeyhole size={16} className="inline mr-2" />
              {hindi
                ? "निजी दस्तावेज़ (वैकल्पिक)"
                : "Private Documents (Optional)"}{" "}
              · {files.filter((f) => f.slot !== "website").length}
            </summary>
            <p className="my-3 text-sm">
              {hindi
                ? "ये दस्तावेज़ सुरक्षित रखे जाते हैं और वेबसाइट पर नहीं दिखते। फ़ार्मेसी तैयारी में दस्तावेज़ों की जाँच होती है।"
                : "These documents are stored securely and are not visible on your website. Pharmacy Readiness checks for supporting evidence."}
            </p>
            {slots
              .filter((k) => k !== "website" && files.some((f) => f.slot === k))
              .map(picker)}
            {!readonly && unused.length > 0 && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    add(!adding);
                    pick("");
                  }}
                >
                  {adding
                    ? ui("Cancel")
                    : hindi
                      ? "दस्तावेज़ जोड़ें"
                      : "Add Document"}
                </Button>
                {adding && (
                  <>
                    <select
                      className="border rounded-xl p-3 bg-card w-full"
                      aria-label={hindi ? "दस्तावेज़ का प्रकार" : "Document type"}
                      value={selected}
                      onChange={(e) => pick(e.target.value)}
                    >
                      <option value="">
                        {hindi ? "दस्तावेज़ चुनें" : "Choose document type"}
                      </option>
                      {unused.map((k) => (
                        <option key={k} value={k}>
                          {types[k]}
                        </option>
                      ))}
                    </select>
                    {selected && picker(selected)}
                  </>
                )}
              </>
            )}
          </details>
        </>
      ) : (
        <>
          <p className="text-secondary">
            {ui("Private files · changes save immediately")}
          </p>
          {slots.map(picker)}
        </>
      )}
    </section>
  );
}
function Picker({
  path,
  name,
  slot,
  privateLabel,
  legacy,
  recordVersion,
  current,
  update,
  readonly,
}: {
  path: string;
  name: string;
  slot: string;
  privateLabel?: string;
  legacy?: string;
  current?: FileInfo;
  update: (v?: FileInfo) => void;
  readonly: boolean;
  recordVersion?: number;
}) {
  const ui = useCopy();

  const { hindi } = useIndia();
  const { request, data } = useOwner();
  const certificate = slot === "certificate" && path.startsWith("licences/");
  const tick = useSuccess();
  const portrait = slot === "photo" && path.startsWith("pharmacists/");
  const [percent, progress] = useState<number>();
  const [file, choose] = useState<File>(),
    [busy, working] = useState(false),
    [error, fail] = useState(""),
    [notice, info] = useState("");
  const input = useRef<HTMLInputElement>(null),
    cancel = useRef<AbortController | null>(null);
  const preview = usePreview(
    file?.type.startsWith("image/") ? file : undefined,
  );
  const website = slot === "website";
  const prepare = useRef(false);
  const [editing, edit] = useState(false);
  const [revision, refresh] = useState(0);
  const picture = website || slot === "logo" || slot === "photo";
  const max = picture ? 5 : 10,
    src = current ? path + "/" + current.id : undefined;
  function select(f?: File, immediate = false) {
    fail("");
    info("");
    choose(undefined);
    edit(false);
    if (!f) return;
    if (!f.size) {
      fail(
        hindi
          ? "फ़ाइल खाली है। दूसरी फ़ाइल चुनें।"
          : "This file is empty. Choose another file.",
      );
      return;
    }
    if (f.size > max * 1024 * 1024) {
      shakeOnError(input.current);
      fail(explanation("FILE_SIZE") + " (" + max + " MB)");
      return;
    }
    if (
      !(
        picture
          ? ["image/png", "image/jpeg", "image/webp"]
          : [
              "application/pdf",
              "image/jpeg",
              "image/png",
              ...(certificate ? ["image/webp"] : []),
            ]
      ).includes(f.type)
    ) {
      shakeOnError(input.current);
      fail(explanation("FILE_TYPE"));
      return;
    }
    choose(f);
    if (immediate) void act("upload", false, f);
  }
  async function act(
    action: "download" | "upload" | "remove" | "hide" | "show",
    confirmed = false,
    fileOverride?: File,
  ) {
    if (busy) return;
    if (action === "remove" && !confirmed) {
      await confirmAction(
        website
          ? hindi
            ? "वेबसाइट चित्र हटाएँ?"
            : "Remove website image?"
          : ui("Remove") + ui(" this private file?"),
        {
          hold: true,
          label: ui("Remove"),
          run: () => act("remove", true),
        },
      );
      return;
    }
    if (
      action === "upload" &&
      !website &&
      current &&
      !(await confirmAction(ui("Replace") + ui(" this private file?")))
    )
      return;
    working(true);
    fail("");
    info("");
    try {
      if (action === "download" && src && current) {
        const blob = await request<Blob>(src, "GET", undefined, {
          binary: true,
        });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = current.filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
        return;
      }
      if (action === "upload" && (fileOverride || file)) {
        const form = new FormData();
        form.append("file", fileOverride ?? file!);
        cancel.current = new AbortController();
        update(
          await request<FileInfo>(path + "/" + slot, "POST", form, {
            replace: current?.id,
            signal: cancel.current.signal,
            onProgress: progress,
          }),
        );
        progress(undefined);
        info(
          website
            ? hindi
              ? "चित्र अपडेट हुआ।"
              : "Image updated successfully."
            : ui("Uploaded privately."),
        );
        tick.mark();
        const host = document.querySelector(
          '[data-image-control="' + path + "/" + slot + '"]',
        );
        captureSuccess(
          host?.querySelector("[data-action-state]") ??
            host?.querySelector("input") ??
            null,
        )(
          website || slot === "logo" || path.startsWith("medicines/")
            ? "standard"
            : "subtle",
        );
      } else if (action === "hide" && !src && legacy) {
        await request("website/image-preview", "PATCH", {
          asset: legacy,
          kind: path.split("/")[0],
          recordVersion,
          boxes: [],
          action: "revoke",
        });
        refresh((v) => v + 1);
        refreshDashboard();
      } else if ((action === "hide" || action === "show") && src) {
        await request(src + "/" + action, "PATCH");
        refresh((v) => v + 1);
        refreshDashboard();
        info(
          action === "show"
            ? hindi
              ? "सेटिंग सहेजी गई।"
              : "Visibility updated."
            : hindi
              ? "वेबसाइट से छिपाया गया।"
              : "Hidden from website.",
        );
      } else if (action === "remove" && src) {
        await request(src, "DELETE");
        update();
        info(ui("File removed."));
      }
      if (website || certificate || portrait)
        notifyMedia(data.pharmacy.adminCode, data.pharmacy.slug);
      choose(undefined);
      if (input.current) input.current.value = "";
    } catch (e) {
      fail(
        cancel.current?.signal.aborted
          ? "Request cancelled. Reload to check whether the upload finished."
          : message(e),
      );
      return false;
    } finally {
      working(false);
      progress(undefined);
      cancel.current = null;
    }
  }
  return (
    <div
      className={
        privateLabel
          ? "py-3 border-t min-w-0"
          : "rounded-2xl border p-4 min-w-0"
      }
      data-image-control={path + "/" + slot}
      data-record={src}
      onDragOver={(e) => {
        e.preventDefault();
        if (!readonly && !busy) e.currentTarget.dataset.drop = "";
      }}
      onDragLeave={(e) => delete e.currentTarget.dataset.drop}
      onDrop={(e) => {
        e.preventDefault();
        delete e.currentTarget.dataset.drop;
        if (!busy && !readonly) select(e.dataTransfer.files[0]);
      }}
    >
      {privateLabel && (
        <strong className="flex gap-2">
          <LockKeyhole size={16} />
          {privateLabel}
        </strong>
      )}
      {website && (
        <div className="grid gap-2">
          <h3 className="font-bold">
            {hindi ? "वेबसाइट चित्र" : "Website image"}
          </h3>
          <p className="text-sm">
            {hindi
              ? "सार्वजनिक रिकॉर्ड पर यह चित्र सभी को दिखेगा। केवल अनुमति प्राप्त चित्र अपलोड करें। निजी विवरण पहले हटा दें।"
              : "This image will be visible to visitors on your pharmacy website. Upload only with permission. Remove private details first."}
          </p>
          {(current || legacy) && !readonly && (
            <CredentialState
              key={(current?.id ?? legacy!) + revision}
              asset={current?.id ?? legacy!}
              toggle={(show) => act(show ? "show" : "hide")}
              path={src}
              busy={busy}
            />
          )}
        </div>
      )}
      {current && !readonly && path.startsWith("medicines/") && (
        <ImageReview key={current.id} asset={current.id} kind="medicines" />
      )}
      <div className="flex items-center flex-wrap gap-3">
        {!website && !privateLabel && picture && (
          <Avatar name={name} path={src} />
        )}
        {!website && !privateLabel && (
          <strong className="capitalize">{slot}</strong>
        )}
        {current && (
          <>
            {(!website || readonly) && (
              <>
                <span>
                  {current.filename} · {Math.ceil(current.bytes / 1024)}{" "}
                  {ui("KB")}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => act("download")}
                >
                  <Download size={16} />
                  {ui("Download")}
                </Button>
              </>
            )}
            {!readonly &&
              data.role === "PHARMACY_OWNER" &&
              ((website || slot === "logo" || path.startsWith("medicines/")) &&
              src ? (
                <Removal
                  path={src}
                  name={current.filename}
                  disabled={busy}
                  media={(restore) => {
                    update(restore ? current : undefined);
                    notifyMedia(data.pharmacy.adminCode, data.pharmacy.slug);
                  }}
                />
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => act("remove")}
                >
                  <Trash2 size={16} />
                  {website
                    ? hindi
                      ? "चित्र हटाएँ"
                      : "Remove Image"
                    : ui("Remove")}
                </Button>
              ))}
          </>
        )}
      </div>
      {!readonly && (
        <>
          {!file && (
            <div className="flex flex-wrap gap-2 items-center">
              <Button
                type="button"
                variant={website ? "default" : "ghost"}
                disabled={busy}
                onClick={() => {
                  prepare.current = false;
                  input.current?.click();
                }}
              >
                {website
                  ? current
                    ? hindi
                      ? "चित्र बदलें"
                      : "Change Image"
                    : hindi
                      ? "चित्र अपलोड करें"
                      : "Upload Image"
                  : current
                    ? ui("Replace")
                    : ui("Choose or drop")}
              </Button>
              {website && (
                <button
                  className="underline text-sm min-h-11"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    prepare.current = true;
                    input.current?.click();
                  }}
                >
                  {path.startsWith("licences/")
                    ? hindi
                      ? "अपलोड से पहले छिपाएँ"
                      : "Redact before upload"
                    : hindi
                      ? "अपलोड से पहले काटें"
                      : "Crop before upload"}
                </button>
              )}
              {!current && (
                <small>
                  {picture
                    ? "JPEG, PNG, WebP"
                    : certificate
                      ? "PDF, JPEG, PNG, WebP"
                      : "PDF, JPEG, PNG"}{" "}
                  · {max} MB
                </small>
              )}
            </div>
          )}
          <input
            ref={input}
            aria-label={
              website
                ? hindi
                  ? "वेबसाइट चित्र चुनें"
                  : "Choose website image"
                : ui("Choose ") + slot
            }
            type="file"
            disabled={busy}
            accept={
              picture
                ? ".jpg,.jpeg,.webp,.png"
                : certificate
                  ? ".pdf,.jpg,.jpeg,.png,.webp"
                  : ".pdf,.jpg,.jpeg,.png"
            }
            hidden
            onChange={(e) => {
              select(e.target.files?.[0], website && !prepare.current);
              e.target.value = "";
            }}
          />
          {portrait && current && !file && src && (
            <button
              className="underline my-2"
              type="button"
              disabled={busy}
              onClick={async () => {
                working(true);
                try {
                  const blob = await request<Blob>(src, "GET", undefined, {
                    binary: true,
                  });
                  select(
                    new File([blob], current.filename, { type: current.mime }),
                  );
                } catch (e) {
                  fail(message(e));
                } finally {
                  working(false);
                }
              }}
            >
              {hindi ? "मौजूदा फ़ोटो काटें" : "Crop current photograph"}
            </button>
          )}
          {!busy && preview && (website || portrait || certificate) && (
            <div className="max-w-xs mt-3">
              <Zoom src={preview} label={ui("Selected preview")} />
              {website && path.startsWith("licences/") && !busy ? (
                <LicenceMask
                  src={preview}
                  open={editing}
                  toggle={edit}
                  apply={select}
                />
              ) : (
                (website || portrait) &&
                !busy && <PortraitCrop src={preview} apply={select} />
              )}
            </div>
          )}
          {file && !busy && (
            <div className="flex gap-2 mt-3 items-center flex-wrap">
              {preview && !website && !portrait && !certificate && (
                <Image
                  unoptimized
                  src={preview}
                  width={72}
                  height={72}
                  alt={ui("Selected preview")}
                  className="object-contain"
                />
              )}
              {file.name}
              <AnimatedButton
                busy={busy && percent == null && !tick.success}
                success={tick.success}
                type="button"
                disabled={busy || editing || (website && !preview)}
                onClick={() => act("upload")}
              >
                <Upload size={16} />
                {website
                  ? hindi
                    ? "वेबसाइट चित्र अपलोड करें"
                    : "Upload Website Image"
                  : current
                    ? ui("Replace")
                    : ui("Upload")}
              </AnimatedButton>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  if (busy) cancel.current?.abort();
                  else {
                    select();
                    if (input.current) input.current.value = "";
                  }
                }}
              >
                {ui("Cancel")}
              </Button>
            </div>
          )}
        </>
      )}
      {error && (
        <div role="alert" className="problem mt-2">
          {ui(error)}
          {!readonly && (
            <button
              type="button"
              disabled={busy}
              className="underline block py-2"
              onClick={() => input.current?.click()}
            >
              {hindi ? "दूसरी फ़ाइल चुनें" : "Choose Another File"}
            </button>
          )}
        </div>
      )}
      <UploadProgress value={percent} cancel={() => cancel.current?.abort()} />
      <p role="status">
        {busy ? (percent == null ? ui("Working…") : null) : ui(notice)}
      </p>
    </div>
  );
}

function CredentialState({
  asset,
  toggle,
  path,
  busy,
}: {
  asset: string;
  toggle: (visible: boolean) => void;
  path?: string;
  busy: boolean;
}) {
  const { request } = useOwner(),
    { hindi } = useIndia();
  const t = (en: string, hi: string) => (hindi ? hi : en);
  const labels = {
    private: t("Uploaded — Private", "अपलोड किया गया — निजी"),
    awaiting: t(
      "Image saved — publish your website to make it visible",
      "स्वीकृत — प्रकाशन लंबित",
    ),
    published: t(
      "Visible on your website",
      "प्रकाशित — सार्वजनिक रूप से दिखाई देता है",
    ),
    hidden: t("Hidden from website", "वेबसाइट से छिपा हुआ"),
  };
  const { value, pending } = useResource<{
    status: keyof typeof labels;
    src?: string;
    eligible: boolean;
  }>("website/credential-status/" + asset);
  const [hidden, setHidden] = useState<Blob>();
  const preview = usePreview(hidden);
  useEffect(() => {
    if (!value || value.src || !path) return;
    let live = true;
    request<Blob>(path, "GET", undefined, { binary: true })
      .then((blob) => {
        if (live) setHidden(blob);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [value, path, request]);
  if (!value) return pending;
  if (!path && !value.src) return null;
  const image = value.src || preview;
  return (
    <div className="flex items-center gap-4 flex-wrap">
      {image && (
        <div className="w-28">
          <Zoom src={image} label={t("Preview image", "चित्र देखें")} />
        </div>
      )}
      <div className="grid gap-1 text-sm">
        <strong role="status">{labels[value.status]}</strong>
        <label className="flex gap-2 items-center min-h-11">
          <input
            type="checkbox"
            role="switch"
            className="size-5 accent-primary"
            checked={!!value.src}
            disabled={busy}
            onChange={(e) => toggle(e.target.checked)}
          />
          {t("Show on Website", "वेबसाइट पर दिखाएँ")}
        </label>
        {!value.eligible && value.src && (
          <p>
            {t(
              "The record must be active, valid and public.",
              "रिकॉर्ड सक्रिय, मान्य और सार्वजनिक होना चाहिए।",
            )}
          </p>
        )}
      </div>
    </div>
  );
}

// Flatten the selected mask locally. Repeating the action adds another mask.
// The upload remains disabled while a rectangle is being positioned.
function LicenceMask({
  src,
  open,
  toggle,
  apply,
}: {
  src: string;
  open: boolean;
  toggle: (v: boolean) => void;
  apply: (file: File) => void;
}) {
  const { hindi } = useIndia();
  const [box, set] = useState([10, 10, 45, 10]),
    [failed, fail] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const [x, y, w, h] = box;
  function mask() {
    const img = image.current;
    if (!img?.naturalWidth) {
      fail(true);
      return;
    }
    const canvas = document.createElement("canvas");
    const factor = Math.min(
      1,
      1440 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    canvas.width = Math.max(1, Math.round(img.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * factor));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      fail(true);
      return;
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#111";
    ctx.fillRect(
      (canvas.width * x) / 100 - 2,
      (canvas.height * y) / 100 - 2,
      (canvas.width * w) / 100 + 4,
      (canvas.height * h) / 100 + 4,
    );
    canvas.toBlob((blob) => {
      if (!blob) {
        fail(true);
        return;
      }
      if (image.current === img)
        apply(new File([blob], "redacted.png", { type: "image/png" }));
    }, "image/png");
  }
  return (
    <div className="grid gap-3">
      <button
        type="button"
        className="underline min-h-11"
        onClick={() => toggle(!open)}
      >
        {open
          ? hindi
            ? "बदलाव रद्द करें"
            : "Discard rectangle"
          : hindi
            ? "निजी विवरण छिपाएँ"
            : "Redact private details"}
      </button>
      {open && (
        <>
          <div className="relative">
            <Image
              unoptimized
              ref={image}
              src={src}
              alt={hindi ? "चित्र का पूर्वावलोकन" : "Mask preview"}
              width={1440}
              height={1440}
              className="block w-full h-auto"
            />
            <span
              className="absolute bg-black"
              style={{
                left: x + "%",
                top: y + "%",
                width: Math.min(100 - x, w) + "%",
                height: Math.min(100 - y, h) + "%",
              }}
            />
          </div>
          {(hindi
            ? ["बायाँ", "ऊपर", "चौड़ाई", "ऊँचाई"]
            : ["Left", "Top", "Width", "Height"]
          ).map((label, i) => (
            <label key={i} className="grid gap-1">
              {label}
              <input
                type="range"
                min={i < 2 ? 0 : 1}
                max={i < 2 ? 99 : 100}
                value={box[i]}
                onChange={(e) =>
                  set(box.map((v, j) => (i === j ? e.target.valueAsNumber : v)))
                }
              />
            </label>
          ))}
          <button
            type="button"
            className="border rounded-lg min-h-11"
            onClick={mask}
          >
            {hindi ? "मास्क लागू करें" : "Apply opaque mask"}
          </button>
          {failed && (
            <p role="alert">
              {hindi ? "चित्र दोबारा चुनें।" : "Select the image again."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
