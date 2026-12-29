"use client";
import { useCopy } from "@/i18n/copy";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { LockKeyhole, Upload, Download, Trash2 } from "lucide-react";
import { Button } from "@pharmora/ui";
import type { FileInfo } from "@pharmora/types";
import { useOwner, refreshDashboard, message } from "./controls";

function usePreview(blob?: Blob) {
  const [url, set] = useState("");
  useEffect(() => {
    if (!blob) return;
    const reader = new FileReader();
    reader.onload = () => set(String(reader.result));
    reader.readAsDataURL(blob);
    return () => reader.abort();
  }, [blob]);
  return blob ? url : "";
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
}: {
  path: string;
  initial: FileInfo[];
  name: string;
  readonly?: boolean;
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
  readonly,
}: {
  path: string;
  name: string;
  slot: string;
  current?: FileInfo;
  update: (v?: FileInfo) => void;
  readonly: boolean;
}) {
  const ui = useCopy();

  const { request } = useOwner();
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
      fail("File exceeds " + max + " MB.");
      return;
    }
    if (
      !(
        picture
          ? ["image/png", "image/jpeg", "image/webp"]
          : ["application/pdf", "image/jpeg", "image/png"]
      ).includes(f.type)
    ) {
      fail("Unsupported format.");
      return;
    }
    choose(f);
  }
  async function act(action: "download" | "upload" | "remove") {
    if (busy) return;
    if (
      action !== "download" &&
      current &&
      !confirm(
        (action === "remove" ? ui("Remove") : ui("Replace")) +
          ui(" this private file?"),
      )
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
          }),
        );
        info(ui("Uploaded privately."));
      } else if (action === "remove" && src) {
        await request(src, "DELETE");
        update();
        info(ui("File removed."));
      }
      choose(undefined);
      if (input.current) input.current.value = "";
    } catch (e) {
      fail(
        cancel.current?.signal.aborted
          ? "Request cancelled. Reload to check whether the upload finished."
          : message(e),
      );
    } finally {
      working(false);
      cancel.current = null;
    }
  }
  return (
    <div
      className="rounded-2xl border p-4 min-w-0"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy && !readonly) select(e.dataTransfer.files[0]);
      }}
    >
      <div className="flex items-center flex-wrap gap-3">
        {picture && <Avatar name={name} path={src} />}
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
            {ui("Choose or drop")}{" "}
            {picture ? ui("JPEG, PNG or WebP") : ui("PDF, JPEG or PNG")}{" "}
            {ui("· up to")} {max} {ui("MB")}
            <input
              ref={input}
              aria-label={ui("Choose ") + slot}
              type="file"
              disabled={busy}
              accept={
                picture ? ".jpg,.jpeg,.webp,.png" : ".pdf,.jpg,.jpeg,.png"
              }
              className="block max-w-full mt-2 file:bg-muted file:text-foreground file:rounded-lg file:p-2 file:mr-2"
              onChange={(e) => select(e.target.files?.[0])}
            />
          </label>
          {file && (
            <div className="flex gap-2 mt-3 items-center flex-wrap">
              {preview && (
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
              <Button
                type="button"
                disabled={busy}
                onClick={() => act("upload")}
              >
                <Upload size={16} />
                {current ? ui("Replace") : ui("Upload")}
              </Button>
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
      <p role="status" aria-busy={busy}>
        {busy ? ui("Working…") : ui(notice)}
      </p>
    </div>
  );
}
