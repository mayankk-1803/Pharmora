"use client";

import { ImagePlaceholder } from "@/app/loading-layout";
import Image from "next/image";
import { useState } from "react";
import { Pill, FileText, Users } from "lucide-react";
import { useIndia } from "@/i18n/copy";
import styles from "./website.module.css";

export const directories = ["medicines", "licence", "pharmacist"] as const;
type Page = (typeof directories)[number];
const defaults = {
  medicines: { src: "/medicine.png", width: 983, height: 864, icon: Pill },
  licence: {
    src: "/druglicense.png",
    width: 1152,
    height: 864,
    icon: FileText,
  },
  pharmacist: { src: "/pharmacist.png", width: 864, height: 977, icon: Users },
};

export function DirectoryVisual({
  page,
  approved,
  hero = false,
}: {
  page: Page;
  approved?: string;
  hero?: boolean;
}) {
  const { hindi } = useIndia();
  const [failed, setFailed] = useState<string>();
  const [missing, setMissing] = useState(false);
  const fallback = defaults[page];
  const custom = approved && approved !== failed ? approved : undefined;
  const [loaded, ready] = useState<string>();
  const Icon = fallback.icon;
  if (!custom && missing)
    return <Icon aria-hidden size={hero ? 96 : 70} strokeWidth={1.25} />;
  const label = hindi ? "केवल उदाहरण" : "Illustration";
  return (
    <>
      {loaded !== (custom || fallback.src) && <ImagePlaceholder />}
      <Image
        onLoad={() => ready(custom || fallback.src)}
        key={custom ? "approved" : fallback.src}
        unoptimized={!!custom}
        src={custom || fallback.src}
        alt=""
        width={custom ? 640 : fallback.width}
        height={custom ? 480 : fallback.height}
        sizes={
          hero
            ? "(max-width: 680px) 92vw, (max-width: 1280px) 44vw, 550px"
            : "(max-width: 640px) 30vw, (max-width: 1280px) 32vw, 400px"
        }
        loading={hero ? "eager" : "lazy"}
        onError={() => (custom ? setFailed(custom) : setMissing(true))}
      />
      {!custom && (
        <small className={styles.illustration}>
          {hero
            ? hindi
              ? "केवल उदाहरण के लिए"
              : "For illustration only"
            : label}
        </small>
      )}
    </>
  );
}
