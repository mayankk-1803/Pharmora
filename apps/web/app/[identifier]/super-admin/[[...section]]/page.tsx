import { notFound } from "next/navigation";
import { Console } from "../console";
import { pages } from "../model";
export const metadata = {
  title: "Pharmora · Platform",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ identifier: string; section?: string[] }>;
}) {
  const { identifier, section = [] } = await params;
  const page = pages.find((p) => p.path === (section[0] ?? ""));
  if (!page || section.length > 1 || !/^[1-9]\d{5}$/.test(identifier))
    notFound();
  return (
    <Console
      code={identifier}
      section={page.path}
      key={identifier + page.path}
    />
  );
}
