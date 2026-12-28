import { Skeleton, Container } from "@pharmora/ui";
export default function Loading() {
  return (
    <Container>
      <Skeleton className="h-64 my-20" />
    </Container>
  );
}
