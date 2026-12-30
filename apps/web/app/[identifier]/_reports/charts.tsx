"use client";
import { useState, useId } from "react";
import { useReducedMotion } from "motion/react";
import { curtain, CurtainLink } from "@/app/transitions";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useIndia } from "@/i18n/copy";
const palette = ["#713B85", "#D97706", "#DC4260", "#927CA2", "#078977"];
type Row = {
  name: string;
  href?: string;
  [k: string]: string | number | undefined;
};
export default function Chart({
  rows,
  fields,
  mode = "area",
  reduce = false,
}: {
  rows: Row[];
  fields: Record<string, string>;
  mode?: "area" | "line" | "bars" | "stack" | "rank" | "donut" | "radial";
  reduce?: boolean;
}) {
  const { hindi, number } = useIndia(),
    router = useRouter(),
    id = useId().replace(/:/g, ""),
    os = useReducedMotion();
  const [direction, sort] = useState(0);
  const [hidden, set] = useState<string[]>([]);
  const keys = Object.keys(fields),
    ring = mode === "donut" || mode === "radial",
    rank = mode === "rank",
    radial = mode === "radial";
  const anim = { isAnimationActive: !reduce && !os, animationDuration: 540 };
  const tooltip = (
    <Tooltip
      contentStyle={{
        background: "var(--card)",
        color: "var(--foreground)",
        borderRadius: 14,
        border: "1px solid var(--border)",
      }}
      itemStyle={{ color: "inherit" }}
      cursor={{ fill: "#713B8515" }}
    />
  );
  const axes = (
    <>
      <CartesianGrid
        stroke="currentColor"
        opacity={0.09}
        vertical={rank}
        horizontal={!rank}
      />
      <XAxis
        type={rank ? "number" : "category"}
        dataKey={rank ? undefined : "name"}
        minTickGap={25}
        allowDecimals={false}
        tickLine={false}
        axisLine={false}
      />
      <YAxis
        width={rank ? 108 : 38}
        type={rank ? "category" : "number"}
        dataKey={rank ? "name" : undefined}
        allowDecimals={false}
        tickLine={false}
        axisLine={false}
        tickFormatter={(v) =>
          String(v).length > 15 ? String(v).slice(0, 14) + "…" : String(v)
        }
      />
      {tooltip}
    </>
  );
  if (!radial && !rows.some((r) => keys.some((k) => Number(r[k]) > 0)))
    return (
      <p className="p-6 text-secondary">
        {hindi ? "अभी कोई आँकड़ा नहीं है।" : "No recorded activity."}
      </p>
    );
  const slices: (Row & { fill: string })[] = rows.map((r, i) => ({
    ...r,
    fill: radial && i === 1 ? "#B19BBE44" : palette[i % 5],
  }));
  const go = (i: number, field?: string) => {
    const href = rows[i]?.href;
    const url =
      href && href + (mode === "stack" && field ? "&filter=" + field : "");
    if (url) {
      const path = new URL(url, location.href).pathname;
      if (
        path === location.pathname ||
        !curtain(document.body, path, () => router.push(url))
      )
        router.push(url);
    }
  };
  const props = {
    dataKey: keys[0],
    stroke: palette[0],
    name: fields[keys[0]],
    strokeWidth: 3,
    dot: rows.length === 1,
    ...anim,
  };
  return (
    <div className="min-w-0 text-xs">
      <div
        className="relative"
        style={{
          height: ring ? 176 : rank ? Math.max(154, rows.length * 33) : 221,
        }}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {ring ? (
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                innerRadius="69%"
                outerRadius="96%"
                paddingAngle={radial ? 0 : 2}
                stroke="none"
                startAngle={90}
                endAngle={-270}
                onClick={(_, i) => go(i)}
                cursor={rows.some((r) => r.href) ? "pointer" : "default"}
                {...anim}
              />
              {tooltip}
            </PieChart>
          ) : mode === "area" ? (
            <AreaChart data={rows}>
              <defs>
                <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={palette[0]} stopOpacity={0.38} />
                  <stop
                    offset="100%"
                    stopColor={palette[0]}
                    stopOpacity={0.01}
                  />
                </linearGradient>
              </defs>
              {axes}
              <Area {...props} fill={"url(#" + id + ")"} type="monotone" />
            </AreaChart>
          ) : mode === "line" ? (
            <LineChart data={rows}>
              {axes}
              <Line {...props} type="monotone" />
            </LineChart>
          ) : (
            <BarChart data={rows} layout={rank ? "vertical" : "horizontal"}>
              {axes}
              {keys.map((k, i) => (
                <Bar
                  key={k}
                  name={fields[k]}
                  dataKey={k}
                  fill={palette[i]}
                  maxBarSize={32}
                  radius={4}
                  hide={hidden.includes(k)}
                  stackId={mode === "stack" ? "expiry" : undefined}
                  onClick={(_, j) => go(j, k)}
                  cursor={rows.some((r) => r.href) ? "pointer" : "default"}
                  {...anim}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
        {ring && (
          <strong className="absolute inset-0 grid place-items-center pointer-events-none text-2xl">
            {radial
              ? number(Number(rows[0].value)) + "%"
              : number(rows.reduce((n, r) => n + Number(r.value), 0))}
          </strong>
        )}
      </div>
      {ring ? (
        <div className="flex flex-wrap gap-x-4 gap-y-2 justify-center">
          {slices.map((r) => {
            const label = (
              <>
                <span style={{ color: r.fill }}>● </span>
                {r.name} · {number(Number(r.value))}
              </>
            );
            return r.href ? (
              <CurtainLink
                className="hover:underline"
                key={r.name}
                href={r.href}
              >
                {label}
              </CurtainLink>
            ) : (
              <span key={r.name}>{label}</span>
            );
          })}
        </div>
      ) : (
        <>
          {keys.length > 1 && (
            <div className="flex justify-center gap-4">
              {keys.map((k, i) => (
                <button
                  key={k}
                  aria-pressed={!hidden.includes(k)}
                  className="aria-[pressed=false]:line-through py-2"
                  onClick={() =>
                    set(
                      hidden.includes(k) ? hidden.filter((x) => x !== k) : [k],
                    )
                  }
                >
                  <span style={{ color: palette[i] }}>● </span>
                  {fields[k]}
                </button>
              ))}
            </div>
          )}
          <details className="mt-2">
            <summary className="cursor-pointer text-secondary">
              {hindi ? "आँकड़े देखें" : "View values"}
            </summary>
            <div className="max-h-48 overflow-auto">
              <button
                onClick={() =>
                  sort(direction === 1 ? -1 : direction === -1 ? 0 : 1)
                }
              >
                {fields[keys[0]]}{" "}
                <span data-sort-arrow={direction < 0 ? "desc" : "asc"}>
                  {direction ? "↑" : "↕"}
                </span>
              </button>
              {rows
                .slice()
                .sort(
                  (a, b) =>
                    direction * (Number(a[keys[0]]) - Number(b[keys[0]])),
                )
                .map((r) => (
                  <div
                    data-order=""
                    data-flip-id={id + r.name}
                    key={r.name}
                    className="flex gap-3 justify-between py-1"
                  >
                    {r.href ? (
                      <CurtainLink href={r.href} className="underline">
                        {r.name}
                      </CurtainLink>
                    ) : (
                      r.name
                    )}
                    <span>
                      {keys
                        .map((k) => fields[k] + " " + number(Number(r[k])))
                        .join(" · ")}
                    </span>
                  </div>
                ))}
            </div>
          </details>
        </>
      )}
    </div>
  );
}
