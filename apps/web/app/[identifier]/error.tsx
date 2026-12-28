"use client";
import { Button } from "@pharmora/ui";
export default function SiteError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-lg p-6 my-16">
      <h1 className="text-2xl font-bold mb-5">Unable to load this page</h1>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
