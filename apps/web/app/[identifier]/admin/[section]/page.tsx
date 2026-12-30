import { getCopy } from "@/i18n/server";
import { CurtainLink as Link } from "@/app/transitions";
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
  const ui = await getCopy();
  return (
    <Card className="mx-auto max-w-2xl mt-8 p-6 sm:p-12">
      <item.icon className="size-14 p-3 rounded-2xl bg-muted mb-6" />
      <span className="text-secondary font-semibold">{ui("Coming soon")}</span>
      <h1 className="text-2xl font-bold my-3">{ui(item.label)}</h1>

      <div className="p-5 my-6 rounded-xl bg-muted">
        <strong>{ui("Planned capabilities")}</strong>
        <p className="mt-2">{ui(item.plan)}</p>
      </div>
      <Button asChild>
        <Link href={"/" + identifier + "/admin"}>
          {ui("Back to Dashboard")}
        </Link>
      </Button>
    </Card>
  );
}
