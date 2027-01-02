import { ProductLab } from "./landing/lab";
import { getCopy } from "@/i18n/server";

import { useCopy } from "@/i18n/copy";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Compass,
  BookOpen,
  UserRound,
} from "lucide-react";
import {
  Marketing,
  Navigation,
  Action,
  Brand,
  Questions,
  FAQIntro,
} from "./landing/interactions";
import { Demo } from "./landing/demo";
import { useIndia } from "@/i18n/copy";
import { WorkBench } from "./landing/workbench";
import { Tour } from "./landing/tour";
import { questions, types } from "./landing/content";
import "./landing/style.css";
const pageTitle = "Pharmora — Digital Pharmacy Information & Management",
  pageDescription =
    "Pharmora helps pharmacies establish a digital presence and manage essential pharmacy information.";
import { CurtainLink } from "./transitions";
export async function generateMetadata() {
  const ui = await getCopy();
  const title = ui(pageTitle),
    description = ui(pageDescription);
  return {
    title,
    description,
    alternates: { canonical: "/" },
    openGraph: {
      title,
      description,
      url: "/",
      type: "website",
      images: ["/share.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/share.png"],
    },
  };
}
export default function Home() {
  const ui = useCopy(),
    { hindi } = useIndia();

  return (
    <Marketing>
      <div className="marketing">
        <a className="sr-only focus:not-sr-only" href="#main">
          {ui("Skip to content")}
        </a>
        <Navigation />
        <div aria-hidden="true" className="reading-progress" />
        <main id="main">
          <section className="intro">
            <div className="wrap">
              <div className="copy">
                <div className="eyebrow">
                  {ui("The Digital Era of Pharmacy")}
                </div>
                <h1 className="spread-title typed-title">
                  <span className="sr-only">
                    {[
                      ui("Your pharmacy."),
                      ui("Now digitally"),
                      ui("connected."),
                    ].join(" ")}
                  </span>
                  {[
                    ui("Your pharmacy."),
                    ui("Now digitally"),
                    ui("connected."),
                  ].map((line, i) => (
                    <span
                      key={line}
                      className={"type-line " + (i === 2 ? "highlight" : "")}
                      aria-hidden="true"
                    >
                      <span data-original>{line}</span>
                      <span data-typing />
                    </span>
                  ))}
                </h1>
                <p className="mt-6 max-w-[490px] text-lg">
                  {hindi
                    ? "स्टॉक संभालें, अपनी वेबसाइट बनाएँ और लोगों को दवा की उपलब्धता और खुलने के समय की जानकारी दें।"
                    : "Manage stock, design your website and help visitors check medicine availability and opening hours before they travel."}
                </p>
                <div className="flex flex-wrap gap-3 mt-8">
                  <Action />
                  <a
                    href="#features"
                    data-liquid="full"
                    className="wave-outline action inline-flex items-center justify-center gap-2 border bg-card font-semibold rounded-xl px-5 text-sm"
                  >
                    {ui("Explore platform")}
                    <ArrowDown size={17} />
                  </a>
                </div>
              </div>
            </div>
            <svg width="0" height="0" aria-hidden="true" className="absolute">
              <defs>
                <clipPath id="shore" clipPathUnits="objectBoundingBox">
                  <path d="M.14 0 C.31 .38 -.12 .58 .06 1 H1 V0Z" />
                </clipPath>
                <clipPath id="wave" clipPathUnits="objectBoundingBox">
                  <path d="M0 .09 C.37 -.12 .62 .24 1 .04 V1 H0Z" />
                </clipPath>
              </defs>
            </svg>
            <div className="photo-shell">
              <div className="photograph">
                <Image
                  priority
                  fill
                  sizes="(max-width: 850px) 100vw, 59vw"
                  src="/pharmahero.png"
                  alt={
                    hindi
                      ? "फार्मेसी में ग्राहक से बात करते फार्मासिस्ट"
                      : "Pharmacist speaking with a customer at the counter"
                  }
                />
              </div>
            </div>{" "}
          </section>
          <WorkBench />
          <section id="preview" className="wrap blockspace">
            <div className="text-center">
              <div className="eyebrow">{"Website Studio"}</div>
              <h2>{ui("See it through a visitor’s eyes.")}</h2>
              <p>
                {ui(
                  "Try a device, color or medicine search. All details and stock levels are fictional sample data.",
                )}
              </p>
            </div>
            <Demo />
          </section>
          <ProductLab />
          <section className="tint" id="how">
            <div className="wrap blockspace">
              <div className="eyebrow">{ui("How it works")}</div>
              <h2>{ui("Start with the essentials.")}</h2>
              <Tour />
              <div className="mt-7">
                <Action />
              </div>
            </div>
          </section>
          <section data-benefits="" className="wrap blockspace">
            <div className="eyebrow">{ui("Who it’s for")}</div>
            <h2>{ui("Two settings. One platform.")}</h2>
            <div className="grid md:grid-cols-2 mt-9 gap-6">
              {types.map(([Icon, name, ...items]) => (
                <article key={name} className="border-t pt-6">
                  <Icon className="symbol" />
                  <h3 className="mt-5">{ui(name)}</h3>
                  {items.map((item) => (
                    <div
                      key={item}
                      className="flex gap-3 items-center border-t py-3 text-sm"
                    >
                      <Check size={16} className="shrink-0" />
                      {ui(item)}
                    </div>
                  ))}
                </article>
              ))}
            </div>
          </section>
          <section id="faq" className="wrap blockspace border-t faq-layout">
            <FAQIntro />
            <div className="faq-items">
              <Questions items={questions(hindi)} />
            </div>
          </section>
          <section className="closing bg-[var(--deep-plum)] text-white text-center">
            <span aria-hidden="true" className="orbit" />
            <div className="wrap blockspace">
              <h2>{ui("Take your pharmacy into the digital era.")}</h2>
              <div className="mb-7 text-plum-100">
                {ui(
                  "Create your account and start setting up your pharmacy’s digital presence.",
                )}
              </div>
              <Action label={ui("Create your pharmacy account")} inverse />
            </div>
          </section>
        </main>
        <footer className="site-footer">
          <div className="wrap" data-curtain>
            <div className="footer-grid">
              <div className="footer-brand">
                <Brand />
                <p>
                  {ui(
                    "Business information and digital profiles for retail and hospital pharmacies.",
                  )}
                </p>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 300 94"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                >
                  <circle
                    cx="160"
                    cy="52"
                    r="41"
                    fill="var(--accent)"
                    stroke="none"
                    opacity=".32"
                  />
                  <path
                    opacity=".35"
                    d="M22 87V55h30V36h28v51m136 0V48h33v16h25v23M61 47h8m-8 10h8m157 2h10m-10 10h10"
                  />
                  <path
                    d="M9 87h282M87 87V45h101v42M95 31V17h85v14"
                    fill="var(--card)"
                  />
                  <path d="M93 29h89l11 16H82z" fill="var(--accent)" />
                  <path
                    d="M82 45a8 8 0 0 0 16 0 8 8 0 0 0 16 0 8 8 0 0 0 16 0 8 8 0 0 0 16 0 8 8 0 0 0 16 0 8 8 0 0 0 16 0 8 8 0 0 0 16 0Z"
                    fill="var(--card)"
                  />
                  <path d="M99 87V60h24v27m12-27h42v18h-42zM148 66l-6 6m15-6-6 6M117 73v3" />
                  <rect
                    x="124"
                    y="3"
                    width="27"
                    height="27"
                    rx="7"
                    fill="var(--primary)"
                    stroke="none"
                  />
                  <path
                    d="M131 16.5h13M137.5 10v13"
                    stroke="white"
                    strokeWidth="4"
                  />
                  <path d="M67 87V72m140 15V65M43 21v10m-5-5h10m155-13v14m-7-7h14" />
                  <g fill="var(--card)">
                    <rect x="56" y="56" width="22" height="23" rx="11" />
                    <rect x="196" y="40" width="23" height="34" rx="12" />
                  </g>
                </svg>
              </div>
              <nav aria-label={ui("Footer")}>
                {[
                  {
                    title: hindi ? "प्रोडक्ट" : "Product",
                    Icon: Compass,
                    links: [
                      ["#features", ui("Features")],
                      ["#preview", ui("Preview")],
                      ["#imports", hindi ? "स्मार्ट आयात" : "Smart Import"],
                      ["#publish", ui("QR Studio")],
                    ],
                  },
                  {
                    title: hindi ? "जानकारी" : "Resources",
                    Icon: BookOpen,
                    links: [
                      ["#how", ui("How it works")],
                      [
                        "#privacy-info",
                        hindi ? "डेटा और गोपनीयता" : "Data & privacy",
                      ],
                      ["#faq", ui("FAQs")],
                    ],
                  },
                  {
                    title: hindi ? "खाता" : "Account",
                    Icon: UserRound,
                    links: [
                      ["/login", ui("Sign in")],
                      ["/register", ui("Register")],
                    ],
                  },
                ].map(({ title, Icon, links }) => (
                  <div key={title}>
                    <h3>
                      <Icon aria-hidden size={18} />
                      {title}
                    </h3>
                    {links.map(([href, text]) => (
                      <CurtainLink href={href} key={href}>
                        {text}
                      </CurtainLink>
                    ))}
                  </div>
                ))}
              </nav>
            </div>
            <div className="footer-base">
              <span>© {new Date().getFullYear()} Pharmora</span>
              <CurtainLink href="/privacy">{ui("Privacy")}</CurtainLink>
              <CurtainLink href="/terms">{ui("Terms")}</CurtainLink>
              <a href="#main" className="footer-top">
                {hindi ? "ऊपर जाएँ" : "Back to top"}
                <ArrowUp aria-hidden size={18} />
              </a>
            </div>
          </div>
        </footer>
      </div>
    </Marketing>
  );
}
