"use client";
import { useState, useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Activity,
  RefreshCw,
  Moon,
  Sun,
  Plus,
  Layers,
  Info,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Container,
  Dialog,
  Tooltip,
  useTheme,
} from "@pharmora/ui";
import type { HealthResponse } from "@pharmora/types";
async function probe() {
  try {
    const r = await fetch(process.env.NEXT_PUBLIC_API_BASE_URL + "/health", {
      cache: "no-store",
      signal: AbortSignal.timeout(8500),
    });
    if (!r.ok) return false;
    const data: HealthResponse = await r.json();
    return data.status === "ok";
  } catch {
    return false;
  }
}
export default function Home() {
  const { resolvedTheme, setTheme } = useTheme();
  const reduce = useReducedMotion();
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    void probe().then((ok) => {
      if (active) setReady(ok);
    });
    return () => {
      active = false;
    };
  }, []);
  return (
    <Container className="min-h-dvh flex flex-col">
      <header className="flex items-center justify-between py-7">
        <strong className="inline-flex items-center gap-3 text-2xl tracking-tight">
          <Plus
            aria-hidden
            className="bg-primary text-white rounded-xl p-1 size-10"
            strokeWidth={4}
          />
          Pharmora
        </strong>
        <div className="flex items-center gap-3">
          <Badge className="hidden sm:flex border text-secondary">
            Development
          </Badge>
          <Tooltip label="Toggle theme">
            <Button
              variant="ghost"
              aria-label="Toggle theme"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              <Moon className="dark:hidden" size={20} />
              <Sun className="hidden dark:block" size={20} />
            </Button>
          </Tooltip>
        </div>
      </header>
      <main className="my-auto py-8">
        <motion.div
          initial={false}
          animate={reduce ? {} : { opacity: [0.6, 1], y: [8, 0] }}
          transition={{ duration: 0.4 }}
          className="grid md:grid-cols-[1.25fr_1fr] items-center"
        >
          <div>
            <p className="flex items-center gap-2 uppercase tracking-[.16em] font-mono text-xs font-bold text-blue-700 dark:text-blue-300">
              <Layers size={17} />
              Module 01 · Foundation
            </p>
            <h1 className="text-[clamp(3rem,6.5vw,5.4rem)] leading-[1.09] font-extrabold tracking-[-.06em] my-6">
              Welcome to
              <br />
              <span className="text-primary dark:text-blue-400">Pharmora.</span>
            </h1>
            <p className="text-secondary text-xl sm:text-2xl tracking-tight">
              The Digital Era of Pharmacy.
            </p>
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 440 360"
            className="w-full max-h-52 md:max-h-96"
          >
            <defs>
              <linearGradient id="glass" x2="1" y2="1">
                <stop stopColor="#bae6ff" />
                <stop offset="1" stopColor="#60a5fa" />
              </linearGradient>
              <linearGradient id="blue" x2="1" y2="1">
                <stop stopColor="#60a5fa" />
                <stop offset=".65" stopColor="#2563eb" />
                <stop offset="1" stopColor="#1e3a8a" />
              </linearGradient>
              <path
                id="tile"
                d="M198 45Q220 33 242 45L391 124Q415 137 391 151L242 231Q220 243 198 231L49 151Q25 137 49 124Z"
              />
            </defs>
            {[88, 50, 12].map((y, i) => (
              <g key={y} transform={"translate(0 " + y + ")"}>
                <use
                  href="#tile"
                  y="10"
                  fill="url(#blue)"
                  opacity={i === 2 ? 1 : 0.45}
                />
                <use
                  href="#tile"
                  fill={i === 2 ? "url(#blue)" : "url(#glass)"}
                  stroke="#c7e5ff"
                  strokeWidth="2"
                />
              </g>
            ))}
            <path
              transform="matrix(1 .54 -1 .54 220 146)"
              d="M-21 -69H21V-21H69V21H21V69H-21V21H-69V-21H-21Z"
              fill="white"
              stroke="white"
              strokeWidth="9"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>
        <Card className="mt-8 sm:mt-14 flex flex-wrap items-center gap-5 p-6 sm:p-8">
          <Activity className="bg-muted text-blue-600 dark:text-blue-300 rounded-2xl size-14 p-3.5" />
          <div className="flex-1 min-w-36">
            <h2 className="flex items-center gap-2 font-bold text-lg">
              System health
              <Dialog
                title="System health"
                trigger={
                  <button
                    aria-label="About system health"
                    className="text-secondary cursor-pointer"
                  >
                    <Info size={16} />
                  </button>
                }
              >
                Each check asks the API to ping MongoDB and Redis. Both must
                respond for the system to be ready.
              </Dialog>
            </h2>
            <p
              role="status"
              className="text-secondary text-sm flex items-center gap-2 mt-1"
            >
              <span
                className={
                  "size-2 rounded-full " +
                  (ready === null
                    ? "bg-slate-400"
                    : ready
                      ? "bg-emerald-500"
                      : "bg-amber-500")
                }
              />
              {ready === null
                ? "Checking services…"
                : ready
                  ? "All services ready"
                  : "Services unavailable"}
            </p>
          </div>
          <Button
            className="w-full sm:w-auto"
            disabled={ready === null}
            onClick={async () => {
              setReady(null);
              setReady(await probe());
            }}
          >
            <RefreshCw
              size={16}
              className={ready === null ? "animate-spin" : ""}
            />
            Check again
          </Button>
        </Card>
      </main>
      <footer className="py-7 flex justify-between text-xs text-secondary">
        <span>Pharmora · Development</span>
        <code>/api/v1/health</code>
      </footer>
    </Container>
  );
}
