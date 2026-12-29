"use client";
import { useState } from "react";
import { useIndia } from "@/i18n/copy";
import {
  FileSpreadsheet,
  ClipboardCheck,
  QrCode,
  Smartphone,
  ArrowUpRight,
} from "lucide-react";
const stock = [
  ["Cetirizine", 16, 20],
  ["Paracetamol", 85, 30],
  ["ORS", 24, 12],
] as const;
export function WorkBench() {
  const { hindi: h } = useIndia(),
    [low, filter] = useState(false),
    [restocked, update] = useState(false);
  const tools = [
    [
      FileSpreadsheet,
      "Excel · CSV · OCR",
      h
        ? "फ़ाइल अपलोड करें और आयात से पहले पंक्तियाँ जाँचें।"
        : "Upload a sheet or scan. Review extracted rows before applying changes.",
    ],
    [
      ClipboardCheck,
      h ? "अनुपालन की तैयारी" : "Compliance readiness",
      h
        ? "आंतरिक जाँच में अधूरे रिकॉर्ड पहचानें।"
        : "Find missing records and review your internal checklist.",
    ],
    [
      QrCode,
      "QR Studio",
      h
        ? "प्रकाशित वेबसाइट के लिए क्यूआर पोस्टर बनाएँ।"
        : "Design a printable counter poster linked to your published website.",
    ],
    [
      Smartphone,
      h ? "हिन्दी और अंग्रेज़ी" : "English and Hindi",
      h
        ? "समर्थित ब्राउज़र से ऐप इंस्टॉल करें और भाषा बदलें।"
        : "Switch languages and install the web app from supported browsers.",
    ],
  ] as const;
  return (
    <section id="features">
      <div className="wrap blockspace spread">
        <div>
          <div className="eyebrow">{h ? "इन्वेंटरी" : "Inventory"}</div>
          <h2>{h ? "कौन सी दवा कम है?" : "What needs restocking?"}</h2>
          <p>
            {h
              ? "स्टॉक की मात्रा और न्यूनतम सीमा साथ देखें। इस उदाहरण में कम स्टॉक वाली दवाएँ चुनें।"
              : "Track quantities and reorder levels alongside the information you share with visitors. Try the low-stock filter in this sample inventory."}
          </p>
          <a
            className="inline-flex items-center gap-2 mt-5 font-semibold underline underline-offset-4"
            href="#preview"
          >
            Website Studio <ArrowUpRight size={17} />
          </a>
        </div>
        <div className="ledger">
          <div className="flex justify-between items-center gap-2 flex-wrap">
            <strong>{h ? "नमूना स्टॉक" : "Sample inventory"}</strong>
            <button aria-pressed={low} onClick={() => filter(!low)}>
              {h ? "कम स्टॉक" : "Low stock"}
            </button>
          </div>
          <table className="w-full mt-4">
            <thead>
              <tr>
                <th>{h ? "दवा" : "Medicine"}</th>
                <th>{h ? "मात्रा" : "On hand"}</th>
                <th>{h ? "सीमा" : "Reorder at"}</th>
              </tr>
            </thead>
            <tbody>
              {stock
                .map(
                  ([name, n, t]) =>
                    [
                      name,
                      n + (restocked && name === "Cetirizine" ? 10 : 0),
                      t,
                    ] as const,
                )
                .filter(([, n, t]) => !low || n < t)
                .map(([name, n, t]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>
                      <b className="stock-number" key={n}>
                        {n}
                      </b>
                    </td>
                    <td>{t}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <div
            aria-live="polite"
            className="flex flex-wrap gap-2 items-center justify-between mt-4"
          >
            <button
              onClick={() => {
                update(!restocked);
                filter(false);
              }}
            >
              {restocked
                ? h
                  ? "रीसेट"
                  : "Reset sample"
                : h
                  ? "Cetirizine में 10 जोड़ें"
                  : "Receive 10 Cetirizine"}
            </button>
            {restocked && <small>{h ? "नमूना" : "Sample"} · 16 → 26</small>}
            {restocked && low && (
              <small>{h ? "कम स्टॉक नहीं" : "No low stock"}</small>
            )}
          </div>
        </div>
      </div>
      <div className="tint">
        <div className="wrap tools">
          {tools.map(([Icon, title, body]) => (
            <article key={title}>
              <Icon size={23} />
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
