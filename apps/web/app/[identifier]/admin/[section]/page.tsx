import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Button } from "@pharmora/ui";
import { sections } from "../sections";
export default async function Placeholder({
  params,
}: {
  params: Promise<{ identifier: string; section: string }>;
}) {
  const { identifier, section } = await params;
  const item = sections.find((s) => s.path === section);
  if (!item) notFound();
  const [intro, plan] = item.plan.split(". ");
  return (
    <Card className="mx-auto max-w-2xl mt-8 p-6 sm:p-12">
      <item.icon className="size-14 p-3 rounded-2xl bg-muted mb-6" />
      <span className="text-secondary font-semibold">Coming soon</span>
      <h1 className="text-2xl font-bold my-3">{item.label}</h1>
      <p>{intro}.</p>
      <div className="p-5 my-6 rounded-xl bg-muted">
        <strong>Planned capabilities</strong>
        <p className="mt-2">{plan}</p>
      </div>
      <Button asChild>
        <Link href={"/" + identifier + "/admin"}>Back to Dashboard</Link>
      </Button>
    </Card>
  );
}
