"use client";
import { enabled } from "@/app/effects";
import Image from "next/image";
import { useIndia } from "@/i18n/copy";
import { useRef, useState } from "react";
import { X, ZoomIn } from "lucide-react";
export function Zoom({
  small,
  src,
  label,
}: {
  small?: string;
  src: string;
  label: string;
}) {
  const { hindi } = useIndia();
  const [scale, set] = useState(1);
  const ref = useRef<HTMLDialogElement>(null);
  const motion = useRef<Animation | null>(null);
  function close() {
    const el = ref.current;
    if (!el?.open || el.hasAttribute("data-closing")) return;
    el.setAttribute("data-closing", "");
    const anim = motion.current;
    if (!anim || !enabled(el)) {
      el.close();
      return;
    }
    anim.onfinish = () => el.close();
    anim.reverse();
  }
  return (
    <>
      <button
        type="button"
        aria-label={label}
        className="relative group block w-full"
        onClick={(e) => {
          e.stopPropagation();
          const el = ref.current;
          if (!el || el.open) return;
          el.removeAttribute("data-closing");
          el.showModal();
          if (enabled(el))
            motion.current = el.animate(
              [
                { opacity: 0, transform: "scale(.93)" },
                { opacity: 1, transform: "none" },
              ],
              { duration: 245, easing: "ease-in-out" },
            );
        }}
      >
        <picture>
          {small && <source media="(max-width: 780px)" srcSet={small} />}
          <Image
            src={src}
            alt={label}
            width={720}
            height={540}
            unoptimized
            className="w-full rounded-2xl object-contain max-h-80"
          />
        </picture>
        <ZoomIn
          className="absolute bottom-3 right-3 bg-card rounded-full p-2 shadow"
          size={40}
        />
      </button>
      <dialog
        ref={ref}
        data-zoom=""
        onCancel={(e) => {
          e.stopPropagation();
          e.preventDefault();
          close();
        }}
        onClose={() => {
          motion.current?.cancel();
          motion.current = null;
          set(1);
        }}
        aria-label={label}
        className="m-auto rounded-2xl bg-card text-foreground p-3 max-w-[96vw] backdrop:bg-black/70"
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="sticky top-0 z-10 flex gap-3 items-center justify-end bg-card">
          <button
            type="button"
            className="p-3"
            aria-label={hindi ? "छोटा करें" : "Zoom out"}
            disabled={scale <= 1}
            onClick={() => set(scale - 0.5)}
          >
            −
          </button>
          <button
            type="button"
            className="p-3"
            aria-label={hindi ? "ज़ूम रीसेट करें" : "Reset zoom"}
            onClick={() => set(1)}
          >
            {scale * 100}%
          </button>
          <button
            type="button"
            className="p-3"
            aria-label={hindi ? "बड़ा करें" : "Zoom in"}
            disabled={scale >= 3}
            onClick={() => set(scale + 0.5)}
          >
            +
          </button>
          <button
            type="button"
            className="flex p-3 bg-card rounded-full"
            aria-label={hindi ? "बंद करें" : "Close"}
            onClick={() => close()}
          >
            <X />
          </button>
        </div>
        <div className="overflow-auto max-h-[78dvh] w-[min(85vw,65rem)]">
          <Image
            unoptimized
            src={src}
            alt={label}
            width={1440}
            height={1440}
            style={{
              width: scale * 100 + "%",
              maxWidth: "none",
              height: "auto",
              objectFit: "contain",
              maxHeight: scale === 1 ? "76dvh" : "none",
            }}
          />
        </div>
      </dialog>
    </>
  );
}
