"use client";
import { useParams } from "next/navigation";
import { Console } from "./console";
import { pages } from "./model";
export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { identifier, section = [] } = useParams<{
    identifier: string;
    section?: string[];
  }>();
  const page = pages.find((p) => p.path === (section[0] ?? ""));
  if (!page || section.length > 1 || !/^[1-9]\d{5}$/.test(identifier))
    return children;
  return (
    <>
      <Console key={identifier} code={identifier} section={page.path} />
      {children}
    </>
  );
}
