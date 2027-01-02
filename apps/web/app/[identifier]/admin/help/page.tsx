"use client";
import { Assistance } from "../../assistance";
import { useCallback, useState } from "react";
import { useCopy } from "@/i18n/copy";
import { CurtainLink as Link } from "@/app/transitions";
import { useOwner } from "../controls";
const tips = [
  [
    "inventory",
    "Choose Availability only for a listing without stock counts. Confirm it again after seven days.",
  ],
  [
    "imports",
    "Upload a file, review each row and confirm before saving. Leave patient information out.",
  ],
  [
    "publishing",
    "Preview your draft, resolve the listed requirements and publish only when ready.",
  ],
];
export default function Help() {
  const { base, request } = useOwner(),
    ui = useCopy();
  const [q, search] = useState(""),
    [step, go] = useState(-1);
  const call = useCallback(
    <T,>(path: string, body?: unknown) =>
      request<T>("dashboard/" + path, body ? "POST" : "GET", body),
    [request],
  );
  const support = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;
  return (
    <div className="desk guide">
      <section className="surface">
        <h1>{ui("Help & Support")}</h1>
        <div>
          {" "}
          <button className="min-h-11 underline" onClick={() => go(0)}>
            {ui("Quick tour")}
          </button>
        </div>
      </section>
      {step >= 0 && (
        <section className="surface guide" aria-live="polite">
          <p>
            {step + 1}/3 · {ui(tips[step][1])}
          </p>
          <div className="flex gap-4 flex-wrap">
            <button className="min-h-11" onClick={() => go(-1)}>
              {ui("Skip")}
            </button>
            {step > 0 && (
              <button onClick={() => go(step - 1)}>{ui("Previous")}</button>
            )}
            <button
              className="accent"
              onClick={() => go(step === 2 ? -1 : step + 1)}
            >
              {ui(step === 2 ? "Finish" : "Next")}
            </button>
          </div>
        </section>
      )}
      <section id="help" className="surface grid gap-3 scroll-mt-24">
        <h2>{ui("Frequently asked questions")}</h2>
        <input
          type="search"
          className="border rounded-xl p-3 bg-card min-w-0"
          aria-label={ui("Search")}
          placeholder={ui("Search")}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {tips
          .filter(([, tip]) => ui(tip).toLowerCase().includes(q.toLowerCase()))
          .map(([path, tip]) => (
            <Link className="py-2" key={path} href={base + "/" + path}>
              {ui(tip)} ↗
            </Link>
          ))}
        {support && /^[1-9]\d{7,14}$/.test(support) && (
          <a href={"https://wa.me/" + support} rel="noreferrer">
            {ui("Help & Support")} · WhatsApp ↗
          </a>
        )}
      </section>
      <Assistance base={base} call={call} />
    </div>
  );
}
