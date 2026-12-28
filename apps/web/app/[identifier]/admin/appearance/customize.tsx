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
export const names: Record<Design["preset"], string> = {
  CLINICAL_PREMIUM: "Clinical Premium",
  MODERN_TEAL: "Modern Teal",
  WELLNESS_GREEN: "Wellness Green",
  HOSPITAL_PROFESSIONAL: "Hospital Professional",
};
export function Customize({
  d,
  presets,
  update,
  upload,
}: {
  d: Design;
  presets: Design[];
  update: (patch: Partial<Design>) => void;
  upload: (slot: Slot, file: File) => void;
}) {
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
        {label}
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
        {label}
        <select
          className={control + " capitalize"}
          value={String(d[key])}
          onChange={(e) => update({ [key]: e.target.value })}
        >
          {options.map((v) => (
            <option key={v} value={v}>
              {v}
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
        {label}
        <span className="float-right tabular-nums text-secondary">
          {d[key]} px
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
          {label}
          <input
            className="block w-full text-xs my-2 file:rounded-lg file:bg-muted file:p-2 file:mr-2"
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
          <button
            className="text-xs underline py-2"
            onClick={() => update({ [key]: "" })}
          >
            {key === "logo" ? "Use profile logo" : "Remove image"}
          </button>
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
            {names[p.preset]}
            {p.preset === d.preset && <Check size={15} className="ml-auto" />}
          </button>
        ))}
        <p className="text-xs text-secondary">
          Choosing a preset replaces styles and layout, keeping your images and
          hero text.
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
          Text adjusts for contrast. Dark mode uses a dark page background.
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
          Sticky header
        </label>
      </div>,
    ],
    [
      "Homepage hero",
      <div key="hero" className="grid gap-4">
        <label>
          Heading
          <input
            placeholder="Pharmacy name"
            className={control}
            value={d.heading}
            maxLength={110}
            onChange={(e) => update({ heading: e.target.value })}
          />
        </label>
        <label>
          Description
          <textarea
            rows={4}
            placeholder="Approved pharmacy description"
            className={control}
            maxLength={400}
            value={d.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>
        {image("heroImage", "Hero image")}
        <p className="text-xs text-secondary">
          Use public-facing images only. PNG, JPEG or WebP up to 5 MB. Save
          within 24 hours.
        </p>
      </div>,
    ],
    [
      "Page layout",
      <div key="layout" className="grid gap-4">
        {select("layout", "Page width", ["wide", "compact", "reading"])}
        {select("directory", "Medicine directory", ["grid", "list"])}
        {range("radius", "Card corners", 0, 32)}
        {range("spacing", "Section spacing", 16, 80)}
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
            <div key={k} className="flex items-center gap-2 min-h-12">
              {key ? (
                <input
                  aria-label={"Show " + labels[k]}
                  type="checkbox"
                  checked={d[key]}
                  onChange={(e) => update({ [key]: e.target.checked })}
                />
              ) : (
                <LockKeyhole size={14} />
              )}
              <span className="mr-auto">{labels[k]}</span>
              {[-1, 1].map((offset) => (
                <button
                  className="p-1 disabled:opacity-30"
                  aria-label={
                    "Move " + labels[k] + (offset < 0 ? " up" : " down")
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
          Locked sections follow your disclosure settings and cannot be hidden
          here.
        </p>
      </div>,
    ],
    [
      "Footer",
      <div key="footer" className="grid gap-3">
        {select("footer", "Layout", ["split", "center"])}
        {color("footerBackground", "Background")}
        {color("footerText", "Text")}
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
            {title}
          </summary>
          <div className="pb-5">{content}</div>
        </details>
      ))}
    </>
  );
}
