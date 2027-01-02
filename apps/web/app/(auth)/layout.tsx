"use client";
import { themeWipe } from "@/app/transitions";
import { useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { CurtainLink as Link } from "@/app/transitions";
import { Plus, ArrowLeft, Moon, Sun } from "lucide-react";
import { useTheme } from "@pharmora/ui";
import { Language } from "@/i18n/language";
import { useCopy, useIndia } from "@/i18n/copy";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { typeTitle, useEntrance } from "../motion";
import "./access.css";

const stories: Record<string, string[]> = {
  "/login": [
    "One pharmacy. One powerful platform.",
    "Manage stock, update your website and keep your team informed.",
    "एक फ़ार्मेसी। एक शक्तिशाली प्लेटफ़ॉर्म।",
    "स्टॉक संभालें, वेबसाइट अपडेट करें और टीम को जानकारी दें।",
  ],
  "/register": [
    "Your digital pharmacy starts here.",
    "Create an account, verify your email and choose your pharmacy’s web address.",
    "आपकी डिजिटल फ़ार्मेसी की शुरुआत यहाँ से होती है।",
    "खाता बनाएँ, ईमेल की पुष्टि करें और अपनी फ़ार्मेसी का वेब पता चुनें।",
  ],
  "/forgot-password": [
    "Let's get you back on track.",
    "Enter your account email to request a password reset link.",
    "आइए, फिर से शुरुआत करें।",
    "पासवर्ड रीसेट लिंक के लिए अपने खाते का ईमेल दर्ज करें।",
  ],
  "/reset-password": [
    "A fresh start for your account.",
    "Choose a unique password you haven’t used elsewhere.",
    "आपके खाते की नई शुरुआत।",
    "ऐसा पासवर्ड चुनें जिसका इस्तेमाल किसी अन्य खाते में न किया हो।",
  ],
  "/verify-email": [
    "You're one step away.",
    "Confirm your email to finish setting up your sign-in.",
    "बस एक कदम बाकी है।",
    "साइन इन करने के लिए अपने ईमेल की पुष्टि करें।",
  ],
};
function Story({ title, copy }: { title: string; copy: string }) {
  const pathname = usePathname();
  const useHeroImage = ["/login", "/register", "/verify-email"].includes(
    pathname,
  );
  const ref = useRef<HTMLElement>(null);
  useEntrance(() => {
    const el = ref.current!,
      tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.from(
      el.querySelector(".access-photo")!,
      { scale: 1.065, duration: 4.8, ease: "power2.out" },
      0,
    )
      .from(
        el.querySelector(".access-brand")!,
        { x: -15, opacity: 0.25, duration: 0.65 },
        0.08,
      )
      .from(
        el.querySelector(".access-edge rect")!,
        { attr: { height: 0 }, duration: 0.9 },
        0,
      );
    const supporting = el.querySelector("p")!;
    const split = supporting.offsetWidth
      ? SplitText.create(supporting, {
          type: "lines",
          mask: "lines",
          tag: "span",
          autoSplit: true,
          onSplit(self) {
            return gsap.from(self.lines, {
              yPercent: 100,
              opacity: 0.2,
              duration: 0.65,
              stagger: 0.075,
              delay: 0.28,
            });
          },
        })
      : null;
    const reset = typeTitle(tl, el.querySelector<HTMLElement>(".typed-title")!);
    return () => {
      reset?.();
      split?.revert();
    };
  });
  return (
    <aside ref={ref} className="access-story">
      <Image
        className="access-photo"
        priority
        fill
        sizes="(min-width: 960px) 55vw, 100vw"
        src={useHeroImage ? "/pharmahero.png" : "/auth-pharmacy.png"}
        alt=""
      />
      <svg
        className="access-edge"
        viewBox="0 0 120 800"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <clipPath id="access-reveal">
            <rect width="120" height="800" />
          </clipPath>
        </defs>
        <g clipPath="url(#access-reveal)">
          <path
            fill="var(--brand)"
            opacity=".52"
            d="M55 0 C-75 285 205 490 22 800H120V0Z"
          />
          <path fill="var(--card)" d="M72 0 C-58 285 222 490 39 800H120V0Z" />
        </g>
      </svg>
      <Link className="access-brand" href="/">
        <Plus strokeWidth={4} size={36} />
        <strong>Pharmora</strong>
      </Link>
      <div className="access-copy">
        <h2 className="typed-title">
          <span className="sr-only">{title}</span>
          <span className="type-line" aria-hidden="true">
            <span data-original="">{title}</span>
            <span data-typing="" />
          </span>
        </h2>
        <p>{copy}</p>
      </div>
    </aside>
  );
}
export default function Layout({ children }: { children: ReactNode }) {
  const path = usePathname(),
    { hindi } = useIndia(),
    ui = useCopy(),
    { resolvedTheme, setTheme } = useTheme();
  const story = stories[path] ?? [
    "Your account security.",
    "Manage sign-in details and active sessions.",
    "आपके खाते की सुरक्षा।",
    "साइन इन विवरण और सक्रिय सत्र संभालें।",
  ];
  return (
    <div className="access">
      <Story
        key={path + String(hindi)}
        title={story[hindi ? 2 : 0]}
        copy={story[hindi ? 3 : 1]}
      />
      <main>
        <div className="access-bar">
          <Link href="/">
            <ArrowLeft size={17} />
            {hindi ? "होम पर वापस" : "Back to home"}
          </Link>
          <Language compact />
          <button
            aria-label={ui("Toggle theme")}
            data-wipe=""
            onClick={(e) =>
              themeWipe(e.currentTarget, () =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark"),
              )
            }
          >
            <Sun className="hidden dark:block" size={19} />
            <Moon className="dark:hidden" size={19} />
          </button>
        </div>
        <div className="access-form" key={path}>
          {children}
        </div>
      </main>
    </div>
  );
}
