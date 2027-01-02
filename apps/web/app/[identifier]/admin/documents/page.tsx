"use client";
import { useCopy } from "@/i18n/copy";
import { CurtainLink as Link } from "@/app/transitions";
import { useOwner } from "../controls";
import { FileBadge, Stethoscope, ImageIcon } from "lucide-react";
export default function Documents() {
  const { base } = useOwner(),
    ui = useCopy();
  return (
    <div className="desk">
      <h1>{ui("Photos & Documents")}</h1>
      {(
        [
          ["licences?add=1", "Drug Licences", FileBadge],
          ["pharmacists?add=1", "Pharmacists", Stethoscope],
          ["profile#logo", "Pharmacy logo", ImageIcon],
        ] as const
      ).map(([href, label, Icon]) => (
        <Link
          className="surface cluster hover:ring-2 ring-primary"
          key={href}
          href={base + "/" + href}
        >
          <Icon />
          <strong>{ui(label)} ↗</strong>
        </Link>
      ))}
    </div>
  );
}
