"use client";

import { useRef } from "react";
import { Phone } from "lucide-react";
import { gsap } from "gsap";
import { useIndia } from "@/i18n/copy";
import { magnetic, useEntrance } from "../../motion";
import { enabled } from "../../effects";
import styles from "./website.module.css";

function WhatsAppMark() {
  return (
    <svg
      width="22"
      height="22"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.174.199-.347.223-.644.075-.297-.149-1.255-.463-2.39-1.476-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.496.099-.198.049-.372-.025-.521-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.67-.51-.173-.008-.371-.01-.569-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.226 1.36.194 1.871.118.571-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.173-1.413-.074-.124-.272-.198-.57-.346M12.054 21.785h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.981.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.002-5.45 4.437-9.884 9.888-9.884a9.82 9.82 0 0 1 6.988 2.898 9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.438 9.885-9.885 9.885M20.465 3.49A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.88 11.88 0 0 0 5.688 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.822 11.822 0 0 0 20.465 3.49Z"
      />
    </svg>
  );
}

// The business profile accepts Indian numbers with or without +91.
function international(value?: string) {
  const digits = value?.replace(/\D/g, "") ?? "";
  if (/^[1-9]\d{9}$/.test(digits)) return "91" + digits;
  return /^91[1-9]\d{9}$/.test(digits) ? digits : "";
}

export function ContactActions({
  phone,
  whatsapp,
}: {
  phone?: string;
  whatsapp?: string;
}) {
  const { hindi } = useIndia();
  const group = useRef<HTMLDivElement>(null);
  const business = international(phone);
  // Only the separately approved public field may enable chat.
  const chat = international(whatsapp);
  useEntrance(() => {
    const node = group.current;
    if (!node || !enabled(node)) return;
    gsap.from(node, {
      y: 10,
      duration: 0.42,
      ease: "power3.out",
      clearProps: "transform",
    });
    gsap.from(node.children, {
      opacity: 0,
      stagger: 0.075,
      duration: 0.42,
      ease: "power3.out",
      clearProps: "opacity",
    });
    if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    const clean = Array.from(node.querySelectorAll("a"), (link) =>
      magnetic(link, link, 9, 6),
    );
    return () => clean.forEach((dispose) => dispose());
  });
  if (!business && !chat) return null;
  return (
    <div className={styles.contactActions} ref={group}>
      {chat && (
        <a
          className={styles.chatAction}
          href={"https://wa.me/" + chat}
          target="_blank"
          rel="noopener noreferrer"
        >
          <WhatsAppMark />
          {hindi ? "WhatsApp पर चैट करें" : "Chat on WhatsApp"}
          <span className="sr-only">
            {hindi ? " (नए टैब में खुलेगा)" : " (opens in a new tab)"}
          </span>
        </a>
      )}
      {business && (
        <a className={styles.callAction} href={"tel:+" + business}>
          <Phone size={21} aria-hidden />
          {hindi ? "फ़ार्मेसी को कॉल करें" : "Call Pharmacy"}
        </a>
      )}
    </div>
  );
}
