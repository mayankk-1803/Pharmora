"use client";
import type { ComponentProps, ReactNode } from "react";
import { Slot } from "@radix-ui/react-slot";
import * as D from "@radix-ui/react-dialog";
import * as T from "@radix-ui/react-tooltip";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { cva } from "class-variance-authority";
export { ThemeProvider, useTheme } from "next-themes";
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-sm transition cursor-pointer disabled:opacity-60 disabled:cursor-wait",
  {
    variants: {
      variant: {
        default:
          "px-5 py-3 bg-primary text-white hover:bg-primary-hover shadow-sm",
        ghost: "p-3 hover:bg-muted",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  className,
  variant,
  asChild,
  ...props
}: ComponentProps<"button"> & {
  variant?: "default" | "ghost";
  asChild?: boolean;
}) {
  const Root = asChild ? Slot : "button";
  return <Root className={cn(button({ variant }), className)} {...props} />;
}
export function Input({ className, ...p }: ComponentProps<"input">) {
  return (
    <input
      className={cn("rounded-xl border bg-card p-3 w-full", className)}
      {...p}
    />
  );
}
export function Card({ className, ...p }: ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "rounded-[var(--radius)] border bg-card shadow-[var(--shadow)]",
        className,
      )}
      {...p}
    />
  );
}
export function Badge({ className, ...p }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs font-semibold",
        className,
      )}
      {...p}
    />
  );
}
export function Skeleton({ className, ...p }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      data-route-loading=""
      className={cn("animate-pulse bg-muted rounded-xl", className)}
      {...p}
    />
  );
}
export function Container({ className, ...p }: ComponentProps<"div">) {
  return (
    <div
      className={cn("mx-auto w-full max-w-6xl px-5 sm:px-10", className)}
      {...p}
    />
  );
}
export function Dialog({
  trigger,
  title,
  children,
}: {
  trigger: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <D.Root>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 bg-black/40" />
        <D.Content className="fixed top-1/2 left-1/2 -translate-1/2 rounded-xl bg-card p-6 w-[min(90vw,28rem)]">
          <D.Title className="font-bold">{title}</D.Title>
          <D.Description className="my-4">{children}</D.Description>
          <D.Close asChild>
            <Button>Close</Button>
          </D.Close>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <T.Provider>
      <T.Root>
        <T.Trigger asChild>{children}</T.Trigger>
        <T.Portal>
          <T.Content
            sideOffset={6}
            className="rounded-md bg-foreground text-background px-3 py-2 text-xs"
          >
            {label}
          </T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  );
}
