import { notFound } from "next/navigation";
import Admin from "./welcome";
export const metadata = {
  title: "Pharmacy administration",
  robots: { index: false, follow: false },
};
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ identifier: string }>;
}) {
  const { identifier } = await params;
  if (!/^[1-9]\d{5}$/.test(identifier)) notFound();
  return (
    <Admin key={identifier} code={identifier}>
      {children}
    </Admin>
  );
}
