import { useIndia, useCopy } from "@/i18n/copy";
import { Button, Input } from "@pharmora/ui";
import {
  Store,
  Hospital,
  CheckCircle2,
  Plus,
  MapPin,
  Clock3,
} from "lucide-react";
import { address, steps, type Field, type Data } from "./model";
export function Fields({
  d,
  change,
  step,
  email,
  issues,
  availability,
  edit,
}: {
  d: Data;
  change: (patch: Partial<Data>) => void;
  step: number;
  email: string;
  issues: Record<string, string>;
  availability: string;
  edit: (step: number) => void;
}) {
  const ui = useCopy(),
    india = useIndia();
  const hours = (h: Data["openingHours"][number]) =>
    h.mode === "OPEN"
      ? india.clock(h.opens) +
        " – " +
        india.clock(h.closes) +
        (h.closes < h.opens ? ui(" (+1 day)") : "")
      : ui(h.mode === "CLOSED" ? "Closed" : "24 hours");

  function issue(k: string) {
    return (
      issues[k] && (
        <span
          role="alert"
          className="block text-sm text-red-700 dark:text-red-300 mt-1"
        >
          {ui(issues[k])}
        </span>
      )
    );
  }
  function field(
    k: Field,
    label: string,
    limit = 80,
    placeholder = "",
    type = "text",
  ) {
    return (
      <label className="block min-w-0">
        <span className="block text-sm font-semibold mb-2">{ui(label)}</span>
        <Input
          id={k}
          type={type}
          maxLength={limit}
          autoComplete={
            (
              {
                addressLine1: "address-line1",
                addressLine2: "address-line2",
                city: "address-level2",
                state: "address-level1",
                pinCode: "postal-code",
                name: "organization",
              } as Record<string, string>
            )[k] ?? "off"
          }
          inputMode={k === "pinCode" ? "numeric" : undefined}
          placeholder={ui(placeholder)}
          value={d[k]}
          readOnly={k === "country"}
          onChange={(e) => change({ [k]: e.target.value })}
          aria-invalid={!!issues[k]}
        />
        {issue(k)}
      </label>
    );
  }
  const grid = "grid sm:grid-cols-2 gap-5";
  if (step === 1)
    return (
      <>
        {field("name", "Pharmacy name", 100, "e.g. Rose Hill Pharmacy")}
        <fieldset>
          <legend className="text-sm font-semibold mb-2">
            {ui("Pharmacy type")}
          </legend>
          <div className={grid}>
            {["RETAIL", "HOSPITAL"].map((type, i) => {
              const Icon = i ? Hospital : Store,
                checked = d.pharmacyType === type;
              return (
                <label
                  key={type}
                  className={
                    "flex cursor-pointer gap-3 items-center rounded-2xl p-4 border-2 focus-within:ring-2 ring-plum-400 " +
                    (checked
                      ? "border-plum-500 bg-muted"
                      : "border-transparent bg-background")
                  }
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name="type"
                    checked={checked}
                    onChange={() => change({ pharmacyType: type })}
                  />
                  <Icon className="text-plum-600 dark:text-plum-300" />
                  <span>
                    <strong className="text-sm">
                      {i ? ui("Hospital") : ui("Retail")}
                    </strong>
                    <span className="block text-xs text-secondary mt-1">
                      {i ? ui("Within a hospital") : ui("Community pharmacy")}
                    </span>
                  </span>
                  {checked && (
                    <CheckCircle2 className="ml-auto text-plum-500" size={19} />
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>
        <label className="block text-sm font-semibold">
          {ui("Short description")}{" "}
          <span className="font-normal text-secondary">{ui("(optional)")}</span>
          <textarea
            className="block mt-2 border rounded-xl p-3 text-base font-normal w-full"
            rows={3}
            maxLength={500}
            value={d.description}
            placeholder={ui("What makes your pharmacy special?")}
            onChange={(e) => change({ description: e.target.value })}
          />
        </label>
      </>
    );
  if (step === 2)
    return (
      <div className={grid}>
        {field("addressLine1", "Address line 1", 160)}
        {field("addressLine2", "Address line 2 (optional)", 160)}
        {field("locality", "Locality")}
        {field("city", "City")}
        {field("district", "District")}
        {field("state", "State")}
        {field("pinCode", "PIN code", 6)}
        {field("country", "Country", 50)}
      </div>
    );
  if (step === 3)
    return (
      <>
        <div>
          {field("businessEmail", "Business email", 254, "", "email")}
          <Button
            type="button"
            variant="ghost"
            className="text-plum-700 dark:text-plum-300"
            onClick={() => change({ businessEmail: email })}
          >
            {ui("Use my verified email")}
          </Button>
        </div>
        <div className={grid}>
          {field("businessPhone", "Business phone", 16, "10 digits", "tel")}
          {field(
            "alternatePhone",
            "Alternate phone (optional)",
            16,
            "10 digits",
            "tel",
          )}
        </div>
      </>
    );
  if (step === 4)
    return (
      <div className="divide-y">
        {d.openingHours.map((h, i) => {
          function update(patch: Partial<typeof h>) {
            change({
              openingHours: d.openingHours.map((row, n) =>
                i === n ? { ...row, ...patch } : row,
              ),
            });
          }
          return (
            <div key={h.day} className="py-3">
              {i > 0 && (
                <button
                  type="button"
                  className="min-h-11 underline text-sm"
                  onClick={() => update({ ...d.openingHours[0], day: h.day })}
                >
                  {ui("Copy Monday hours")} · {ui(h.day)}
                </button>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 items-center gap-2">
                <strong className="text-sm">{ui(h.day)}</strong>
                <select
                  aria-label={ui(h.day) + ui(" schedule")}
                  className="p-2 border rounded-xl bg-card"
                  value={h.mode}
                  onChange={(e) => update({ mode: e.target.value })}
                >
                  <option value="OPEN">{ui("Open")}</option>
                  <option value="CLOSED">{ui("Closed")}</option>
                  <option value="ALL_DAY">{ui("24 hours")}</option>
                </select>
                {h.mode === "OPEN" &&
                  (["opens", "closes"] as const).map((k) => (
                    <label key={k} className="min-w-0">
                      <span className="sr-only">{ui(h.day) + " " + ui(k)}</span>
                      <Input
                        className="min-w-0 p-2"
                        type="time"
                        value={h[k]}
                        onChange={(e) => update({ [k]: e.target.value })}
                      />
                    </label>
                  ))}
              </div>
              {issue(h.day)}
              {h.mode === "OPEN" && h.closes < h.opens && (
                <p className="text-secondary text-xs mt-2">
                  {ui("Closes the next day")}
                </p>
              )}
            </div>
          );
        })}
      </div>
    );
  const url = "https://pharmora.in/" + d.slug;
  if (step === 5)
    return (
      <>
        <div>
          {field("slug", "Public slug")}
          <p className="text-secondary text-sm mt-2">{url}</p>
          <p role="status" className="mt-2 text-sm font-semibold">
            {ui(availability)}
          </p>
        </div>
        <div className="rounded-2xl overflow-hidden border bg-white text-plum-900">
          <div className="p-4 flex gap-2 items-center text-sm">
            <Plus className="bg-plum-600 text-white rounded-md" />
            <strong>{d.name}</strong>
          </div>
          <div className="bg-linear-to-r from-[#713B85] to-[#713B85] text-white p-6">
            <strong className="text-xl">{d.name}</strong>
            <p className="mt-2 text-plum-100">
              {d.description || [d.name, d.locality, d.city].join(", ")}
            </p>
            <p className="flex gap-2 items-center text-sm mt-4">
              <MapPin size={16} />
              {d.city}
              <Clock3 size={16} />
              {hours(d.openingHours[0])} {ui("· Mon")}
            </p>
          </div>
          <div className="flex gap-2 items-center p-4 text-sm">
            {ui("Plum & Lavender · Preview")}{" "}
            <span className="ml-auto rounded-full size-4 bg-[#713B85]" />
            <span className="rounded-full size-4 bg-[#713B85]" />
            <span className="rounded-full size-4 bg-[#D8B4FE]" />
          </div>
        </div>
      </>
    );
  return (
    <>
      {[
        [d.name, ui(d.pharmacyType), d.description],
        address.map((k) => d[k]),
        [d.businessEmail, d.businessPhone, d.alternatePhone],
        d.openingHours.map((h) => ui(h.day) + " · " + hours(h)),
        [url, ui("Plum & Lavender · Draft")],
      ].map((values, i) => (
        <section key={i} className="border-b pb-4">
          <div className="flex items-center justify-between">
            <strong>{ui(steps[i])}</strong>
            <Button
              type="button"
              variant="ghost"
              aria-label={ui("Edit ") + ui(steps[i])}
              onClick={() => edit(i + 1)}
            >
              {ui("Edit")}
            </Button>
          </div>
          <p className="text-sm text-secondary whitespace-pre-line leading-6">
            {values.filter(Boolean).join(i === 3 ? "\n" : " · ")}
          </p>
        </section>
      ))}
      <p className="p-4 rounded-xl bg-muted text-sm">
        {ui(
          "Your website will remain unpublished. Drug licence and pharmacist details will be configured later.",
        )}
      </p>
    </>
  );
}
