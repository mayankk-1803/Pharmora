"use client";
import { useCopy } from "@/i18n/copy";

import { useEffect, useState } from "react";
import { Monitor, Smartphone, Search, MapPin, Plus, Check } from "lucide-react";
const samples = [
  ["Paracetamol", "Available"],
  ["Cetirizine", "Unavailable"],
  ["Oral rehydration salts", "Available"],
];
const colors = [
  ["Clinical Premium", "#713B85"],
  ["Modern Teal", "#115e59"],
  ["Wellness Green", "#065f46"],
  ["Hospital Professional", "#334155"],
];
export function Demo() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const ui = useCopy();

  const [compact, resize] = useState(false),
    [color, paint] = useState(colors[0][1]),
    [query, search] = useState("");
  const rows = samples.filter(([name]) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="mt-9">
      <div className="flex flex-wrap justify-center gap-x-8 gap-y-3 items-center mb-6">
        <div
          data-tabs-ready={mounted ? "" : undefined}
          className="flex border rounded-xl p-1 bg-card"
        >
          {[Monitor, Smartphone].map((Icon, i) => (
            <button
              className={
                "p-3 rounded-lg cursor-pointer " +
                (compact === !!i ? "bg-muted" : "")
              }
              key={i}
              onClick={() => resize(!!i)}
              aria-label={i ? ui("Mobile preview") : ui("Desktop preview")}
              aria-pressed={compact === !!i}
            >
              <Icon size={20} />
            </button>
          ))}
        </div>
        <div
          data-tabs-ready={mounted ? "" : undefined}
          className="flex flex-wrap justify-center items-center"
        >
          <strong className="text-sm mr-3">
            {colors.find(([, v]) => v === color)?.[0]}
          </strong>
          {colors.map(([name, value]) => (
            <button
              key={name}
              aria-label={name}
              title={name}
              className="p-1.5 cursor-pointer"
              aria-pressed={color === value}
              onClick={() => paint(value)}
            >
              <span
                className="size-8 rounded-full grid place-items-center text-white"
                style={{ backgroundColor: value }}
              >
                {color === value && <Check size={18} />}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div
        data-studio-demo=""
        data-look={colors.findIndex(([, v]) => v === color)}
        className={
          "mx-auto overflow-hidden rounded-xl border bg-card shadow-xl shadow-plum-950/5 transition-[max-width] duration-500 " +
          (compact ? "max-w-[370px] ring-[6px] ring-plum-700" : "max-w-4xl")
        }
      >
        {!compact && (
          <div className="flex items-center gap-1.5 bg-background px-4 py-3 text-xs text-secondary">
            <span aria-hidden="true" className="tracking-widest">
              ●●●
            </span>
            <span className="mx-auto font-mono">
              {ui("pharmora.in/rose-hill")}
            </span>
          </div>
        )}
        <div
          data-banner=""
          style={{ backgroundColor: color }}
          className="text-white p-6 transition-colors"
        >
          <div className="flex items-center gap-3 font-bold text-xl">
            <Plus className="shrink-0" strokeWidth={4} />
            {ui("Rose Hill Pharmacy")}
          </div>
          <div className="flex gap-2 items-center mt-3 text-sm">
            <MapPin size={16} />
            {ui("4 Lake Road, Lucknow")}
          </div>
        </div>
        <div
          className={
            "grid p-5 sm:p-7 gap-7 text-sm " +
            (!compact ? "md:grid-cols-[1.5fr_1fr]" : "")
          }
        >
          <div>
            <label className="border rounded-xl flex items-center p-3 gap-2">
              <Search size={19} />
              <input
                type="search"
                className="w-full min-w-0"
                aria-label={ui("Search sample medicines")}
                placeholder={ui("Search medicines")}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <div aria-live="polite">
              {rows.map(([name, status]) => (
                <div
                  key={name}
                  className="flex flex-wrap justify-between gap-2 border-b py-4"
                >
                  {name}
                  <b
                    style={{
                      color: status === "Available" ? color : "#71647D",
                    }}
                    className="text-xs bg-plum-100 rounded-md p-1"
                  >
                    {ui(status)}
                  </b>
                </div>
              ))}
              {!rows.length && (
                <p className="py-4">{ui("No matching sample medicines.")}</p>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-background p-5 leading-7">
            <strong>{ui("Pharmacist")}</strong>
            <p>{ui("Asha Rao (fictional)")}</p>
            <strong>{ui("Drug licence")}</strong>
            <p>{ui("Sample field only")}</p>
            <p className="text-xs mt-4">
              {ui("Last updated 12 Jan 2026, 10:30 IST")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
