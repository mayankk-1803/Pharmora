"use client";
export const timing = {
  ease: "cubic-bezier(.22,1,.36,1)",
  spring: "cubic-bezier(.2,.85,.35,1.06)",
  stagger: 60,
  threshold: 0.03,
  spread: 560,
  flip: 480,
  expand: 420,
  curtainExpand: 400,
  curtainExit: 400,
  navigationTimeout: 15000,
  wipe: 760,
  wave: "cubic-bezier(.65,0,.35,1)",
  directory: 660,
  directoryDelay: 120,
  shake: 340,
  success: 1400,
  desktop: { distance: 52, duration: 580, angle: 15 },
  mobile: { distance: 16, duration: 410, angle: 9 },
};
export const intensity = () =>
  matchMedia("(max-width: 767px)").matches ? timing.mobile : timing.desktop;
export function enabled(el: Element) {
  return (
    !!el.animate &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !el.closest("[data-reduce=true],[data-motion=off]")
  );
}
export function presence(
  el: Element,
  from: Keyframe,
  duration: number,
  delay = 0,
) {
  if (enabled(el))
    return el.animate([from, { opacity: 1, transform: "none" }], {
      duration,
      delay,
      fill: "backwards",
      easing: duration === timing.flip ? timing.spring : timing.ease,
    });
}
export function letterSpread(el: Element, index = 0) {
  // Optical spacing keeps the shaped line and its measured width intact.
  return presence(
    el,
    { opacity: 0.82, transform: "translateY(4px) scaleX(.975)" },
    timing.spread,
    index * 30,
  );
}
export function scrollReveal(
  nodes: Element[],
  run: (el: Element, index: number) => Animation | undefined,
) {
  if (!window.IntersectionObserver) return;
  const running = new Set<Animation>();
  const observer = new IntersectionObserver(
    (entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach(({ target }, i) => {
          observer.unobserve(target);
          const a = run(target, Math.min(i, 3));
          if (a) {
            running.add(a);
            a.onfinish = () => running.delete(a);
          }
        });
    },
    { threshold: timing.threshold },
  );
  nodes.forEach((n) => observer.observe(n));
  return () => {
    observer.disconnect();
    running.forEach((a) => a.cancel());
  };
}
export function zigZag() {
  const directions = new Map<Element, number>();
  document
    .querySelectorAll(".marketing main > :is(#features,#imports,#privacy-info)")
    .forEach((section, i) => {
      const pair = section.querySelectorAll(
        ":scope.spread > *, :scope > .spread > *, :scope#preview > *, :scope.faq-layout > *",
      );
      (pair.length ? Array.from(pair) : [section]).forEach((el, j) =>
        directions.set(el, (i + j) % 2 ? 1 : -1),
      );
    });
  return scrollReveal([...directions.keys()], (el, i) => {
    const { distance, duration } = intensity();
    return presence(
      el,
      {
        opacity: 0,
        transform:
          distance < 20
            ? "translateY(" + distance + "px)"
            : "translateX(" + distance * directions.get(el)! + "px)",
      },
      duration,
      i * timing.stagger,
    );
  });
}

export function directoryFlip(nav: HTMLElement) {
  if (!window.IntersectionObserver || !enabled(nav)) return;
  const cards = Array.from(nav.children);
  const played = new Set<Element>(),
    running = new Map<Element, Animation>();
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.intersectionRatio >= 0.2 && !played.has(e.target))
        .sort((a, b) => cards.indexOf(a.target) - cards.indexOf(b.target));
      for (const e of entries) {
        if (!e.isIntersecting) {
          running.get(e.target)?.cancel();
          running.delete(e.target);
          played.delete(e.target);
        }
      }
      const stacked = nav.clientWidth <= 640;
      visible.forEach(({ target }, i) => {
        const link = target.firstElementChild;
        played.add(target);
        if (!link || link.matches(":focus-within") || !enabled(link)) return;
        const animation = link.animate(
          [
            {
              opacity: 0,
              transform:
                "perspective(1100px) translateY(60px) rotateX(40deg) scale(.9)",
              easing: "cubic-bezier(.2,.75,.35,1)",
            },
            {
              offset: 0.74,
              opacity: 1,
              transform:
                "perspective(1100px) translateY(-5px) rotateX(-3deg) scale(1.015)",
              easing: "ease-in-out",
            },
            {
              opacity: 1,
              transform:
                "perspective(1100px) translateY(0) rotateX(0) scale(1)",
            },
          ],
          {
            duration: stacked ? timing.flip : timing.directory,
            delay: stacked ? 0 : i * timing.directoryDelay,
            fill: "backwards",
          },
        );
        running.set(target, animation);
        animation.onfinish = () => running.delete(target);
      });
    },
    { threshold: [0, 0.2] },
  );
  cards.forEach((card) => observer.observe(card));
  const focus = () => running.forEach((a) => a.finish());
  nav.addEventListener("focusin", focus);
  return () => {
    nav.removeEventListener("focusin", focus);
    observer.disconnect();
    running.forEach((a) => a.cancel());
  };
}
