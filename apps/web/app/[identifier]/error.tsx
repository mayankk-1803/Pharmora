"use client";
import { useLocale } from "next-intl";
import { CircleAlert } from "lucide-react";
import { useCopy } from "@/i18n/copy";

import { Button } from "@pharmora/ui";
export default function SiteError({ reset }: { reset: () => void }) {
  const ui = useCopy(),
    hi = useLocale() === "hi";

  return (
    <div role="alert" className="mx-auto max-w-lg p-6 my-16">
      <CircleAlert aria-hidden className="mb-4 text-[var(--error)]" size={32} />
      <h1 role="alert" className="text-2xl font-bold mb-5">
        {ui("Unable to load this page")}
      </h1>
      <p className="mb-5">
        {hi
          ? "पेज लोड नहीं हुआ। इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।"
          : "This page couldn’t load. Check your connection and try again."}
      </p>
      <Button onClick={reset}>{ui("Try again")}</Button>
    </div>
  );
}
