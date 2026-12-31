import { Removal } from "../removal";
import { useCopy } from "@/i18n/copy";
import { ArrowDown, ArrowUp, Check, LockKeyhole } from "lucide-react";
import type {
  Block,
  Design,
  Slot,
} from "../../../../../../packages/types/studio";
import { control } from "../controls";
const labels: Record<Block, string> = {
  medicines: "Featured medicines",
  amenities: "Amenities",
  credentials: "Credentials",
  visit: "Contact & hours",
};
const fonts = ["Plus Jakarta Sans", "Inter", "Georgia", "Arial"];
import { names } from "./presets";
import { Stories, gallery } from "./stories";
export function Customize({
  images,
  d,
  presets,
  update,
  upload,
  remove,
}: {
  remove: (key: string, restore: boolean) => Promise<() => void>;
  d: Design;
  images: import("../../../../../../packages/types/studio").Images;
  presets: Design[];
  update: (patch: Partial<Design>) => void;
  upload: (slot: Slot, file: File) => void;
}) {
  const ui = useCopy();

  function color(
    key:
      | "primary"
      | "secondary"
      | "accent"
      | "background"
      | "footerBackground"
      | "footerText",
    label: string,
  ) {
    return (
      <label className="flex items-center gap-2">
        {ui(label)}
        <span className="ml-auto font-mono text-xs">{d[key]}</span>
        <input
          type="color"
          className="size-10 cursor-pointer rounded-lg"
          value={d[key]}
          onChange={(e) => update({ [key]: e.target.value })}
        />
      </label>
    );
  }
  function select(key: keyof Design, label: string, options: string[]) {
    return (
      <label>
        {ui(label)}
        <select
          className={control + " capitalize"}
          value={String(d[key])}
          onChange={(e) => update({ [key]: e.target.value })}
        >
          {options.map((v) => (
            <option key={v} value={v}>
              {ui(v)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function range(
    key: "headingSize" | "bodySize" | "radius" | "spacing",
    label: string,
    min: number,
    max: number,
  ) {
    return (
      <label>
        {ui(label)}
        <span className="float-right tabular-nums text-secondary">
          {d[key]} {ui("px")}
        </span>
        <input
          className="w-full accent-primary mt-2"
          type="range"
          min={min}
          max={max}
          value={d[key]}
          onChange={(e) => update({ [key]: e.target.valueAsNumber })}
        />
      </label>
    );
  }
  function image(key: Slot, label: string) {
    return (
      <div>
        <label>
          {ui(label)}
          <input
            onDragOver={(e) => (e.currentTarget.dataset.drop = "")}
            onDragLeave={(e) => delete e.currentTarget.dataset.drop}
            onDrop={(e) => delete e.currentTarget.dataset.drop}
            className="block w-full text-xs my-2 file:rounded-lg file:bg-muted file:p-2 file:mr-2"
            data-image-slot={key}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(key, file);
            }}
          />
        </label>
        {d[key] && (
          <span
            className="inline-flex items-center gap-2"
            data-record={"theme/" + key}
          >
            <Removal
              name={ui(label)}
              path={"theme/" + key}
              studio={(undo) => remove(key, undo)}
            />
          </span>
        )}
      </div>
    );
  }
  function move(i: number, offset: number) {
    const order = d.order.slice();
    order.splice(i + offset, 0, ...order.splice(i, 1));
    update({ order });
  }
  const groups = [
    [
      "Theme preset",
      <div key="presets" className="grid gap-2">
        {presets.map((p) => (
          <button
            key={p.preset}
            aria-pressed={d.preset === p.preset}
            className="text-left flex gap-2 items-center p-3 border rounded-xl aria-pressed:border-primary aria-pressed:bg-muted"
            onClick={() =>
              update({
                ...p,
                logo: d.logo,
                heroImage: d.heroImage,
                heading: d.heading,
                headingHi: d.headingHi,
                descriptionHi: d.descriptionHi,
                footerNote: d.footerNote,
                footerNoteHi: d.footerNoteHi,
                description: d.description,
              })
            }
          >
            <span className="flex -space-x-1">
              {[p.primary, p.secondary, p.accent].map((c) => (
                <span
                  key={c}
                  className="size-4 rounded-full border border-white"
                  style={{ backgroundColor: c }}
                />
              ))}
            </span>
            {ui(names[p.preset])}
            {p.preset === d.preset && <Check size={15} className="ml-auto" />}
          </button>
        ))}
        <p className="text-xs text-secondary">
          {ui(
            "Choosing a preset replaces styles and layout, keeping your images and hero text.",
          )}
        </p>
      </div>,
    ],
    [
      "Brand & colours",
      <div key="brand" className="grid gap-2">
        {image("logo", "Pharmacy logo")}
        {color("primary", "Primary")}
        {color("secondary", "Secondary")}
        {color("accent", "Accent")}
        {color("background", "Background")}
        <p className="text-secondary text-xs">
          {ui(
            "Text adjusts for contrast. Dark mode uses a dark page background.",
          )}
        </p>
      </div>,
    ],
    [
      "Typography",
      <div key="fonts" className="grid gap-4">
        {select("headingFont", "Heading font", fonts)}
        {range("headingSize", "Hero heading", 28, 64)}
        {select("bodyFont", "Body font", fonts)}
        {range("bodySize", "Body size", 16, 22)}
      </div>,
    ],
    [
      "Header & navigation",
      <div key="header" className="grid gap-4">
        {select("header", "Desktop header", ["inline", "stacked"])}
        {select("alignment", "Navigation", ["left", "center", "right"])}
        <label>
          <input
            type="checkbox"
            checked={d.sticky}
            onChange={(e) => update({ sticky: e.target.checked })}
          />{" "}
          {ui("Sticky header")}
        </label>
      </div>,
    ],
    [
      "Homepage hero",
      <div key="hero" className="grid gap-4">
        <label>
          {ui("Heading")}
          <input
            placeholder={ui("Pharmacy name")}
            className={control}
            value={d.heading}
            maxLength={110}
            onChange={(e) => update({ heading: e.target.value })}
          />
        </label>
        <label>
          {ui("Description")}
          <textarea
            rows={4}
            placeholder={ui("Describe your pharmacy")}
            className={control}
            maxLength={400}
            value={d.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>
        <label>
          {ui("Hindi hero heading")}
          <input
            className={control}
            maxLength={110}
            value={d.headingHi ?? ""}
            onChange={(e) => update({ headingHi: e.target.value })}
          />
        </label>
        <label>
          {ui("Hindi hero description")}
          <textarea
            className={control}
            maxLength={400}
            value={d.descriptionHi ?? ""}
            onChange={(e) => update({ descriptionHi: e.target.value })}
          />
        </label>
        {image("heroImage", "Hero image")}
        <p className="text-xs text-secondary">
          {ui(
            "Use public-facing images only. PNG, JPEG or WebP up to 5 MB. Save within 24 hours.",
          )}
        </p>
      </div>,
    ],
    [
      "Page layout",
      <div key="layout" className="grid gap-4">
        {select("layout", "Page width", ["wide", "compact", "reading"])}

        {range("radius", "Card corners", 0, 32)}
        {range("spacing", "Section spacing", 16, 80)}
      </div>,
    ],
    [
      "About page management",
      <div key="stories">
        <Stories remove={remove} d={d} images={images} update={update} />
        {gallery.map((g, i) => (
          <div key={g}>{image(g, "Gallery " + (i + 1))}</div>
        ))}
      </div>,
    ],
    [
      "Homepage sections",
      <div key="order">
        {d.order.map((k, i) => {
          const key =
            k === "medicines"
              ? "showMedicines"
              : k === "amenities"
                ? "showAmenities"
                : null;
          return (
            <div
              key={k}
              draggable
              data-order=""
              onDragStart={(e) =>
                e.dataTransfer.setData("application/block", k)
              }
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes("application/block"))
                  e.preventDefault();
              }}
              onDrop={(e) => {
                const j = d.order.findIndex(
                  (v) => v === e.dataTransfer.getData("application/block"),
                );
                if (j >= 0 && i !== j) move(j, i - j);
              }}
              className="flex items-center gap-2 min-h-12 cursor-grab"
            >
              {key ? (
                <input
                  aria-label={ui("Show ") + labels[k]}
                  type="checkbox"
                  checked={d[key]}
                  onChange={(e) => update({ [key]: e.target.checked })}
                />
              ) : (
                <LockKeyhole size={14} />
              )}
              <span className="mr-auto">{ui(labels[k])}</span>
              {[-1, 1].map((offset) => (
                <button
                  className="p-1 disabled:opacity-30"
                  aria-label={
                    ui("Move ") +
                    labels[k] +
                    (offset < 0 ? ui(" up") : ui(" down"))
                  }
                  key={offset}
                  disabled={!d.order[i + offset]}
                  onClick={() => move(i, offset)}
                >
                  {offset < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                </button>
              ))}
            </div>
          );
        })}
        <p className="text-xs text-secondary">
          {ui(
            "Locked sections follow your disclosure settings and cannot be hidden here.",
          )}
        </p>
      </div>,
    ],
    [
      "Footer",
      <div key="footer" className="grid gap-3">
        {select("footer", "Layout", ["split", "center"])}
        {color("footerBackground", "Background")}
        {color("footerText", "Text")}
        <label>
          {ui("Footer note")}
          <textarea
            className={control}
            maxLength={240}
            value={d.footerNote ?? ""}
            onChange={(e) => update({ footerNote: e.target.value })}
          />
        </label>
        <label>
          {ui("Hindi footer note")}
          <textarea
            className={control}
            maxLength={240}
            value={d.footerNoteHi ?? ""}
            onChange={(e) => update({ footerNoteHi: e.target.value })}
          />
        </label>
      </div>,
    ],
  ] as const;
  return (
    <>
      {groups.map(([title, content], i) => (
        <details
          key={title}
          open={i === 0}
          className="border-b last:border-0 px-4"
        >
          <summary className="cursor-pointer py-4 font-semibold">
            {ui(title)}
          </summary>
          <div className="pb-5">{content}</div>
        </details>
      ))}
    </>
  );
}
