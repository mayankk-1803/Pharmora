import { getCopy } from "@/i18n/server";

import { useCopy } from "@/i18n/copy";
import Image from "next/image";
import { Globe2, ArrowDown, Clock, Plus, Check } from "lucide-react";
import {
  Marketing,
  Navigation,
  Action,
  Reveal,
  Brand,
  Questions,
} from "./landing/interactions";
import { Demo } from "./landing/demo";
import { features, benefits, questions, steps, types } from "./landing/content";
import "./landing/style.css";
const pageTitle = "Pharmora — Digital Pharmacy Information & Management",
  pageDescription =
    "Pharmora helps pharmacies establish a digital presence and manage essential pharmacy information.";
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
  const ui = useCopy();

  return (
    <Marketing>
      <div className="marketing">
        <a className="sr-only focus:not-sr-only" href="#main">
          {ui("Skip to content")}
        </a>
        <Navigation />
        <main id="main">
          <section className="intro">
            <div className="wrap grid lg:grid-cols-2 items-center">
              <div className="copy">
                <div className="eyebrow">
                  {ui("The Digital Era of Pharmacy")}
                </div>
                <h1>
                  {ui("Your pharmacy.")}
                  <br />
                  {ui("Now digitally")}
                  <br />
                  <span>{ui("connected.")}</span>
                </h1>
                <p className="mt-6 max-w-[490px] text-lg">
                  {ui(
                    "Bring your pharmacy’s hours, location and contact details together. Reserve a website address today and preview how visitors could check medicine availability.",
                  )}
                </p>
                <div className="flex flex-wrap gap-3 mt-8">
                  <Action />
                  <a
                    href="#features"
                    className="action inline-flex items-center justify-center gap-2 border bg-card font-semibold rounded-xl px-5 text-sm"
                  >
                    {ui("Explore platform")}
                    <ArrowDown size={17} />
                  </a>
                </div>
              </div>
              <div className="scene">
                <Image
                  priority
                  width={640}
                  height={530}
                  src="/pharmacy.svg"
                  alt={ui(
                    "Blue and white neighborhood pharmacy with a striped awning and location marker",
                  )}
                />
                <div className="float site">
                  <Globe2 />
                  <div>
                    <b>{ui("Website preview")}</b>
                    <small>{ui("pharmora.in/rose-hill")}</small>
                  </div>
                </div>
                <div className="float hours">
                  <Plus strokeWidth={4} />
                  <div>
                    <b>{ui("Rose Hill Pharmacy")}</b>
                    <small>
                      <Clock size={13} />
                      {ui("9 AM – 9 PM · Sample")}
                    </small>
                  </div>
                </div>
              </div>
            </div>
          </section>
          <section className="wrap blockspace">
            <div className="eyebrow">{ui("Why Pharmora")}</div>
            <h2>{ui("One profile, many ways to help.")}</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-9 mt-10">
              {benefits.map(([Icon, name, body]) => (
                <div className="flex gap-4" key={name}>
                  <Icon className="symbol" />
                  <div>
                    <h3>{ui(name)}</h3>
                    <p>{ui(body)}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <section id="features" className="tint">
            <div className="wrap blockspace">
              <div className="eyebrow">{ui("Platform features")}</div>
              <h2>{ui("From setup to a public presence.")}</h2>
              <div className="bento">
                {features.map(([Icon, name, body], i) => (
                  <Reveal key={name} index={i % 3}>
                    <article>
                      <div className="flex items-center justify-between">
                        <Icon size={29} />
                        <small>
                          {i ? ui("Planned") : ui("Draft available")}
                        </small>
                      </div>
                      <h3>{ui(name)}</h3>
                      <p>{ui(body)}</p>
                      {i === 0 && (
                        <div className="mt-7 flex gap-3 rounded-xl p-4 bg-white text-blue-900 items-center text-sm">
                          <Globe2 size={18} />
                          {ui("pharmora.in/rose-hill")}
                        </div>
                      )}
                      {i === 1 && (
                        <div className="flex mt-6 gap-2">
                          {["XLSX", "CSV", "OCR"].map((t) => (
                            <span
                              key={t}
                              className="border rounded-lg px-3 py-2 text-xs font-mono"
                            >
                              {ui(t)}
                            </span>
                          ))}
                        </div>
                      )}
                      {i === 3 && (
                        <div className="flex mt-6 gap-2">
                          {["#2563eb", "#0f766e", "#047857", "#334155"].map(
                            (c) => (
                              <span
                                key={c}
                                style={{ backgroundColor: c }}
                                className="size-7 rounded-full"
                              />
                            ),
                          )}
                        </div>
                      )}
                      {i === 4 && (
                        <div className="text-3xl mt-6 font-bold">
                          {ui("Aa")}{" "}
                          <span lang="hi" className="text-blue-500">
                            अ
                          </span>
                        </div>
                      )}
                    </article>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
          <section id="preview" className="wrap blockspace">
            <div className="text-center">
              <div className="eyebrow">{ui("Interactive concept")}</div>
              <h2>{ui("See it through a visitor’s eyes.")}</h2>
              <p>
                {ui(
                  "Try a device, color or medicine search. All details and stock levels are fictional sample data.",
                )}
              </p>
            </div>
            <Demo />
          </section>
          <section className="tint" id="how">
            <div className="wrap blockspace">
              <div className="eyebrow">{ui("How it works")}</div>
              <h2>{ui("Start with the essentials.")}</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-7 mt-10">
                {steps.map(([name, body], i) => (
                  <Reveal index={i} key={name}>
                    <div className="border-t pt-5">
                      <div className="flex items-center gap-3 mb-4 text-sm">
                        <b
                          className={
                            "rounded-full size-10 grid place-items-center " +
                            (i < 2 ? "bg-primary text-white" : "border")
                          }
                        >
                          {i + 1}
                        </b>
                        {i < 2 ? ui("Available now") : ui("Planned")}
                      </div>
                      <h3>{ui(name)}</h3>
                      <p>{ui(body)}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
              <div className="mt-7">
                <Action />
              </div>
            </div>
          </section>
          <section className="wrap blockspace">
            <div className="eyebrow">{ui("Who it’s for")}</div>
            <h2>{ui("Two settings. One platform.")}</h2>
            <div className="grid md:grid-cols-2 mt-9 gap-6">
              {types.map(([Icon, name, ...items]) => (
                <article
                  key={name}
                  className="border rounded-3xl p-7 bg-background"
                >
                  <Icon className="symbol" />
                  <h3 className="mt-5">{ui(name)}</h3>
                  {items.map((item, i) => (
                    <div
                      key={item}
                      className="flex gap-3 items-center border-t py-3 text-sm"
                    >
                      <Check size={16} className="shrink-0" />
                      {ui(item)}
                      <small className="ml-auto text-secondary">
                        {i ? ui("Planned") : ui("Available")}
                      </small>
                    </div>
                  ))}
                </article>
              ))}
            </div>
          </section>
          <section
            id="faq"
            className="wrap blockspace border-t grid lg:grid-cols-[2fr_3fr] gap-6"
          >
            <div>
              <div className="eyebrow">{ui("FAQs")}</div>
              <h2>{ui("Common questions")}</h2>
            </div>
            <div>
              <Questions items={questions} />
            </div>
          </section>
          <section className="bg-[#1e3a8a] text-white text-center">
            <div className="wrap blockspace">
              <h2>{ui("Take your pharmacy into the digital era.")}</h2>
              <div className="mb-7 text-blue-100">
                {ui(
                  "Create your account and start setting up your pharmacy’s digital presence.",
                )}
              </div>
              <Action label={ui("Create your pharmacy account")} inverse />
            </div>
          </section>
        </main>
        <footer className="wrap py-12">
          <div className="flex flex-wrap justify-between gap-7">
            <div>
              <Brand />
              <p className="max-w-xs mt-3">
                {ui(
                  "Business information and digital profiles for retail and hospital pharmacies.",
                )}
              </p>
            </div>
            <nav
              aria-label={ui("Footer")}
              className="flex flex-wrap gap-x-6 text-sm items-start"
            >
              {[
                ["#features", "Features"],
                ["#how", "How it works"],
                ["#faq", "FAQs"],
                ["/login", "Sign in"],
                ["/register", "Register"],
                ["/privacy", "Privacy"],
                ["/terms", "Terms"],
              ].map(([href, text]) => (
                <a href={href} key={href}>
                  {ui(text)}
                </a>
              ))}
            </nav>
          </div>
          <div className="text-secondary text-sm mt-9 border-t pt-6">
            © {new Date().getFullYear()} Pharmora
          </div>
        </footer>
      </div>
    </Marketing>
  );
}
