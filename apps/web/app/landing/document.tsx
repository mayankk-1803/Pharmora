import { useCopy } from "@/i18n/copy";
import { Brand } from "./interactions";
import { CurtainLink as Link } from "@/app/transitions";
export default function DocumentPage({
  title,
  items,
}: {
  title: string;
  items: string[][];
}) {
  const ui = useCopy();

  return (
    <main className="max-w-3xl min-h-screen mx-auto px-6 py-14">
      <Brand />
      <h1 className="mt-12 text-4xl font-bold">{ui(title)}</h1>
      <p className="my-7 rounded-xl p-5 bg-muted">
        {ui(
          "Preliminary product documentation. Draft requiring business and legal review before public production deployment.",
        )}
      </p>
      {items.map(([heading, body]) => (
        <section key={heading} className="my-8">
          <h2 className="font-bold text-xl mb-2">{ui(heading)}</h2>
          <p className="text-secondary leading-7">{ui(body)}</p>
        </section>
      ))}
      <Link href="/" className="underline">
        {ui("Back to Pharmora")}
      </Link>
    </main>
  );
}
