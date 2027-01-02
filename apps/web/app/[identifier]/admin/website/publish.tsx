"use client";
import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { Button } from "@pharmora/ui";
import { CopyButton, useSuccess, AnimatedButton } from "@/app/action-motion";
import { captureSuccess } from "@/app/burst";
import { useCopy, useIndia } from "@/i18n/copy";
import {
  message,
  useOwner,
  useResource,
  notifyMedia,
  refreshDashboard,
} from "../controls";
import { Review, type Summary, type Ask } from "../publishing/review";
import type { QrStudio } from "../../../../../../packages/types/qr";
export function Links({ url, live }: { url: string; live: boolean }) {
  const ui = useCopy(),
    { hindi } = useIndia(),
    [feedback, say] = useState("");
  return (
    <div className="flex gap-4 items-center flex-wrap text-sm font-semibold">
      <CopyButton
        plain
        value={url}
        onCopied={() => say(ui("Address copied."))}
        onFailure={() => say(url)}
      >
        {ui("Copy URL")}
      </CopyButton>
      {live && (
        <>
          <a href={url} target="_blank" rel="noopener noreferrer">
            {ui("View live website")} ↗
          </a>
          <a
            target="_blank"
            rel="noopener noreferrer"
            href={"https://wa.me/?text=" + encodeURIComponent(url)}
          >
            {hindi ? "WhatsApp पर साझा करें" : "Share via WhatsApp"}
          </a>
          <button
            onClick={async () => {
              try {
                if (navigator.share) await navigator.share({ url });
                else {
                  await navigator.clipboard.writeText(url);
                  say(ui("Address copied."));
                }
              } catch (e) {
                if ((e as Error).name !== "AbortError") say(url);
              }
            }}
          >
            {ui("Share website")}
          </button>
        </>
      )}
      <output className="break-all">{feedback}</output>
    </div>
  );
}
function QR() {
  const { value, pending } = useResource<QrStudio>("qr"),
    { request, base } = useOwner(),
    { hindi } = useIndia();
  const [src, set] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    if (!value?.eligible) return;
    const c = new AbortController();
    let url = "";
    request<Blob>(
      "qr/download/png",
      "POST",
      { stamp: value.stamp, settings: value.settings },
      { binary: true, signal: c.signal },
    )
      .then((blob) => {
        if (!c.signal.aborted) {
          url = URL.createObjectURL(blob);
          set(url);
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(message(e));
      });
    return () => {
      c.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [value, request]);
  return src ? (
    <a
      className="underline grid justify-items-center"
      download="pharmora-qr.png"
      href={src}
    >
      <Image src={src} unoptimized width={160} height={160} alt="QR" />
      {hindi ? "QR कोड डाउनलोड करें" : "Download QR code"}
    </a>
  ) : !value ? (
    pending
  ) : (
    <a href={base + "/qr"}>
      {error} {hindi ? "मेरा QR कोड" : "My QR code"} ↗
    </a>
  );
}
export function Publish({ close }: { close: () => void }) {
  const tick = useSuccess(),
    ref = useRef<HTMLDialogElement>(null),
    lock = useRef(false);
  const { request, data } = useOwner(),
    ui = useCopy(),
    { hindi } = useIndia();
  const [busy, work] = useState(false),
    [success, set] = useState(""),
    [error, fail] = useState("");
  const {
    value: s,
    pending,
    reload,
  } = useResource<Summary>("publishing/status");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const submit: Ask = async (path, _title, _detail, body) => {
    if (!s || lock.current) return;
    lock.current = true;
    work(true);
    try {
      await request("publishing/" + path, "POST", {
        ...body,
        confirm: true,
        revision: s.revision,
      });
      await tick.complete();
      ref.current?.scrollTo(0, 0);
      set(new URL("/" + s.slug, process.env.NEXT_PUBLIC_APP_URL).href);
      captureSuccess(ref.current)("celebration");
      notifyMedia(data.pharmacy.adminCode, data.pharmacy.slug);
      refreshDashboard();
    } catch (e) {
      ref.current?.scrollTo(0, 0);
      fail(message(e));
      lock.current = false;
    } finally {
      work(false);
    }
  };
  return (
    <dialog
      ref={ref}
      aria-label={ui("Publishing")}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClose={close}
      className="m-auto bg-card text-foreground rounded-3xl w-[min(94vw,36rem)] max-h-[90dvh] backdrop:bg-plum-950/60 border"
    >
      <div className="grid gap-4 p-4">
        {success ? (
          <div
            className="grid gap-4 text-center justify-items-center py-3"
            role="status"
          >
            <h2>{ui("Your website is live.")}</h2>
            <strong className="break-all">{success}</strong>
            <Links url={success} live />
            <QR />
            <AnimatedButton
              busy={false}
              success={false}
              onClick={() => ref.current?.close()}
            >
              {hindi ? "मेरी वेबसाइट पर लौटें" : "Return to My Website"}
            </AnimatedButton>
          </div>
        ) : (
          <>
            <div className="cluster">
              <strong className="mr-auto">{ui("Publishing")}</strong>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => ref.current?.close()}
              >
                {ui("Close")}
              </Button>
            </div>
            {error ? (
              <div role="alert">
                <p>{ui(error)}</p>
                <Button
                  onClick={() => {
                    fail("");
                    reload();
                  }}
                >
                  {hindi ? "फिर से जाँचें" : "Recheck and retry"}
                </Button>
              </div>
            ) : s ? (
              <Review
                summary={s}
                compact
                source=""
                clear={() => reload()}
                ask={submit}
                busy={busy}
                published={tick.success}
              />
            ) : (
              pending
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
