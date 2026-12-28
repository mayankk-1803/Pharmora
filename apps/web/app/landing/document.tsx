import { Brand } from "./interactions";
import Link from "next/link";
export default function DocumentPage({
  title,
  items,
}: {
  title: string;
  items: string[][];
}) {
  return (
    <main className="max-w-3xl min-h-screen mx-auto px-6 py-14">
      <Brand />
      <h1 className="mt-12 text-4xl font-bold">{title}</h1>
      <p className="my-7 rounded-xl p-5 bg-muted">
        Preliminary product documentation. Draft requiring business and legal
        review before public production deployment.
      </p>
      {items.map(([heading, body]) => (
        <section key={heading} className="my-8">
          <h2 className="font-bold text-xl mb-2">{heading}</h2>
          <p className="text-secondary leading-7">{body}</p>
        </section>
      ))}
      <Link href="/" className="underline">
        Back to Pharmora
      </Link>
    </main>
  );
}
