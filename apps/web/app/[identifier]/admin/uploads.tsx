"use client";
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

  const slots = path.startsWith("medicines")
    ? ["photo"]
    : path.startsWith("profile")
      ? ["logo"]
      : path.startsWith("licences")
        ? ["certificate", "renewal", "support"]
        : ["photo", "registration", "qualification", "renewal", "support"];
  const [files, set] = useState(initial);
  return (
    <section className="grid gap-3">
      <p className="flex items-center gap-2 text-secondary">
        <LockKeyhole size={16} />
        {ui("Private files · changes save immediately")}
      </p>
      {slots.map((slot) => {
        const current = files.find((f) => f.slot === slot);
        if (readonly && !current) return null;
        return (
          <Picker
            key={slot}
            recordVersion={recordVersion}
            {...{ path, name, slot, current, readonly }}
            update={(v) => {
              set((old) => [
                ...old.filter((x) => x.slot !== slot),
                ...(v ? [v] : []),
              ]);
              refreshDashboard();
            }}
          />
        );
      })}
    </section>
  );
}
function Picker({
  path,
  name,
  slot,
  current,
  update,
  recordVersion,
  readonly,
}: {
  path: string;
  name: string;
  slot: string;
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
  const picture = slot === "logo" || slot === "photo";
  const max = picture ? 5 : 10,
    src = current ? path + "/" + current.id : undefined;
  function select(f?: File) {
    fail("");
    info("");
    choose(undefined);
    if (!f) return;
    if (f.size > max * 1024 * 1024) {
      shakeOnError(input.current);
      fail("File exceeds " + max + " MB.");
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
      fail("Unsupported format.");
      return;
    }
    choose(f);
  }
  async function act(
    action: "download" | "upload" | "remove",
    confirmed = false,
  ) {
    if (busy) return;
    if (action === "remove" && !confirmed) {
      await confirmAction(ui("Remove") + ui(" this private file?"), {
        hold: true,
        label: ui("Remove"),
        run: () => act("remove", true),
      });
      return;
    }
    if (
      action === "upload" &&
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
      if (action === "upload" && file) {
        const form = new FormData();
        form.append("file", file);
        cancel.current = new AbortController();
        update(
          await request<FileInfo>(path + "/" + slot, "POST", form, {
            replace: current?.id,
            signal: cancel.current.signal,
            onProgress: certificate || portrait ? progress : undefined,
          }),
        );
        progress(undefined);
        info(ui("Uploaded privately."));
        tick.mark();
        await new Promise((resolve) => setTimeout(resolve, 650));
      } else if (action === "remove" && src) {
        await request(src, "DELETE");
        update();
        info(ui("File removed."));
      }
      if (certificate || portrait)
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
      className="rounded-2xl border p-4 min-w-0"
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
      {(portrait || certificate) && (
        <div className="grid gap-2">
          <h3 className="font-bold text-lg">
            {ui(certificate ? "Licence image" : "Profile photo")}
          </h3>
          {!current ? (
            <p>{hindi ? "कोई चित्र अपलोड नहीं किया गया" : "No image uploaded"}</p>
          ) : (
            !readonly && <CredentialState key={current.id} asset={current.id} />
          )}
        </div>
      )}
      {current && !readonly && (certificate || portrait) && !file && (
        <ImageReview
          key={current.id}
          asset={current.id}
          recordVersion={recordVersion}
          busy={busy}
          kind={portrait ? "pharmacists" : "licences"}
        />
      )}
      {current && !readonly && path.startsWith("medicines/") && (
        <ImageReview key={current.id} asset={current.id} kind="medicines" />
      )}
      <div className="flex items-center flex-wrap gap-3">
        {(picture || (certificate && current?.mime !== "application/pdf")) && (
          <Avatar name={name} path={src} />
        )}
        <strong className="capitalize">
          {slot === "support" ? ui("Supporting document") : slot}
        </strong>
        {current && (
          <>
            <span>
              {current.filename} · {Math.ceil(current.bytes / 1024)} {ui("KB")}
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
            {!readonly && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => act("remove")}
              >
                <Trash2 size={16} />
                {ui("Remove")}
              </Button>
            )}
          </>
        )}
      </div>
      {!readonly && (
        <>
          <label className="mt-3 block p-3 text-xs text-secondary rounded-xl bg-background border border-dashed cursor-pointer">
            {(certificate || portrait) && (
              <strong className="block mb-1 text-sm text-primary">
                {current
                  ? hindi
                    ? "चित्र बदलें"
                    : "Replace image"
                  : portrait
                    ? hindi
                      ? "फ़ोटो अपलोड करें"
                      : "Upload photograph"
                    : hindi
                      ? "प्रमाणपत्र अपलोड करें"
                      : "Upload certificate"}
              </strong>
            )}
            {ui("Choose or drop")}{" "}
            {picture
              ? ui("JPEG, PNG or WebP")
              : certificate
                ? "PDF, JPEG, PNG, WebP"
                : ui("PDF, JPEG or PNG")}{" "}
            {ui("· up to")} {max} {ui("MB")}
            <input
              ref={input}
              aria-label={ui("Choose ") + slot}
              type="file"
              disabled={busy}
              accept={
                picture
                  ? ".jpg,.jpeg,.webp,.png"
                  : certificate
                    ? ".pdf,.jpg,.jpeg,.png,.webp"
                    : ".pdf,.jpg,.jpeg,.png"
              }
              className="block max-w-full mt-2 file:bg-muted file:text-foreground file:rounded-lg file:p-2 file:mr-2"
              onChange={(e) => select(e.target.files?.[0])}
            />
          </label>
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
          {preview && (portrait || certificate) && (
            <div className="max-w-xs mt-3">
              <Zoom src={preview} label={ui("Selected preview")} />
              {portrait && !busy && (
                <PortraitCrop src={preview} apply={select} />
              )}
            </div>
          )}
          {file && (
            <div className="flex gap-2 mt-3 items-center flex-wrap">
              {preview && !portrait && !certificate && (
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
                disabled={busy}
                onClick={() => act("upload")}
              >
                <Upload size={16} />
                {current ? ui("Replace") : ui("Upload")}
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
        <p role="alert" className="mt-2 text-red-700 dark:text-red-300">
          {ui(error)}
        </p>
      )}
      {percent != null && (
        <label className="grid gap-1">
          {percent === 100
            ? hindi
              ? "निजी फ़ाइल संसाधित हो रही है…"
              : "Processing private upload…"
            : ui("Upload") + " · " + percent + "%"}
          <progress
            className="w-full accent-primary"
            value={percent === 100 ? undefined : percent}
            max={100}
          />
        </label>
      )}
      <p role="status">
        {busy ? (percent == null ? ui("Working…") : null) : ui(notice)}
      </p>
    </div>
  );
}

function CredentialState({ asset }: { asset: string }) {
  const { base } = useOwner(),
    { hindi } = useIndia();
  const t = (en: string, hi: string) => (hindi ? hi : en);
  const labels = {
    private: t("Uploaded — Private", "अपलोड किया गया — निजी"),
    awaiting: t("Approved — Awaiting publication", "स्वीकृत — प्रकाशन लंबित"),
    published: t(
      "Published — Publicly visible",
      "प्रकाशित — सार्वजनिक रूप से दिखाई देता है",
    ),
    hidden: t("Hidden from website", "वेबसाइट से छिपा हुआ"),
  };
  const { value, pending, reload } = useResource<{
    status: keyof typeof labels;
    approved: boolean;
    eligible: boolean;
    src?: string;
  }>("website/credential-status/" + asset);
  useEffect(() => {
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);
  if (!value) return pending;
  return (
    <div className="rounded-xl bg-muted p-4 grid gap-3 text-sm">
      <strong role="status">{labels[value.status]}</strong>
      {value.src && (
        <div className="max-w-48">
          <Zoom
            src={value.src}
            label={t("Approved image preview", "स्वीकृत चित्र का पूर्वावलोकन")}
          />
        </div>
      )}
      {!value.eligible ? (
        <a
          className="underline"
          href={
            base + "/website-preview?display=credentials#display-credentials"
          }
        >
          {value.approved
            ? t(
                "Check active status and validity dates before sharing.",
                "साझा करने से पहले सक्रिय स्थिति और वैधता जाँचें।",
              )
            : t(
                "Approve the record in Display preferences first.",
                "पहले प्रदर्शन प्राथमिकताओं में रिकॉर्ड स्वीकृत करें।",
              )}
        </a>
      ) : value.status === "awaiting" ? (
        <a className="underline" href={base + "/publishing"}>
          {t(
            "Review and publish this update",
            "बदलाव की समीक्षा करें और प्रकाशित करें",
          )}
        </a>
      ) : (
        value.status !== "published" && (
          <p>
            {t(
              "Review the private preview below, confirm permission and approve the image separately. Then publish the website update.",
              "नीचे निजी पूर्वावलोकन देखें, अनुमति की पुष्टि करें और चित्र अलग से स्वीकृत करें। फिर वेबसाइट अपडेट प्रकाशित करें।",
            )}
          </p>
        )
      )}
      <button
        type="button"
        className="justify-self-start underline"
        onClick={reload}
      >
        {t("Refresh status", "स्थिति रीफ़्रेश करें")}
      </button>
    </div>
  );
}
