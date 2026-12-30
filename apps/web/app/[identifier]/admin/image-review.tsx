"use client";
import { confirmAction } from "@/app/confirmation";
import { useRef, useState } from "react";
import Image from "next/image";
import { useIndia } from "@/i18n/copy";
import { Zoom } from "../_site/gallery";
import { useOwner, message, notifyMedia, refreshDashboard } from "./controls";
type Box = { x: number; y: number; w: number; h: number };
export function ImageReview({
  asset,
  kind,
  approve,
  recordVersion,
  busy,
}: {
  asset: string;
  kind: "licences" | "pharmacists" | "medicines";
  approve?: (boxes: Box[]) => Promise<boolean>;
  busy?: boolean;
  recordVersion?: number;
}) {
  const { request, data } = useOwner();
  const { hindi } = useIndia();
  const t = (en: string, hi: string) => (hindi ? hi : en);
  const direct = kind !== "medicines" && !approve;
  const [note, tell] = useState(""),
    [consent, allow] = useState(false),
    [adjusting, adjust] = useState(false);
  const [view, set] = useState<{ src: string | null; approved: boolean }>(),
    [boxes, mask] = useState<Box[]>([]),
    [pending, wait] = useState(false),
    [error, fail] = useState("");
  const [box, change] = useState<Box>({ x: 0.1, y: 0.1, w: 0.4, h: 0.08 });
  const start = useRef<{ x: number; y: number } | null>(null);
  if (data.role !== "PHARMACY_OWNER") return null;
  async function load(next: Box[], action = "preview") {
    wait(true);
    tell("");
    fail("");
    try {
      const result = await request<{ src: string | null; approved: boolean }>(
        "website/image-preview",
        "PATCH",
        { asset, kind, boxes: next, action, recordVersion, consent },
      );
      if (action !== "preview") {
        notifyMedia(data.pharmacy.adminCode, data.pharmacy.slug);
        refreshDashboard();
        tell(
          action === "approve"
            ? t(
                "Approved for Studio. Publish updates to display the image on the live site.",
                "स्टूडियो के लिए स्वीकृत। वेबसाइट पर दिखाने के लिए बदलाव प्रकाशित करें।",
              )
            : t("Public image withdrawn.", "सार्वजनिक चित्र हटाया गया।"),
        );
        allow(false);
      }
      adjust(false);
      set(result);
      mask(next);
    } catch (e) {
      fail(message(e));
      return false;
    } finally {
      wait(false);
    }
  }
  const licence = kind === "licences";
  function point(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect(),
      clamp = (n: number) => Math.max(0, Math.min(1, n));
    return {
      x: clamp((e.clientX - r.left) / r.width),
      y: clamp((e.clientY - r.top) / r.height),
    };
  }
  return (
    <fieldset disabled={pending || busy} className="grid gap-3 min-w-0 text-sm">
      {!view?.src ? (
        <button
          type="button"
          className="underline text-left"
          onClick={() => load([])}
        >
          {direct
            ? t(
                licence
                  ? "Enlarge, redact & manage public licence image"
                  : "Preview & manage public photograph",
                "पूर्वावलोकन और सार्वजनिक प्रदर्शन सेटिंग",
              )
            : licence
              ? t(
                  "Review private first page for public display",
                  "निजी पहले पृष्ठ की समीक्षा करें",
                )
              : t(
                  "Review private photo for public display",
                  "सार्वजनिक फ़ोटो की समीक्षा करें",
                )}
        </button>
      ) : (
        <>
          {direct && (
            <>
              <p className="font-semibold">
                {licence
                  ? t(
                      "Private first page · Only applied masks hide information",
                      "निजी पहला पृष्ठ · केवल लागू किए गए मास्क जानकारी छिपाते हैं",
                    )
                  : t("Private photograph", "निजी फ़ोटो")}
              </p>
              <div className="max-w-44">
                <Zoom
                  src={view.src}
                  label={t("Enlarge private preview", "निजी पूर्वावलोकन बड़ा करें")}
                />
              </div>
            </>
          )}
          {licence && !(direct && view.approved) && (
            <p>
              {t(
                "Drag over sensitive details or adjust the rectangle below. Apply each mask before approving. Only the flattened first page is shared.",
                "संवेदनशील जानकारी पर खींचें या नीचे का आयत समायोजित करें। स्वीकृति से पहले सभी मास्क लगाएँ। केवल पहले पृष्ठ का चित्र साझा होगा।",
              )}
            </p>
          )}
          <div
            className="relative w-fit max-w-full"
            style={{
              touchAction:
                licence && !(direct && view.approved) ? "none" : "auto",
            }}
            onPointerDown={(e) => {
              if (licence && !(direct && view.approved)) {
                start.current = point(e);
                e.currentTarget.setPointerCapture(e.pointerId);
              }
            }}
            onLostPointerCapture={() => (start.current = null)}
            onPointerMove={(e) => {
              const a = start.current;
              if (!a) return;
              const b = point(e);
              adjust(true);
              change({
                x: Math.min(a.x, b.x),
                y: Math.min(a.y, b.y),
                w: Math.abs(a.x - b.x),
                h: Math.abs(a.y - b.y),
              });
            }}
          >
            <Image
              unoptimized
              draggable={false}
              src={view.src}
              width={1440}
              height={1440}
              className="block w-auto h-auto max-w-full max-h-[65vh]"
              alt="Private review"
            />
            {licence && !(direct && view.approved) && (
              <span
                className="absolute border-2 border-dashed border-plum-600 pointer-events-none"
                style={{
                  left: box.x * 100 + "%",
                  top: box.y * 100 + "%",
                  width: box.w * 100 + "%",
                  height: box.h * 100 + "%",
                }}
              />
            )}
          </div>
          {licence && !(direct && view.approved) && (
            <>
              {(["x", "y", "w", "h"] as const).map((k, i) => (
                <label key={k}>
                  {
                    (hindi
                      ? ["बायाँ", "ऊपर", "चौड़ाई", "ऊँचाई"]
                      : ["Left", "Top", "Width", "Height"])[i]
                  }{" "}
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step=".001"
                    value={box[k]}
                    onChange={(e) => {
                      adjust(true);
                      change({ ...box, [k]: e.target.valueAsNumber });
                    }}
                  />
                </label>
              ))}
              <button
                type="button"
                disabled={!box.w || !box.h || boxes.length >= 32}
                onClick={() => load([...boxes, box])}
              >
                {t("Apply opaque mask", "अपारदर्शी मास्क लगाएँ")}
              </button>
              {!!boxes.length && (
                <button type="button" onClick={() => load(boxes.slice(0, -1))}>
                  {t("Undo last mask", "पिछला मास्क हटाएँ")}
                </button>
              )}
              {adjusting && (
                <button type="button" onClick={() => adjust(false)}>
                  {t("Discard pending rectangle", "अधूरा मास्क हटाएँ")}
                </button>
              )}
              <strong>
                {t(
                  "Dashed outlines are visible only here. Only solid masks hide information.",
                  "केवल ठोस मास्क जानकारी छिपाते हैं। बिंदीदार रेखाएँ सिर्फ़ यहाँ दिखती हैं।",
                )}
              </strong>
            </>
          )}
          {direct && view.approved && (
            <p>
              {t(
                "An image is already approved. Withdraw approval before changing the public image.",
                "चित्र पहले से स्वीकृत है। बदलने से पहले स्वीकृति हटाएँ।",
              )}
            </p>
          )}
          {kind !== "medicines" && !view.approved && (
            <label className="flex gap-2 items-start">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => allow(e.target.checked)}
              />
              <span>
                {licence
                  ? t(
                      "Show licence image publicly",
                      "लाइसेंस चित्र सार्वजनिक दिखाएँ",
                    )
                  : t(
                      "Show pharmacist photo publicly",
                      "फ़ार्मासिस्ट की फ़ोटो सार्वजनिक दिखाएँ",
                    )}{" "}
                ·{" "}
                {licence
                  ? t(
                      "I have permission to share the masked image. Approve licence details in Display preferences first.",
                      "मुझे मास्क किया चित्र साझा करने की अनुमति है। पहले लाइसेंस विवरण स्वीकृत करें।",
                    )
                  : t(
                      "I have permission to publish this photograph. Approve profile details in Display preferences first.",
                      "मुझे यह फ़ोटो प्रकाशित करने की अनुमति है। पहले प्रोफ़ाइल विवरण स्वीकृत करें।",
                    )}
              </span>
            </label>
          )}
          {!(direct && view.approved) && (
            <button
              type="button"
              disabled={adjusting || (kind !== "medicines" && !consent)}
              className="bg-primary text-white p-3 rounded-xl"
              onClick={() => {
                void confirmAction(
                  licence
                    ? t(
                        "Share this image publicly? Confirm that the solid masks cover all private information.",
                        "क्या सभी निजी जानकारी मास्क की गई है? चित्र सार्वजनिक करें?",
                      )
                    : t("Share this photograph publicly?", "फ़ोटो सार्वजनिक करें?"),
                  {
                    label: t(
                      "Approve for public display",
                      "सार्वजनिक प्रदर्शन स्वीकृत करें",
                    ),
                    run: () =>
                      approve ? approve(boxes) : load(boxes, "approve"),
                  },
                );
              }}
            >
              {licence
                ? t(
                    "Approve image for public display",
                    "सार्वजनिक प्रदर्शन के लिए चित्र स्वीकृत करें",
                  )
                : t(
                    "Approve photo for public display",
                    "सार्वजनिक प्रदर्शन के लिए फ़ोटो स्वीकृत करें",
                  )}
            </button>
          )}
          {!approve && view.approved && (
            <button
              type="button"
              onClick={() =>
                confirmAction(t("Revoke public image", "सार्वजनिक चित्र हटाएँ"), {
                  hold: true,
                  run: () => load([], "revoke"),
                })
              }
            >
              {licence
                ? t("Withdraw public image", "सार्वजनिक चित्र हटाएँ")
                : t("Withdraw public photo", "सार्वजनिक फ़ोटो हटाएँ")}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              set(undefined);
              allow(false);
              adjust(false);
            }}
          >
            {t("Close private review", "निजी समीक्षा बंद करें")}
          </button>
        </>
      )}
      {note && <p role="status">{note}</p>}
      {pending && (
        <span role="status">{t("Processing…", "प्रक्रिया जारी है…")}</span>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
