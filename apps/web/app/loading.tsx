import { Skeleton, Container } from "@pharmora/ui";
export default function Loading() {
  return (
    <Container>
      <div data-route-loading="" role="status" className="grid gap-5 py-12">
        <span className="sr-only">Loading / लोड हो रहा है</span>
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-28" />
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    </Container>
  );
}
