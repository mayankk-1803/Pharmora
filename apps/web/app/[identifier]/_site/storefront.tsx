import { useLayoutEffect, type RefObject } from "react";

export function useHeaderFit(root: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const row = root.current?.querySelector<HTMLElement>("[data-topbar]");
    const nav = row?.querySelector<HTMLElement>("[data-links]");
    if (!row || !nav) return;
    const controls = Array.from(
      row.querySelectorAll<HTMLElement>("[data-language],[data-theme-toggle]"),
    );
    const fit = () => {
      const style = getComputedStyle(row);
      const available =
        row.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const stacked =
        root.current?.dataset.header === "stacked" && row.clientWidth >= 1152;
      const reserve = stacked
        ? 0
        : controls.reduce((sum, c) => sum + c.offsetWidth, 0) +
          3 * parseFloat(style.columnGap) +
          224;
      const labels = Array.from(nav.children);
      const width =
        labels.reduce(
          (sum, label) => sum + (label as HTMLElement).offsetWidth,
          0,
        ) +
        Math.max(0, labels.length - 1) *
          parseFloat(getComputedStyle(nav).columnGap);
      row.toggleAttribute("data-stack", stacked);
      row.toggleAttribute(
        "data-wide",
        available >= width + reserve + 8 && available >= 900,
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    [row, nav, ...controls, ...Array.from(nav.children)].forEach((el) =>
      observer.observe(el),
    );
    const changes = new MutationObserver(fit);
    changes.observe(root.current!, {
      attributes: true,
      attributeFilter: ["data-header"],
    });
    return () => {
      observer.disconnect();
      changes.disconnect();
    };
  }, [root]);
}
export function Storefront() {
  return (
    <svg
      viewBox="0 0 520 390"
      aria-hidden="true"
      data-storefront=""
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle
        cx="263"
        cy="194"
        r="168"
        fill="currentColor"
        opacity=".07"
        stroke="none"
      />
      <path
        opacity=".28"
        d="M30 325V175h106m255-46h85v194M55 201h28m-28 23h28m338-64h31m-31 23h31M51 325h424"
      />
      <g data-cloud="">
        <path d="M58 112h66q-1-17-18-16c-6-26-38-21-39 1q-11 0-9 15ZM371 65h74q0-16-20-14c-7-27-41-18-42 1q-12-1-12 13Z" />
      </g>
      <path fill="var(--card)" d="M111 143h298v182H111z" />
      <path fill="var(--brand)" stroke="var(--brand)" d="M111 83h298v64H111z" />
      <path
        stroke="white"
        strokeWidth="6"
        d="M151 116h35l8-15 12 30 13-22 7 7h25m16 0h102"
      />
      <path fill="var(--card)" d="M110 146h300l22 36H88Z" />
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          fill={i % 2 ? "var(--card)" : "var(--brand)"}
          d={"M" + (88 + i * 43) + " 182h43v3a21.5 17 0 0 1-43 0Z"}
        />
      ))}
      <path d="M135 221h136v74H135zM303 222h81v103h-81zM344 222v102M333 267v12m22-12v12M135 260h136M203 222v72" />
      {[148, 172, 218, 242].map((x) => (
        <g key={x} transform={"translate(" + x + " 232)"}>
          <path
            d="M2 4h11v19H2zm2-4h7M0 46h15v12H0Z"
            fill="currentColor"
            opacity=".55"
          />
        </g>
      ))}
      <path d="M291 326h105l9 11H280zM40 338h440M70 324l-6-32h30l-5 32M79 291c-32-14-30-43-30-43 24 6 26 24 30 43 1-20 8-28 20-34-1 22-11 30-20 34Z" />
    </svg>
  );
}
