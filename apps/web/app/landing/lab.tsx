"use client";
import { useEffect, useState } from "react";
import { useIndia } from "@/i18n/copy";
import {
  FileSpreadsheet,
  ScanLine,
  Play,
  Pause,
  Boxes,
  ListChecks,
  ArrowRight,
} from "lucide-react";
// Static QR payload is the literal text "Pharmora QR demo".
const matrix = [
  "1111111000001010001111111",
  "1000001010001100001000001",
  "1011101001010001001011101",
  "1011101001111100001011101",
  "1011101010000100101011101",
  "1000001001110011101000001",
  "1111111010101010101111111",
  "0000000001110000100000000",
  "1010101001111001100010010",
  "0101000101110100100001011",
  "0011011101111010001011111",
  "1011000000000111100100010",
  "1100101001000011111001000",
  "0010100001010010100101011",
  "1010011001000100001110011",
  "0111010000010001111100010",
  "1000011010101000111110001",
  "0000000011111101100010100",
  "1111111000011011101011111",
  "1000001001101110100010010",
  "1011101011010010111110001",
  "1011101001010011010110100",
  "1011101010100101100111001",
  "1000001001010001110110010",
  "1111111011101001101011011",
];
const size = matrix.length + 8;
export function ProductLab() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const { hindi: h } = useIndia();
  const [format, pick] = useState("Excel"),
    [phase, move] = useState(0),
    [ink, paint] = useState("#402B4E"),
    [paused, pause] = useState(false),
    [playing, play] = useState(false),
    [scan, replay] = useState(0);
  const ocr = format === "PDF" || format === "OCR";
  const Icon = [ocr ? ScanLine : FileSpreadsheet, ListChecks, Boxes][phase];
  const stages = h
    ? ["फ़ाइल", "समीक्षा", "स्टॉक"]
    : ["Source", "Review", "Inventory"];
  return (
    <>
      <section id="imports" className="tint">
        <div className="wrap blockspace spread">
          <div>
            <div className="eyebrow">Smart Import</div>
            <h2>{h ? "स्टॉक शीट से इन्वेंटरी तक" : "From stock sheet to shelf"}</h2>
            <p>
              {h
                ? "Excel या CSV में कॉलम मिलाएँ। स्कैन किए गए PDF या फ़ोटो के लिए OCR चुनें। बदलाव लागू करने से पहले हर पंक्ति जाँचें।"
                : "Match columns from Excel or CSV. Use OCR for a scanned PDF or photo, then check each row before applying changes."}
            </p>
            <div
              data-tabs-ready={mounted ? "" : undefined}
              className="lab-switch"
            >
              {["Excel", "CSV", "PDF", "OCR"].map((x) => (
                <button
                  key={x}
                  aria-pressed={format === x}
                  onClick={() => {
                    pick(x);
                    move(0);
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="import-sheet">
            <div className="flex justify-between gap-2 flex-wrap text-sm text-secondary">
              <span>{h ? "काल्पनिक उदाहरण" : "Fictional example"}</span>
              <code>
                stock.
                {
                  (
                    {
                      Excel: "xlsx",
                      CSV: "csv",
                      PDF: "pdf",
                      OCR: "jpg",
                    } as Record<string, string>
                  )[format]
                }
              </code>
            </div>
            <div key={format + phase} className="lab-stage" aria-live="polite">
              <Icon size={40} />
              <strong>
                {phase === 0
                  ? ocr
                    ? h
                      ? "स्कैन से पढ़ें"
                      : "Extract with OCR"
                    : h
                      ? "कॉलम मिलाएँ"
                      : "Map columns"
                  : phase === 1
                    ? h
                      ? "मात्रा जाँचें"
                      : "Check the quantity"
                    : h
                      ? "नमूना इन्वेंटरी"
                      : "Sample inventory"}
              </strong>
              <div className="flex gap-3 justify-between border-y py-4 w-full">
                <span>{phase === 0 ? "ORS, 24" : "ORS"}</span>
                <span>
                  {phase === 0
                    ? "→"
                    : phase === 1
                      ? h
                        ? "मात्रा · 24"
                        : "Quantity · 24"
                      : h
                        ? "स्टॉक · 24"
                        : "On hand · 24"}
                </span>
              </div>
            </div>
            <div
              data-tabs-ready={mounted ? "" : undefined}
              className="flex gap-2 flex-wrap justify-between"
            >
              {stages.map((x, i) => (
                <button
                  key={x}
                  onClick={() => move(i)}
                  aria-pressed={i === phase}
                >
                  0{i + 1} {x}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <div className="wrap">
        <svg
          viewBox="0 0 1000 72"
          aria-hidden="true"
          className="w-full text-primary"
        >
          <path
            className="lab-path"
            pathLength="1"
            strokeDasharray="1"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            d="M0 36H370 Q430 36 460 16 T540 36 T620 56 T700 36 H1000"
          />
        </svg>
      </div>
      <section id="publish" className="wrap blockspace spread">
        <div className="qr-poster" style={{ color: ink }}>
          <strong>Rose Hill Pharmacy</strong>
          <svg
            data-replay={scan > 0 || undefined}
            key={scan}
            aria-hidden="true"
            viewBox={"0 0 " + size + " " + size}
            shapeRendering="crispEdges"
          >
            {matrix.map((row, y) => (
              <path
                key={y}
                fill="currentColor"
                d={Array.from(row, (bit, x) =>
                  bit === "1" ? "M" + (x + 4) + " " + (y + 4) + "h1v1h-1Z" : "",
                ).join("")}
              />
            ))}
            <path
              className="scan-line"
              style={{ animationPlayState: paused ? "paused" : "running" }}
              onAnimationStart={() => play(true)}
              onAnimationEnd={() => play(false)}
              d={"M2 2H" + (size - 2)}
              stroke="currentColor"
              strokeWidth=".4"
            />
          </svg>
          <small>{h ? "नमूना कोड · केवल टेक्स्ट" : "Sample QR · text only"}</small>
        </div>
        <div>
          <div className="eyebrow">QR Studio</div>
          <h2>{h ? "वेबसाइट से काउंटर तक" : "Put your website on the counter"}</h2>
          <ol>
            {(h
              ? [
                  "ड्राफ़्ट का पूर्वावलोकन देखें।",
                  "सार्वजनिक जानकारी और तस्वीरें जाँचकर प्रकाशन की पुष्टि करें।",
                  "प्रकाशित पेज के लिए QR पोस्टर बनाएँ।",
                ]
              : [
                  "Preview the draft in Website Studio.",
                  "Review public details and approved images, then confirm publication.",
                  "Create a QR poster for the published page.",
                ]
            ).map((x, i) => (
              <li key={x} className="flex gap-4 border-b py-3">
                <span className="font-mono">0{i + 1}</span>
                {x}
              </li>
            ))}
          </ol>
          <div
            data-tabs-ready={mounted ? "" : undefined}
            className="lab-switch"
          >
            {["#402B4E", "#115e59", "#285333"].map((color, i) => (
              <button
                key={color}
                aria-pressed={ink === color}
                aria-label={
                  (h ? ["प्लम", "टील", "हरा"] : ["Plum", "Teal", "Green"])[i]
                }
                onClick={() => {
                  paint(color);
                  replay((n) => n + 1);
                }}
              >
                <span
                  className="block size-5 rounded-full"
                  style={{ background: color }}
                />
              </button>
            ))}
            {playing && (
              <button
                aria-label={paused ? "Resume scan" : "Pause scan"}
                onClick={() => pause(!paused)}
              >
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
            )}
            <button
              onClick={() => {
                pause(false);
                replay((n) => n + 1);
              }}
            >
              {h ? "फिर देखें" : "Replay scan"} <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>
      <section className="tint" id="privacy-info">
        <div className="wrap blockspace spread">
          <h2>
            {h
              ? "टीम का काम और सार्वजनिक जानकारी"
              : "What your team sees and what visitors see"}
          </h2>
          <div>
            {(h
              ? [
                  ["विश्लेषण", "तारीख के अनुसार विज़िट और लोकप्रिय पेज देखें।"],
                  ["सूचनाएँ", "स्टॉक और रिकॉर्ड से जुड़े रिमाइंडर अपने इनबॉक्स में देखें।"],
                  [
                    "गोपनीयता और सुरक्षा",
                    "टीम की पहुँच भूमिका पर निर्भर है। सार्वजनिक सूची में उपलब्धता दिखती है। खरीद मूल्य, बैच और सटीक मात्रा निजी रहते हैं।",
                  ],
                ]
              : [
                  [
                    "Analytics",
                    "Choose a date range to see visits and the sections people open most.",
                  ],
                  [
                    "Notifications",
                    "Review stock and record reminders in the workspace inbox.",
                  ],
                  [
                    "Privacy and security",
                    "Team access depends on role. Visitors can check availability while exact stock counts, batches and purchase prices stay private.",
                  ],
                ]
            ).map(([title, copy]) => (
              <div key={title} className="py-5 border-b">
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
