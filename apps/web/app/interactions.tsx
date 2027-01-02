"use client";
import { useEffect } from "react";
import { useTheme } from "@pharmora/ui";
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import { enabled } from "./effects";
gsap.registerPlugin(Flip);
const selected =
  '[data-selected="true"],[aria-pressed="true"],[aria-current="page"],[role=tab][aria-selected=true]';
const cards =
  ".tools article,[data-benefits] article,[data-story],.studio-canvas,.desk .surface,[data-site] [data-related] a";
export function Interactions() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    const color = resolvedTheme === "dark" ? "#24172E" : "#713B85";
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => {
        meta.content = color;
      });
  }, [resolvedTheme]);
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion:no-preference)", () => {
      const controller = new AbortController(),
        options = { signal: controller.signal, capture: true };
      const active = new Map<Element, gsap.core.Animation>();
      function run(el: Element, a: gsap.core.Animation) {
        active.get(el)?.kill();
        active.set(el, a);
        a.eventCallback("onComplete", () => {
          active.delete(el);
        });
      }
      let before: ReturnType<typeof Flip.getState> | undefined,
        timer = 0;
      function capture() {
        const rows = Array.from(
          document.querySelectorAll<HTMLElement>("[data-order]"),
        ).filter(enabled);
        if (!rows.length) {
          before = undefined;
          return;
        }
        before = Flip.getState(rows, { simple: true });
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          before = undefined;
        }, 3500);
      }
      for (const name of ["click", "change", "drop"])
        document.addEventListener(name, capture, options);
      let lit: HTMLElement | null = null;
      const clear = () => {
        lit?.removeAttribute("data-lit");
        lit = null;
      };
      document.addEventListener(
        "pointermove",
        (e) => {
          if (e.pointerType !== "mouse" || !(e.target instanceof Element))
            return;
          const card = e.target.closest<HTMLElement>(cards);
          if (card !== lit) clear();
          if (!card || !enabled(card)) return;
          lit = card;
          const r = card.getBoundingClientRect();
          card.dataset.lit = "";
          card.style.setProperty("--mx", e.clientX - r.left + "px");
          card.style.setProperty("--my", e.clientY - r.top + "px");
        },
        options,
      );
      window.addEventListener("blur", clear, options);
      const groups = new Map<HTMLElement, HTMLElement>();
      const size = new ResizeObserver(() => {
        for (const [group, el] of groups) place(group, el);
      });
      function place(group: HTMLElement, el: HTMLElement) {
        const g = group.getBoundingClientRect(),
          r = el.getBoundingClientRect();
        group.style.setProperty(
          "--tab-x",
          r.left - g.left + group.scrollLeft + "px",
        );
        group.style.setProperty(
          "--tab-y",
          r.bottom - g.top + group.scrollTop - 3 + "px",
        );
        group.style.setProperty("--tab-w", r.width + "px");
      }
      function resetSlider(group: HTMLElement) {
        group.removeAttribute("data-slider");
        for (const name of ["--tab-x", "--tab-y", "--tab-w"])
          group.style.removeProperty(name);
      }
      function tabs() {
        for (const [group, el] of groups)
          if (!el.isConnected || !el.matches(selected)) {
            size.unobserve(group);
            if (
              !group.isConnected ||
              !group.querySelector(":scope > :is(" + selected + ")")
            ) {
              groups.delete(group);
              resetSlider(group);
            }
          }
        document.querySelectorAll<HTMLElement>(selected).forEach((el) => {
          const group = el.parentElement;
          if (
            !group ||
            (group.closest(".marketing") &&
              !group.hasAttribute("data-tabs-ready")) ||
            group.closest("aside,[data-sidebar]") ||
            (group.closest(".workspace,.platform") &&
              !group.closest("[data-site]") &&
              !el.matches(
                "[data-subnav],.segments button,.preferences nav button",
              )) ||
            !enabled(el) ||
            group.children.length < 2 ||
            group.querySelectorAll(
              ":scope > :is([aria-pressed],[role=tab],a,[data-selected],[data-links]>span)",
            ).length < 2 ||
            group.querySelectorAll(":scope > :is(" + selected + ")").length !==
              1
          )
            return;
          const prev = groups.get(group);
          group.dataset.slider = "";
          place(group, el);
          groups.set(group, el);
          size.observe(group);
          if (
            !group.closest("[data-site]") &&
            prev &&
            prev !== el &&
            prev.isConnected &&
            !el.matches("a")
          ) {
            const direction = prev.compareDocumentPosition(el) & 4 ? 1 : -1;
            const panel = group.nextElementSibling;
            if (
              panel?.matches(
                "section,form,table,[role=tabpanel],.grid,div:not(.segments)",
              ) &&
              !panel.contains(document.activeElement)
            )
              run(
                panel,
                gsap.fromTo(
                  panel,
                  { x: direction * 12, opacity: 0.75 },
                  {
                    x: 0,
                    opacity: 1,
                    duration: 0.17,
                    overwrite: "auto",
                    clearProps: "transform,opacity",
                  },
                ),
              );
          }
        });
      }
      document.addEventListener(
        "click",
        (e) => {
          if (
            e.button ||
            e.metaKey ||
            e.altKey ||
            e.ctrlKey ||
            e.shiftKey ||
            !(e.target instanceof Element)
          )
            return;
          const target = e.target.closest<HTMLElement>("[data-links] > span");
          const nav = target?.parentElement;
          if (!target || !nav || !groups.has(nav) || !enabled(target)) return;
          place(nav, target);
          window.setTimeout(() => {
            const current = groups.get(nav);
            if (current && nav.isConnected) place(nav, current);
          }, 450);
        },
        options,
      );
      tabs();
      const observer = new MutationObserver((changes) => {
        let order = false,
          refresh = false;
        for (const m of changes) {
          if (m.type === "attributes") {
            refresh = true;
            continue;
          }
          for (const node of [...m.addedNodes, ...m.removedNodes]) {
            if (!(node instanceof Element)) continue;
            if (
              node.matches("[data-order]") ||
              node.querySelector("[data-order]")
            )
              order = true;
            if (node.matches(selected) || node.querySelector(selected))
              refresh = true;
            if (
              node.isConnected &&
              node.matches("svg.lucide") &&
              node.closest("button") &&
              enabled(node)
            )
              run(
                node,
                gsap.from(node, {
                  scale: 0.6,
                  rotation: -50,
                  opacity: 0.25,
                  duration: node.closest(".workspace,.access") ? 0.16 : 0.28,
                  ease: "back.out(1.5)",
                  clearProps: "transform,opacity",
                }),
              );
          }
        }
        if (refresh) tabs();
        if (order && before) {
          const targets = Array.from(
            document.querySelectorAll<HTMLElement>("[data-order]"),
          ).filter(enabled);
          if (targets.length) {
            const state = before;
            before = undefined;
            run(
              document.body,
              Flip.from(state, {
                targets,
                duration: targets.some((el) => el.closest(".workspace"))
                  ? 0.18
                  : 0.38,
                ease: "power3.out",
                simple: true,
                prune: true,
                absolute: false,
              }),
            );
          }
        }
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          "aria-pressed",
          "aria-current",
          "aria-selected",
          "data-selected",
          "data-tabs-ready",
        ],
      });
      return () => {
        observer.disconnect();
        controller.abort();
        clear();
        size.disconnect();
        clearTimeout(timer);
        active.forEach((t) => t.revert());
        groups.forEach((_, g) => resetSlider(g));
      };
    });
    return () => mm.revert();
  }, []);
  return null;
}
