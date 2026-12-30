"use client";
import { letterSpread, zigZag } from "./effects";
import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);
export function RevealText({
  children,
  words = false,
  delay = 0,
}: {
  children: string;
  words?: boolean;
  delay?: number;
}) {
  return <TextRun key={children} text={children} words={words} delay={delay} />;
}
function TextRun({
  text,
  words,
  delay,
}: {
  text: string;
  words: boolean;
  delay: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEntrance(() => {
    const el = ref.current!;
    const split = SplitText.create(el, {
      type: words ? "words" : "lines",
      mask: words ? "words" : "lines",
      tag: "span",
      aria: "auto",
      autoSplit: !words,
      onSplit(self) {
        return gsap.from(words ? self.words : self.lines, {
          yPercent: 105,
          opacity: 0.2,
          duration: 0.78,
          stagger: 0.06,
          delay,
          ease: "power4.out",
        });
      },
    });
    const heading = el.closest("h1");
    const next =
      heading?.querySelector(".type-run") === el
        ? heading.nextElementSibling
        : null;
    if (next?.matches("p"))
      gsap.from(next, {
        opacity: 0.15,
        y: 20,
        duration: 0.6,
        delay: 0.14,
        ease: "power3.out",
        clearProps: "opacity,transform",
      });
    return () => split.revert();
  });
  return (
    <span className="type-run" ref={ref}>
      {text}
    </span>
  );
}
export function useScene(ref: { current: HTMLElement | null }) {
  useEntrance(() => {
    const root = ref.current;
    if (!root) return;
    const animate = (selector: string, vars: gsap.TweenVars) => {
      const targets = root.querySelectorAll(selector);
      if (targets.length)
        gsap.from(targets, {
          duration: 0.7,
          ease: "power3.out",
          clearProps: "transform,opacity,clipPath",
          ...vars,
        });
    };
    root
      .querySelectorAll("[data-pharmacy-name],[data-live-title]")
      .forEach((el, i) => letterSpread(el, i));
    animate("[data-photo]", {
      clipPath: "inset(0 0 0 85%)",
      scale: 1.035,
      opacity: 0.35,
    });
    const visual = root.querySelector("[data-photo] > img,[data-storefront]");
    if (visual)
      gsap.fromTo(
        visual,
        { scale: 1.055, yPercent: -2 },
        {
          scale: 1.055,
          yPercent: 2,
          ease: "none",
          scrollTrigger: {
            trigger: visual.parentElement,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.5,
          },
        },
      );
    const cloud = root.querySelector("[data-cloud]");
    if (cloud)
      gsap.from(cloud, {
        x: -24,
        opacity: 0.25,
        duration: 1.6,
        ease: "power2.out",
      });
    animate("[data-intro]", { y: 22, opacity: 0.1, delay: 0.15 });
    animate("[data-actions] > *", {
      y: 20,
      opacity: 0.2,
      delay: 0.25,
      stagger: 0.065,
    });
    root.querySelectorAll("h2").forEach((el) =>
      gsap.from(el, {
        y: 22,
        opacity: 0.25,
        duration: 0.65,
        ease: "power3.out",
        clearProps: "opacity,transform",
        scrollTrigger: { trigger: el, start: "top 96%", once: true },
      }),
    );
  });
}
export function useEntrance(run: () => void | (() => void)) {
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      return run();
    });
    return () => media.revert();
  }, []);
}
export function typeTitle(
  tl: gsap.core.Timeline,
  title = document.querySelector<HTMLElement>(".marketing .typed-title")!,
) {
  const lines = Array.from(title.querySelectorAll<HTMLElement>(".type-line"));
  if (title.hasAttribute("data-finished") || !("Segmenter" in Intl)) {
    title.dataset.finished = "";
    return;
  }
  const segmenter = new Intl.Segmenter(document.documentElement.lang, {
    granularity: "grapheme",
  });
  const cursor = document.createElement("i");
  cursor.className = "type-caret";
  let at = 0.12;
  title.dataset.running = "";
  lines.forEach((line, i) => {
    const output = line.querySelector<HTMLElement>("[data-typing]")!;
    const original = line.querySelector("[data-original]")!.textContent || "";
    const text = document.createTextNode("");
    output.append(text);
    if (!i) output.append(cursor);
    for (const { segment, index } of segmenter.segment(original)) {
      const prefix = original.slice(0, index + segment.length);
      tl.call(
        () => {
          if (!line.isConnected) {
            title.dataset.finished = "";
            delete title.dataset.running;
            return;
          }
          if (cursor.parentElement !== output) output.append(cursor);
          text.data = prefix;
        },
        [],
        at,
      );
      at += 0.04 + Math.random() * 0.025;
    }
    if (i < lines.length - 1) at += 0.26;
  });
  tl.to(
    cursor,
    { opacity: 0, duration: 0.32, clearProps: "none" },
    at + 0.16,
  ).call(
    () => {
      title.dataset.finished = "";
      delete title.dataset.running;
    },
    [],
    at + 0.49,
  );
  return () => {
    delete title.dataset.running;
    delete title.dataset.finished;
    lines.forEach((l) => l.querySelector("[data-typing]")?.replaceChildren());
  };
}
export function LandingMotion() {
  useEntrance(() => {
    if (!document.querySelector(".photograph")) return;
    const tl = gsap.timeline({
      defaults: {
        ease: "power3.out",
        duration: 0.8,
        clearProps: "opacity,transform,clipPath",
      },
    });
    tl.from(
      ".photo-shell",
      {
        clipPath: matchMedia("(max-width:850px)").matches
          ? "inset(82% 0 0 0)"
          : "inset(0 0 0 78%)",
        opacity: 0.55,
      },
      0,
    )
      .from(
        ".photograph",
        { opacity: 0.35, duration: 0.95, clearProps: "opacity" },
        0.08,
      )
      .from(".photograph img", { scale: 1.055, duration: 1.22 }, 0)
      .from(".intro .eyebrow", { y: 20, opacity: 0.2 }, 0)
      .from(".intro .action", { y: 24, opacity: 0.1, stagger: 0.065 }, 0.36);
    tl.from(".intro .copy p", { opacity: 0.15, y: 16 }, 0.25);
    const reset = typeTitle(tl);
    const cleanup = landingScenes();
    return () => {
      reset?.();
      cleanup();
    };
  });
  return null;
}
// Use the section as a stationary trigger. Only descendants move.
export function scrollSpread(section: HTMLElement) {
  const hero = section.matches(".intro");
  const title = section.querySelector("h2");
  // Keep complex scripts intact. Move Latin glyphs within their original word boxes.
  const split =
    title &&
    /^[a-zA-Z0-9 .,?!’'—-]+$/.test(title.textContent) &&
    !title.children.length
      ? SplitText.create(title, {
          type: "words,chars",
          tag: "span",
          aria: "auto",
          wordsClass: "spread-word",
          charsClass: "spread-glyph",
        })
      : undefined;
  split?.words.forEach((word) => {
    Array.from(word.children).forEach((letter, i) => {
      (letter as HTMLElement).style.setProperty(
        "--offset",
        String(i - (word.childElementCount - 1) / 2),
      );
    });
  });
  let edge = 0.3;
  let last = -1;
  function paint(progress: number) {
    const amount = Math.max(
      0,
      1 - Math.min(hero ? 1 : progress, 1 - progress) / edge,
    );
    if (last === amount) return;
    last = amount;
    section.style.setProperty("--disperse", String(amount));
  }
  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top bottom",
    end: "bottom top",
    onRefresh: (self) => {
      // Limit dispersal to the outer viewport even for very tall demos.
      edge = Math.min(
        0.3,
        (innerHeight * 0.38) / Math.max(1, self.end - self.start),
      );
      paint(self.progress);
    },
    onUpdate: (self) => paint(self.progress),
  });
  return () => {
    split?.revert();
    trigger.kill();
    section.style.removeProperty("--disperse");
  };
}
export function magnetic(
  el: HTMLElement,
  target: Element = el,
  width = 13,
  height = 8,
) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const x = gsap.quickTo(target, "x", { duration: 0.36, ease: "power3.out" });
  const y = gsap.quickTo(target, "y", { duration: 0.36, ease: "power3.out" });
  const reset = () => {
    x(0);
    y(0);
  };
  el.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse" || event.buttons) return;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      x(((event.clientX - box.left) / box.width - 0.5) * width);
      y(((event.clientY - box.top) / box.height - 0.5) * height);
    },
    options,
  );
  for (const name of ["pointerleave", "pointercancel", "pointerdown", "focus"])
    el.addEventListener(name, reset, options);
  return () => {
    controller.abort();
    x.tween.kill();
    y.tween.kill();
  };
}
function landingScenes() {
  const clean: Array<() => void> = [];
  const reveal = zigZag();
  clean.push(() => reveal?.());
  document
    .querySelectorAll<HTMLElement>(
      ".marketing main > :is(.intro,#preview,#publish,[data-benefits],.closing)",
    )
    .forEach((section) => {
      const off = scrollSpread(section);
      clean.push(off);
    });
  gsap.to(".reading-progress", {
    scaleX: 1,
    ease: "none",
    scrollTrigger: { start: 0, end: "max", scrub: true },
  });
  ScrollTrigger.create({
    trigger: ".marketing",
    start: "top -20",
    end: "bottom top",
    toggleClass: { targets: ".marketing header", className: "raised" },
  });
  gsap.utils.toArray<HTMLElement>(".tools article").forEach((el, i) =>
    gsap.from(el, {
      x: i % 2 ? 24 : -24,
      opacity: 0.2,
      delay: i * 0.065,
      duration: 0.62,
      ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 94%", once: true },
    }),
  );
  gsap.from(".ledger tbody tr", {
    x: 16,
    opacity: 0.4,
    stagger: 0.1,
    scrollTrigger: { trigger: ".ledger", start: "top 90%", once: true },
  });
  const poster = document.querySelector(".qr-poster");
  if (poster)
    ScrollTrigger.create({
      trigger: poster,
      start: "top 82%",
      once: true,
      onEnter: () => poster.classList.add("scanning"),
    });
  const panel = document.querySelector<HTMLElement>("[data-curtain]");
  if (panel) {
    const distance = () => Math.min(panel.offsetHeight, innerHeight * 0.85);
    gsap
      .timeline({
        scrollTrigger: {
          trigger: panel.parentElement,
          start: "top bottom",
          end: () => "+=" + distance(),
          scrub: true,
          invalidateOnRefresh: true,
        },
      })
      .from(panel, { y: () => -distance(), duration: 1, ease: "none" }, 0)
      .from(
        panel.querySelectorAll(":scope > div > :not(nav), nav a, :scope > p"),
        { opacity: 0.18, y: 14, stagger: { amount: 0.32 }, duration: 0.64 },
        0,
      );
    let h = panel.offsetHeight;
    const observer = new ResizeObserver(() => {
      if (h !== panel.offsetHeight) {
        h = panel.offsetHeight;
        ScrollTrigger.refresh();
      }
    });
    observer.observe(panel);
    clean.push(() => observer.disconnect());
  }
  gsap.to(".closing .orbit", {
    rotate: 35,
    xPercent: 12,
    scrollTrigger: {
      trigger: ".closing",
      start: "top bottom",
      end: "bottom top",
      scrub: true,
    },
  });
  gsap.utils.toArray<SVGPathElement>(".lab-path").forEach((path) =>
    gsap.from(path, {
      strokeDashoffset: 1,
      ease: "none",
      scrollTrigger: {
        trigger: path.parentElement,
        start: "top 90%",
        end: "center 48%",
        scrub: true,
      },
    }),
  );
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
    document
      .querySelectorAll<HTMLElement>(
        ".marketing .action.bg-primary,.marketing .closing .action,.photo-shell",
      )
      .forEach((el) => {
        const photo = el.matches(".photo-shell"),
          target = photo ? el.querySelector(".photograph")! : el;
        clean.push(magnetic(el, target, photo ? 10 : 13));
      });
  }
  return () => clean.forEach((fn) => fn());
}
export function Counter({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const node = ref.current;
      if (
        !node ||
        node.closest("[data-reduce=true]") ||
        !/^\d[\d,]*(?:\.\d+)?%?$/.test(value)
      )
        return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const count = { n: 0 };
        const digits = value.replace("%", "").split(".")[1]?.length ?? 0;
        const format = new Intl.NumberFormat(
          document.documentElement.lang === "hi" ? "hi-IN" : "en-IN",
          {
            useGrouping: value.includes(","),
            minimumFractionDigits: Math.min(digits, 12),
            maximumFractionDigits: Math.min(digits, 12),
          },
        );
        const total = Number(value.replaceAll(",", "").replace("%", ""));
        if (!Number.isFinite(total)) return;
        gsap.to(count, {
          n: total,
          onComplete: () => {
            node.textContent = value;
          },
          duration: 0.45,
          ease: "power2.out",
          onUpdate: () => {
            node.textContent =
              format.format(count.n) + (value.endsWith("%") ? "%" : "");
          },
        });
        return () => {
          node.textContent = value;
        };
      });
      return () => mm.revert();
    },
    { dependencies: [value], revertOnUpdate: true },
  );
  return (
    <span className="tabular-nums">
      <span aria-hidden ref={ref}>
        {value}
      </span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
