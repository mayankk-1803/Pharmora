"use client";
import { useLocale } from "next-intl";
import { CircleAlert } from "lucide-react";
import { useCopy } from "@/i18n/copy";

import { Button, Container } from "@pharmora/ui";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const ui = useCopy(),
    hi = useLocale() === "hi";

  return (
    <Container className="py-24">
      <CircleAlert aria-hidden className="mb-4 text-[var(--error)]" size={32} />
      <h1 role="alert" className="mb-6 text-2xl">
        {ui("Unable to load Pharmora")}
      </h1>
      <p className="mb-5">
        {hi
          ? "पेज लोड नहीं हुआ। इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।"
          : "This page couldn’t load. Check your connection and try again."}
      </p>
      <Button onClick={reset}>{ui("Try again")}</Button>
    </Container>
  );
}
