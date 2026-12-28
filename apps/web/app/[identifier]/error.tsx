"use client";
import { useCopy } from "@/i18n/copy";

import { Button } from "@pharmora/ui";
export default function SiteError({ reset }: { reset: () => void }) {
  const ui = useCopy();

  return (
    <div role="alert" className="mx-auto max-w-lg p-6 my-16">
      <h1 className="text-2xl font-bold mb-5">
        {ui("Unable to load this page")}
      </h1>
      <Button onClick={reset}>{ui("Try again")}</Button>
    </div>
  );
}
