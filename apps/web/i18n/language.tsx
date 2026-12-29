"use client";
import { AppStatus } from "../pwa/status";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
export function Language({ compact = false }: { compact?: boolean } = {}) {
  const locale = useLocale(),
    router = useRouter(),
    [pending, start] = useTransition();
  return (
    <nav
      data-language=""
      aria-label={locale === "hi" ? "भाषा चुनें" : "Choose language"}
      className={
        compact
          ? "inline-flex shrink-0 text-sm"
          : "language-bar flex flex-wrap items-center justify-end px-4 bg-card border-b text-sm"
      }
    >
      {!compact && <AppStatus />}
      {(["en", "hi"] as const).map((code, i) => (
        <span
          data-language-choice=""
          key={code}
          hidden={compact && locale === code}
        >
          {!compact && i !== 0 && (
            <span aria-hidden="true" className="text-secondary">
              {" "}
              |{" "}
            </span>
          )}
          <button
            type="button"
            lang={code}
            aria-pressed={locale === code}
            disabled={pending}
            className="min-h-11 px-3 rounded-lg hover:bg-muted aria-pressed:font-bold aria-pressed:underline underline-offset-4"
            onClick={() => {
              if (code === locale) return;
              document.cookie =
                "pharmora-language=" +
                code +
                "; Path=/; Max-Age=31536000; SameSite=Lax" +
                (location.protocol === "https:" ? "; Secure" : "");
              start(() => router.refresh());
            }}
          >
            {code === "en" ? (compact ? "EN" : "English") : "हिंदी"}
          </button>
        </span>
      ))}
    </nav>
  );
}
