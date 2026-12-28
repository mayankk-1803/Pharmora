"use client";
import { Button, Container } from "@pharmora/ui";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Container className="py-24">
      <h1 className="mb-6 text-2xl">Unable to load Pharmora</h1>
      <Button onClick={reset}>Try again</Button>
    </Container>
  );
}
