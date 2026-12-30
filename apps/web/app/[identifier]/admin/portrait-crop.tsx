"use client";
import { useEffect, useRef, useState } from "react";
import { useIndia } from "@/i18n/copy";

export function PortraitCrop({
  src,
  apply,
}: {
  src: string;
  apply: (file: File) => void;
}) {
  const { hindi } = useIndia();
  const [open, toggle] = useState(false),
    [zoom, scale] = useState(1),
    [x, pan] = useState(0.5),
    [y, tilt] = useState(0.5),
    [ready, setReady] = useState(false),
    [error, fail] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    if (!open || !node) return;
    const photo = new Image();
    setReady(false);
    fail(false);
    photo.onload = () => {
      const ctx = node.getContext("2d");
      if (!ctx) return;
      const w = photo.naturalWidth,
        h = photo.naturalHeight,
        side = Math.min(w, h) / zoom;
      node.width = node.height = Math.max(1, Math.min(640, Math.floor(side)));
      ctx.drawImage(
        photo,
        (w - side) * x,
        (h - side) * y,
        side,
        side,
        0,
        0,
        node.width,
        node.height,
      );
      setReady(true);
    };
    photo.onerror = () => fail(true);
    photo.src = src;
    return () => {
      photo.onload = null;
      photo.onerror = null;
    };
  }, [open, src, x, y, zoom]);
  return (
    <div className="grid gap-3 my-3">
      <button
        className="underline justify-self-start"
        type="button"
        onClick={() => toggle(!open)}
      >
        {open
          ? hindi
            ? "बंद करें"
            : "Close crop"
          : hindi
            ? "फ़ोटो काटें"
            : "Crop photograph"}
      </button>
      {open && (
        <>
          <canvas
            ref={canvas}
            aria-label="Portrait crop preview"
            className="rounded-xl w-full max-w-64 aspect-square bg-muted"
          />
          {(
            [
              [hindi ? "ज़ूम" : "Zoom", zoom, scale, 1, 4],
              [hindi ? "क्षैतिज" : "Horizontal", x, pan, 0, 1],
              [hindi ? "ऊर्ध्वाधर" : "Vertical", y, tilt, 0, 1],
            ] as const
          ).map(([label, value, set, min, max]) => (
            <label className="flex gap-3 items-center" key={label}>
              {label}
              <input
                type="range"
                min={min}
                max={max}
                step=".01"
                value={value}
                onChange={(e) => set(e.target.valueAsNumber)}
              />
            </label>
          ))}
          <button
            type="button"
            disabled={!ready}
            className="border p-2 rounded-lg"
            onClick={() =>
              canvas.current?.toBlob(
                (blob) => {
                  if (!blob) {
                    fail(true);
                    return;
                  }
                  apply(
                    new File(
                      [blob],
                      blob.type === "image/png"
                        ? "portrait.png"
                        : "portrait.webp",
                      { type: blob.type },
                    ),
                  );
                  toggle(false);
                },
                "image/webp",
                0.94,
              )
            }
          >
            {hindi ? "कटे हुए फ़ोटो का उपयोग करें" : "Use crop for upload"}
          </button>
          {error && <p role="alert">Unable to crop this image.</p>}
        </>
      )}
    </div>
  );
}
