"use client";
import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowLeft,
  ArrowRight,
  UserRound,
  Store,
  MapPin,
  Phone,
  Clock,
  Globe,
  ClipboardCheck,
} from "lucide-react";
import { useCopy, useIndia } from "@/i18n/copy";
import { steps, headings, hints } from "../onboarding/model";

gsap.registerPlugin(ScrollTrigger, useGSAP);
const icons = [UserRound, Store, MapPin, Phone, Clock, Globe, ClipboardCheck];
const count = steps.length + 1;
const wrap = gsap.utils.wrap(0, count);
const offset = gsap.utils.wrap(-count / 2, count / 2);

function useSamples() {
  const ui = useCopy(),
    { hindi } = useIndia();
  const name = hindi ? "गुलमोहर फार्मेसी" : "Gulmohar Pharmacy",
    city = hindi ? "लखनऊ" : "Lucknow",
    mail = "asha@example.invalid",
    phone = "98••• ••210",
    site = "pharmora.in/gulmohar",
    hours = "09:00 – 21:00";
  return [
    [
      [ui("Full name"), hindi ? "आशा राय" : "Asha Rai"],
      [ui("Email address"), mail],
      [ui("Phone number (optional)"), phone],
      [ui("Password"), "••••••••"],
      [ui("Confirm password"), "••••••••"],
    ],
    [
      [ui("Pharmacy name"), name],
      [ui("Pharmacy type"), "✓ " + ui("Retail") + "     " + ui("Hospital")],
      [
        ui("Short description"),
        hindi ? "आपके पड़ोस की फार्मेसी" : "Your neighbourhood pharmacy",
      ],
    ],
    [
      [ui("Address line 1"), hindi ? "४, लेक रोड" : "4 Lake Road"],
      [ui("Locality"), hindi ? "गुलमोहर" : "Gulmohar"],
      [ui("City") + " / " + ui("District"), city],
      [ui("State"), hindi ? "उत्तर प्रदेश" : "Uttar Pradesh"],
      [
        ui("PIN code") + " · " + ui("Country"),
        hindi ? "226001 · भारत" : "226001 · India",
      ],
    ],
    [
      [ui("Business email"), mail],
      [ui("Business phone"), phone],
      [ui("Alternate phone (optional)"), "—"],
    ],
    [
      [ui("Monday") + " – " + ui("Friday"), hours],
      [ui("Saturday"), hours],
      [ui("Sunday"), ui("Closed")],
    ],
    [
      [ui("Website"), site],
      [ui("Available"), "✓ gulmohar"],
      [ui("Plum & Lavender · Preview"), name],
      [city, hours],
    ],
    [
      [ui("Pharmacy"), name],
      [ui("Location"), city],
      [ui("Contact"), phone],
      [ui("Hours"), hours],
      [ui("Website"), site],
    ],
  ];
}

function Notes() {
  const { hindi } = useIndia();
  const lines = hindi
    ? [
        ["कम टाइप करें,", "कम क्लिक करें", "और ज़्यादा पाएँ।"],
        ["आपकी फार्मेसी,", "आपकी वेबसाइट", "एक ही जगह।"],
      ]
    : [
        ["Less typing,", "fewer clicks", "more possibilities."],
        ["Your pharmacy,", "your website", "all in one place."],
      ];
  return (
    <div className="fan-notes" aria-hidden>
      {lines.map((note, i) => (
        <div className="fan-note" key={i}>
          {note.map((line, j) => (
            <span key={j}>{line}</span>
          ))}
          <svg
            viewBox="0 0 110 62"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              pathLength="1"
              d="M6 5 C9 48 62 62 65 33 C67 15 36 27 55 45 Q74 62 104 30 M86 34 Q95 34 105 28 L101 47"
            />
          </svg>
        </div>
      ))}
    </div>
  );
}

