"use client";
import { useCopy } from "@/i18n/copy";

import { Plus, Moon, Sun } from "lucide-react";
import { Button, useTheme } from "@pharmora/ui";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
export default function Layout({ children }: { children: React.ReactNode }) {
  const ui = useCopy();

  const { resolvedTheme, setTheme } = useTheme(),
    reduce = useReducedMotion();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[.94fr_1.06fr]">
      <aside className="relative flex flex-col p-5 sm:p-9 lg:p-14 lg:text-white lg:bg-linear-to-br lg:from-[#10265c] lg:via-[#1e3a8a] lg:to-[#2563eb]">
        <div className="flex justify-between items-center">
          <Link href="/" className="flex gap-3 items-center">
            <Plus
              strokeWidth={4}
              className="size-10 rounded-xl bg-primary text-white p-1 lg:bg-white lg:text-blue-700"
            />
            <strong className="text-2xl tracking-tight">Pharmora</strong>
          </Link>
          <Button
            variant="ghost"
            className="lg:hover:bg-white/15"
            aria-label={ui("Toggle theme")}
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <Moon className="dark:hidden" size={20} />
            <Sun className="hidden dark:block" size={20} />
          </Button>
        </div>
        <div className="hidden lg:block my-auto">
          <svg
            className="max-w-lg mx-auto w-full"
            viewBox="0 0 500 340"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="glass" x2="1" y2="1">
                <stop stopColor="white" />
                <stop offset="1" stopColor="#93c5fd" />
              </linearGradient>
            </defs>
            {[105, 135, 165].map((r) => (
              <circle
                key={r}
                cx="250"
                cy="170"
                r={r}
                fill="none"
                stroke="#93c5fd"
                opacity=".3"
              />
            ))}
            <g transform="rotate(-10 250 170)">
              <rect
                x="175"
                y="68"
                width="150"
                height="210"
                rx="46"
                fill="url(#glass)"
              />
              <rect
                x="185"
                y="48"
                width="130"
                height="44"
                rx="12"
                fill="#60a5fa"
              />
              <rect
                x="175"
                y="123"
                width="150"
                height="118"
                rx="12"
                fill="#2563eb"
              />
              <path
                d="M250 154v56m-28-28h56"
                stroke="white"
                strokeWidth="19"
                strokeLinecap="round"
              />
            </g>
            <g transform="translate(288 246) rotate(-35)">
              <rect width="121" height="50" rx="25" fill="url(#glass)" />
              <path d="M60 0H25a25 25 0 0 0 0 50H60Z" fill="#60a5fa" />
            </g>
            <path
              d="M53 192h44l14-29 19 54 15-25h55"
              stroke="white"
              opacity=".8"
              strokeWidth="5"
              fill="none"
              strokeLinejoin="round"
            />
          </svg>
          <h2 className="text-4xl xl:text-5xl tracking-tight font-bold leading-tight">
            {ui("The Digital Era")}
            <br />
            {ui("of Pharmacy.")}
          </h2>
        </div>
      </aside>
      <main className="flex items-center justify-center px-5 py-8 sm:px-10 min-w-0">
        <motion.div
          initial={false}
          animate={reduce ? {} : { opacity: [0.7, 1], y: [6, 0] }}
          className="w-full max-w-md min-w-0"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
