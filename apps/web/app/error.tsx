"use client";
import { useCopy } from "@/i18n/copy";

import { Button, Container } from "@pharmora/ui";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const ui = useCopy();

  return (
    <Container className="py-24">
      <h1 className="mb-6 text-2xl">{ui("Unable to load Pharmora")}</h1>
      <Button onClick={reset}>{ui("Try again")}</Button>
    </Container>
  );
}