export function Tour() {
  const ui = useCopy(),
    { hindi } = useIndia(),
    samples = useSamples();
  const titles = [ui("Create your account"), ...headings.map((t) => ui(t))];
  const names = [hindi ? "खाता" : "Account", ...steps.map((t) => ui(t))];
  const descriptions = [
    hindi
      ? "अपने ईमेल की पुष्टि करके शुरुआत करें।"
      : "Register and verify your email to begin.",
    ...hints.map((t) => ui(t)),
  ];
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const navigate = useRef<(delta: number, absolute?: boolean) => void>(
    () => {},
  );
  const suppress = useRef(false);
  useGSAP(
    () => {
      const host = root.current!,
        deck = host.querySelector<HTMLElement>(".fan-deck")!;
      const cards = Array.from(deck.querySelectorAll("button"));
      const state = { position: 0, open: 0 };
      let target = 0,
        spacing = 0,
        angle = 0;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)");
      let motion: gsap.core.Tween | undefined;
      function render() {
        cards.forEach((card, i) => {
          const d = offset(i - state.position),
            depth = Math.abs(d),
            spread = d * state.open;
          const scale = 1 - depth * 0.095;
          // Give the foreground pair extra clearance as they exchange depth.
          const clearance =
            Math.sin(Math.PI * Math.min(1, depth)) *
            Math.min(56, spacing * 0.5);
          const x = spacing * spread + Math.sign(d) * clearance * state.open,
            y = state.open * depth * depth * 11;
          card.style.transform = `translate3d(${x}px,${y}px,0) rotate(${spread * angle}deg) scale(${scale})`;
          card.style.zIndex = String(Math.round(400 - depth * 100));
          card.style.opacity = String(Math.min(1, Math.max(0, 3 - depth)));
          card.style.visibility = depth >= 3 ? "hidden" : "visible";
        });
      }
      function measure() {
        const width = deck.clientWidth;
        spacing = Math.min(width * (width < 600 ? 0.16 : 0.145), 153);
        angle = width < 600 ? 8 : width < 960 ? 11 : 14;
        render();
      }
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(deck);
      const mm = gsap.matchMedia();
      mm.add(
        {
          reduce: "(prefers-reduced-motion: reduce)",
          normal: "(prefers-reduced-motion: no-preference)",
        },
        (ctx) => {
          if (ctx.conditions?.reduce) {
            state.open = 1;
            render();
            return;
          }
          state.open = 0;
          render();
          gsap
            .timeline({
              scrollTrigger: {
                trigger: deck,
                start: "top 95%",
                end: "bottom top",
                toggleActions: "play reverse play reverse",
              },
            })
            .to(state, {
              open: 1,
              duration: 0.76,
              ease: "power3.out",
              onUpdate: render,
            })
            .from(
              ".fan-note span",
              { opacity: 0, y: 8, stagger: 0.055, duration: 0.32 },
              0.42,
            )
            .fromTo(
              ".fan-note path",
              { strokeDasharray: 1, strokeDashoffset: 1 },
              { strokeDashoffset: 0, duration: 0.52, ease: "power2.inOut" },
              0.72,
            );
        },
      );
      let drag:
        | {
            id: number;
            x: number;
            y: number;
            time: number;
            start: number;
            horizontal: boolean;
          }
        | undefined;
      function move(value: number, absolute = false) {
        drag = undefined;
        target += absolute ? offset(value - target) : value;
        setActive(wrap(target));
        motion?.kill();
        if (reduced.matches) {
          state.position = target;
          render();
          return;
        }
        motion = gsap.to(state, {
          position: target,
          duration: 0.68,
          ease: "power3.out",
          onUpdate: render,
        });
      }
      navigate.current = move;
      const events = new AbortController(),
        options = { signal: events.signal };
      deck.addEventListener(
        "pointerdown",
        (e) => {
          if (!e.isPrimary || e.button !== 0) return;
          suppress.current = false;
          drag = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            time: e.timeStamp,
            start: state.position,
            horizontal: false,
          };
        },
        options,
      );
      deck.addEventListener(
        "pointermove",
        (e) => {
          if (!drag || e.pointerId !== drag.id) return;
          const dx = drag.x - e.clientX,
            dy = drag.y - e.clientY;
          if (!drag.horizontal) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
            if (Math.abs(dy) > Math.abs(dx)) {
              drag = undefined;
              return;
            }
            deck.setPointerCapture(e.pointerId);
            drag.horizontal = suppress.current = true;
            motion?.kill();
            drag.start = state.position;
          }
          if (!reduced.matches) {
            state.position = drag.start + Math.tanh(dx / Math.max(90, spacing));
            render();
          }
        },
        options,
      );
      function finish(e: PointerEvent) {
        if (!drag || e.pointerId !== drag.id) return;
        if (drag.horizontal) {
          const dx = drag.x - e.clientX,
            velocity = dx / Math.max(1, e.timeStamp - drag.time);
          const commit =
            e.type === "pointerup" &&
            (Math.abs(dx) > Math.max(36, spacing * 0.36) ||
              (Math.abs(dx) > 16 && Math.abs(velocity) > 0.45));
          move(Math.round(drag.start) + (commit ? Math.sign(dx) : 0), true);
        }
        drag = undefined;
      }
      for (const event of [
        "pointerup",
        "pointercancel",
        "lostpointercapture",
      ] as const)
        deck.addEventListener(event, finish, options);
      return () => {
        events.abort();
        observer.disconnect();
        motion?.kill();
        mm.revert();
      };
    },
    { scope: root },
  );
  return (
    <div
      className="fan"
      ref={root}
      role="region"
      aria-label={ui("Pharmacy setup")}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          navigate.current(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <p>
        {hindi
          ? "कुछ आसान कदम। आपकी पूरी डिजिटल फार्मेसी।"
          : "A few simple steps. A complete digital pharmacy."}
      </p>
      <div className="fan-stage">
        <div className="fan-deck">
          {samples.map((rows, i) => {
            const Icon = icons[i];
            return (
              <button
                type="button"
                key={i}
                tabIndex={-1}
                aria-label={titles[i]}
                aria-current={i === active ? "step" : undefined}
                onClick={(e) => {
                  if (!e.detail || !suppress.current) navigate.current(i, true);
                }}
              >
                <span className="fan-sheet" aria-hidden>
                  <span className="fan-top">
                    <Icon size={20} />
                    {hindi ? "काल्पनिक उदाहरण" : "Fictional example"}
                    <b>0{i + 1}</b>
                  </span>
                  <strong>{titles[i]}</strong>
                  <span className="fan-fields">
                    {rows.map(([label, value]) => (
                      <span key={label}>
                        {label}
                        <b>{value}</b>
                      </span>
                    ))}
                  </span>
                  <span className="fan-progress">
                    {[1, 2, 3].map((n) => (
                      <i
                        key={n}
                        data-filled={n <= (i === 0 ? 1 : i <= 4 ? 2 : 3)}
                      />
                    ))}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <Notes />
      </div>
      <div className="fan-controls">
        <button
          type="button"
          aria-label={ui("Previous")}
          onClick={() => navigate.current(-1)}
        >
          <ArrowLeft />
        </button>
        {hindi ? "स्वाइप करें या कार्ड चुनें" : "Swipe, or tap a card"}
        <button
          type="button"
          aria-label={ui("Next")}
          onClick={() => navigate.current(1)}
        >
          <ArrowRight />
        </button>
      </div>
      <div className="fan-dots">
        {names.map((name, i) => (
          <button
            type="button"
            key={i}
            aria-label={titles[i]}
            aria-current={i === active ? "step" : undefined}
            onClick={() => navigate.current(i, true)}
          />
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true" className="fan-caption">
        <div key={active}>
          <h3>
            {ui("Step")} {active + 1} · {names[active]}
          </h3>
          <p>{descriptions[active]}</p>
        </div>
      </div>
    </div>
  );
}
