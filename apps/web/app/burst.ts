"use client";
import { enabled } from "./effects";
type Size = "subtle" | "standard" | "celebration";
// Capture the originating control before a submit disables it or closes its dialog.
export function captureSuccess(
  target: Element | null = document.activeElement,
) {
  const el = target?.closest("button") ?? target;
  return (size: Size = "subtle") => {
    if (!el?.isConnected) return;
    const rect = el.getBoundingClientRect();
    if (
      !rect.width ||
      !rect.height ||
      rect.bottom < 0 ||
      rect.top > innerHeight
    )
      return;
    const motion = enabled(el),
      style = getComputedStyle(el);
    const layer = document.createElement("div");
    layer.className = "pop-layer";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    const clear = () => {
      layer.remove();
      window.removeEventListener("scroll", clear, true);
      window.removeEventListener("resize", clear);
    };
    window.addEventListener("scroll", clear, true);
    window.addEventListener("resize", clear);
    setTimeout(clear, 2150);
    if (typeof layer.showPopover === "function") {
      layer.popover = "manual";
      try {
        layer.showPopover();
      } catch {
        layer.removeAttribute("popover");
      }
    }
    const box = document.createElement("b");
    Object.assign(box.style, {
      left: rect.left + "px",
      top: rect.top + "px",
      width: rect.width + "px",
      height: rect.height + "px",
      borderRadius: style.borderRadius,
      display: "grid",
      placeItems: "center",
      background: "#167447",
      color: "white",
    });
    box.innerHTML =
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path class="success-path" pathLength="1" d="M4 12.5 9.5 18 20 6"/></svg>';
    layer.append(box);
    if (!motion) {
      setTimeout(clear, 850);
      return;
    }
    box.animate(
      [
        { opacity: 0 },
        { opacity: 1, scale: "1.04", offset: 0.24 },
        { opacity: 1, scale: "1", offset: 0.68 },
        { opacity: 0 },
      ],
      { duration: 1700, fill: "forwards" },
    );
    const ring = box.cloneNode(false) as HTMLElement;
    Object.assign(ring.style, {
      background: "transparent",
      border: "2px solid #34d399",
      opacity: "0",
    });
    layer.append(ring);
    ring.animate(
      [
        { opacity: 0.85, scale: "1" },
        { opacity: 0, scale: "1.28" },
      ],
      { duration: 750, delay: 310, easing: "ease-out" },
    );
    const [count, radius] =
      size === "celebration"
        ? [40, 90]
        : size === "standard"
          ? [26, 72]
          : [16, 55];
    const colors = [
      style.getPropertyValue("--primary") || "#713b85",
      "#9454cd",
      "#d8b4fe",
      "#16a36b",
      "#63e6ba",
      "#e9ac32",
    ];
    for (let i = 0; i < count; i++) {
      const angle = (2 * Math.PI * (i + 0.15)) / count,
        x = Math.cos(angle),
        y = Math.sin(angle),
        r = 45 + Math.random() * (radius - 45);
      const dot = document.createElement("i"),
        n = 7 + Math.random() * 7;
      const shape = size === "celebration" && i % 5 === 0 ? 3 : i % 4;
      Object.assign(dot.style, {
        left: rect.left + (rect.width * (1 + x)) / 2 - n / 2 + "px",
        top: rect.top + (rect.height * (1 + y)) / 2 - n / 2 + "px",
        width: n + "px",
        height: n * (shape === 1 ? 0.55 : 1) + "px",
        background: colors[i % colors.length],
        borderRadius: shape === 0 ? "100%" : "1px",
        clipPath:
          shape === 3
            ? "polygon(50% 0,62% 37%,100% 50%,62% 63%,50% 100%,38% 63%,0 50%,38% 37%)"
            : shape === 2
              ? "polygon(50% 0,100% 50%,50% 100%,0 50%)"
              : "none",
        opacity: "0",
      });
      layer.append(dot);
      const spin = (i % 2 ? 1 : -1) * (125 + Math.random() * 290);
      dot.animate(
        [
          {
            opacity: 1,
            transform: "scale(.72)",
            easing: "cubic-bezier(.16,.8,.3,1)",
          },
          {
            opacity: 1,
            transform:
              "translate(" +
              x * r +
              "px," +
              y * r +
              "px) rotate(" +
              spin * 0.65 +
              "deg)",
            offset: 0.45,
          },
          {
            opacity: 0,
            transform:
              "translate(" +
              x * r * 1.12 +
              "px," +
              (y * r + 38) +
              "px) rotate(" +
              spin +
              "deg) scale(.72)",
          },
        ],
        { duration: 1250 + Math.random() * 450, delay: 330 },
      );
    }
  };
}
