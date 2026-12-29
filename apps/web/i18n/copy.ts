import { useLocale, useTranslations } from "next-intl";

import { lookup } from "./lookup";
import { useCallback } from "react";
export function useCopy() {
  const t = useTranslations(),
    locale = useLocale();
  return useCallback(
    function ui<T>(source: T): T extends string ? string : T {
      const output =
        typeof source === "string" && locale === "hi"
          ? lookup(source, (key) => t.raw(key) as string)
          : source;
      return output as T extends string ? string : T;
    },
    [locale, t],
  );
}
export function useIndia(preference?:{timezone:string;date:"short"|"medium"|"long";clock:string}|null) {
  const locale = useLocale() === "hi" ? "hi-IN" : "en-IN";
  const zone = preference?.timezone??"Asia/Kolkata";
  return {
    hindi: locale === "hi-IN",
    stamp: (input?: string | null) =>
      input
        ? new Intl.DateTimeFormat(locale, {
            dateStyle: preference?.date??"medium",
            timeStyle: "short",...(preference?{hour12:preference.clock==="12"}:{}),
            timeZone: zone,
          }).format(new Date(input))
        : null,
    date: (
      input: string | Date,
      options: Intl.DateTimeFormatOptions = {
        dateStyle: preference?.date??"medium",
        timeStyle: "short",...(preference?{hour12:preference.clock==="12"}:{}),
      },
    ) =>
      new Intl.DateTimeFormat(locale, { ...options, timeZone: zone }).format(
        new Date(input),
      ),
    day: (input?: string | null) =>
      input && /^\d{4}-\d\d-\d\d$/.test(input)
        ? new Intl.DateTimeFormat(locale, {
            dateStyle: preference?.date??"medium",
            timeZone:"Asia/Kolkata",
          }).format(new Date(input))
        : input,
    clock: (input: string) =>
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(input)
        ? input
        : new Intl.DateTimeFormat(locale, {
            hour: "numeric",
            minute: "2-digit",...(preference?{hour12:preference.clock==="12"}:{}),
            timeZone:"Asia/Kolkata",
          }).format(new Date("2000-01-01T" + input + ":00+05:30")),
    number: (n: number) => new Intl.NumberFormat(locale).format(n),
    currency: (paise?: number | null) =>
      paise == null
        ? "—"
        : new Intl.NumberFormat(locale, {
            style: "currency",
            currency: "INR",
          }).format(paise / 100),
    relative: (input: string, now: number) => {
      const minutes = Math.round((Date.parse(input) - now) / 60000);
      const fmt = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
      return Math.abs(minutes) < 60
        ? fmt.format(minutes, "minute")
        : Math.abs(minutes) < 1440
          ? fmt.format(Math.round(minutes / 60), "hour")
          : fmt.format(Math.round(minutes / 1440), "day");
    },
  };
}
