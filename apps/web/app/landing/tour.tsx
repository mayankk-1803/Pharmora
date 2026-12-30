"use client";
import { useSwipe } from "../transitions";
import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCopy, useIndia } from "@/i18n/copy";
import { Fields } from "../onboarding/fields";
import { initial, steps, headings, hints } from "../onboarding/model";
import { Button } from "@pharmora/ui";
gsap.registerPlugin(ScrollTrigger, useGSAP);
const sample = {
  ...initial,
  name: "Rose Hill Pharmacy",
  addressLine1: "4 Lake Road",
  locality: "Rose Hill",
  city: "Lucknow",
  district: "Lucknow",
  pinCode: "226001",
  businessEmail: "rose@example.invalid",
  businessPhone: "0000000000",
  slug: "rose-hill",
};
const noop = () => {};
const desktop = "(min-width: 960px) and (min-height: 620px)";
export function Tour() {
  const ui = useCopy(),
    { hindi } = useIndia(),
    root = useRef<HTMLDivElement>(null),
    [{ active, last }, move] = useState({ active: 0, last: 0 });
  const swipe = useSwipe({
    left: () => {
      if (active < steps.length - 1) choose(active + 1);
    },
    right: () => {
      if (active > 0) choose(active - 1);
    },
  });
  function set(next: number) {
    move((old) =>
      old.active === next ? old : { active: next, last: old.active },
    );
  }
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(desktop, () => {
        const list = root.current!.querySelector("ol")!;
        const meter = list.querySelector("i")!;
        let selected = -1;
        const sync = (self: ScrollTrigger) => {
          const step = Math.round(self.progress * (steps.length - 1));
          if (step !== selected) {
            selected = step;
            set(step);
          }
          meter.style.transform = "scaleY(" + self.progress + ")";
        };
        ScrollTrigger.create({
          trigger: list,
          start: "8.333% 52%",
          end: "91.667% 52%",
          onUpdate: sync,
          onRefresh: sync,
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );
  useGSAP(
    () => {
      const sign = Math.sign(active - last) || 1;
      const frame = root.current!.querySelector(".tour-body:not([inert])")!;
      const prior = root.current!.querySelector(".tour-body[inert]");
      frame.scrollTop = 0;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (prior)
          gsap.fromTo(
            prior,
            { opacity: 1 },
            { opacity: 0, y: -sign * 14, duration: 0.25, ease: "power2.out" },
          );
        gsap.from(frame, {
          opacity: 0,
          y: sign * 22,
          scale: 0.987,
          duration: 0.42,
          ease: "power3.out",
          clearProps: "opacity,transform",
        });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [active, last], revertOnUpdate: true },
  );
  function choose(i: number) {
    if (!matchMedia(desktop).matches) {
      set(i);
      return;
    }
    const rect = root
      .current!.querySelectorAll("ol>li")
      [i].getBoundingClientRect();
    window.scrollBy({
      top: rect.top + rect.height / 2 - window.innerHeight * 0.52,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <div ref={root} className="tour">
      <ol aria-label={ui("Pharmacy setup")}>
        {steps.map((name, i) => (
          <li key={name}>
            {i === 0 && <i aria-hidden />}
            <button
              type="button"
              aria-label={i + 1 + " " + ui(name)}
              aria-controls="sample-step"
              aria-current={active === i ? "step" : undefined}
              onClick={() => choose(i)}
            >
              <b>0{i + 1}</b>
              <span>
                <strong>{ui(name)}</strong>
                <small>{ui(hints[i])}</small>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <section
        id="sample-step"
        aria-label={ui("Pharmacy setup")}
        className="tour-window"
      >
        <div className="flex flex-wrap justify-between gap-2 border-b p-4 text-sm">
          <strong>{ui("Pharmacy setup")}</strong>
          <span>
            {hindi ? "काल्पनिक उदाहरण" : "Fictional example"} · {active + 1}/6
          </span>
        </div>
        <div {...swipe} className="tour-stack" aria-live="polite">
          {Array.from(new Set([last, active])).map((index) => (
            <div
              key={index}
              className="tour-body"
              inert={index !== active}
              aria-hidden={index !== active}
              tabIndex={index === active ? 0 : -1}
              role="region"
              aria-label={ui(steps[index])}
            >
              <h3>{ui(headings[index])}</h3>
              <p className="mb-5 text-sm">{ui(hints[index])}</p>
              <fieldset disabled className="space-y-5 min-w-0">
                <Fields
                  key={index}
                  d={{
                    ...sample,
                    description: hindi
                      ? "रोज़मर्रा की ज़रूरतों के लिए स्थानीय फार्मेसी।"
                      : "A community pharmacy for everyday needs.",
                  }}
                  step={index + 1}
                  email={sample.businessEmail}
                  issues={{}}
                  availability=""
                  change={noop}
                  edit={noop}
                />
                {index === 5 && (
                  <label className="flex gap-2">
                    <input type="checkbox" />
                    {ui(
                      "I confirm the details are correct and want to create this pharmacy.",
                    )}
                  </label>
                )}
              </fieldset>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 p-3 border-t">
          <Button
            variant="ghost"
            disabled={!active}
            onClick={() => choose(active - 1)}
          >
            {ui("Previous")}
          </Button>
          <Button disabled={active === 5} onClick={() => choose(active + 1)}>
            {active === 5 ? ui("Create pharmacy") : ui("Next")}
          </Button>
        </div>
      </section>
    </div>
  );
}
