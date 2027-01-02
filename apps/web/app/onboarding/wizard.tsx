"use client";
import { AnimatedButton, useSuccess } from "../action-motion";
import { captureSuccess } from "@/app/burst";

import { captureTab, CurtainLink, redirectAfterAction } from "../transitions";
import { RevealText } from "../motion";
import { useLocale } from "next-intl";
import { useCopy } from "@/i18n/copy";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Cloud } from "lucide-react";
import { Button, Card } from "@pharmora/ui";
import { api, type Profile } from "../(auth)/client";
import { Private } from "../private";
import {
  steps,
  initial,
  hints,
  headings,
  errors,
  type Data,
  type Draft,
} from "./model";
import { Fields } from "./fields";
export default function Wizard() {
  return (
    <Private<Draft> path="onboarding/draft" setup>
      {(draft, p) => <Setup draft={draft} p={p} />}
    </Private>
  );
}
import { message } from "@/app/errors";
const snapshot = (currentStep: number, formData: Data) =>
  JSON.stringify({ currentStep, formData });
function Setup({ draft, p }: { draft: Draft; p: Profile }) {
  const ui = useCopy();
  const hi = useLocale() === "hi";
  const tick = useSuccess(),
    [posting, post] = useState("");
  const [assisted, assist] = useState(false);

  const [d, set] = useState<Data>(() => ({
    ...initial,
    ...draft.formData,
    openingHours: initial.openingHours.map(
      (h) =>
        draft.formData.openingHours?.find((item) => item.day === h.day) ?? h,
    ),
  }));
  const [direction, slide] = useState(1);
  const [step, go] = useState(draft.currentStep >= 5 ? 5 : 1),
    [issues, show] = useState<Record<string, string>>({}),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [status, report] = useState(draft.version ? "Saved" : "New draft"),
    [confirmed, confirm] = useState(false),
    [done, finish] = useState(""),
    [proposal, offer] = useState({ slug: "", label: "" });
  const version = useRef(draft.version),
    queue = useRef(Promise.resolve()),
    heading = useRef<HTMLHeadingElement>(null),
    reduce = useReducedMotion();
  const saved = useRef(snapshot(step, d));
  const [persisted, mark] = useState(() => snapshot(step, d));
  const save = useCallback(
    function save(currentStep: number, formData: Data, force = false) {
      const value = snapshot(currentStep, formData);
      const job = queue.current.then(async () => {
        if (saved.current === value && (!force || version.current)) return;
        report(ui("Saving…"));
        try {
          const result: Draft = await api(
            "onboarding/draft",
            "PATCH",
            { currentStep, formData, version: version.current },
            true,
            p.id,
          );
          version.current = result.version;
          saved.current = value;
          mark(value);
          report(ui("Saved"));
          fail("");
        } catch (e) {
          report(ui("Unsaved"));
          fail(message(e));
          throw e;
        }
      });
      queue.current = job.catch(() => {});
      return job;
    },
    [p.id, ui],
  );
  useEffect(() => {
    if (busy || done || persisted === snapshot(step, d)) return;
    const timer = setTimeout(() => {
      void save(step, d).catch(() => {});
    }, 850);
    return () => clearTimeout(timer);
  }, [step, d, busy, done, persisted, save]);
  const { name, locality, city, slug } = d;
  useEffect(() => {
    if (step !== 5) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const r = await api(
          "onboarding/slug-availability",
          "POST",
          { name, locality, city, slug },
          true,
          p.id,
        );
        if (!live) return;
        if (!slug) set((prev) => ({ ...prev, slug: r.slug }));
        offer({
          slug: r.slug,
          label: r.available
            ? "Available"
            : "Already taken. Try another address.",
        });
      } catch {
        if (live)
          offer({
            slug,
            label:
              "Unable to confirm. Check the slug or try a different address.",
          });
      }
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [step, name, locality, city, slug, p.id]);
  const availability =
    proposal.slug === slug && proposal.label
      ? proposal.label
      : "Checking availability…";
  useEffect(() => {
    if (done) {
      const timer = setTimeout(
        () => redirectAfterAction(document.body, done),
        1200,
      );
      return () => clearTimeout(timer);
    }
  }, [done]);
  async function move(
    next: number,
    action: "next" | "edit" | "leave" | "finish",
  ) {
    if (busy) return;
    if (action === "next" || action === "finish") {
      for (let n = 1; n <= (step === 1 ? 4 : 5); n++) {
        const invalid = errors(n, d);
        if (Object.keys(invalid).length) {
          slide(n < step ? -1 : 1);
          go(n >= 5 ? 5 : 1);
          show(invalid);
          heading.current?.focus();
          return;
        }
      }
      if (step === 5 && availability !== "Available") {
        show({ slug: availability });
        return;
      }
    }
    post(action);
    const navigateStep = captureTab();
    lock(true);
    fail("");
    try {
      await save(next, d, true);
      if (action === "leave") {
        await api("logout", "POST", undefined, true, p.id);
        await tick.complete();
        redirectAfterAction(document.querySelector("[data-leave]"), "/login");
        return;
      }
      if (action === "finish") {
        const result = await api(
          "onboarding/complete",
          "POST",
          { version: version.current, confirmed },
          true,
          p.id,
        );
        if (!/^[1-9]\d{5}$/.test(result.adminCode))
          throw Error("Reload to confirm setup.");
        await tick.complete();
        captureSuccess(document.querySelector("[data-pop=setup]"))(
          "celebration",
        );
        finish("/" + result.adminCode + "/admin" + (assisted ? "#help" : ""));
        return;
      }
      navigateStep("onboarding:" + next, () => {
        confirm(false);
        slide(next < step ? -1 : 1);
        go(next);
        show({});
        heading.current?.focus();
        window.scrollTo(0, 0);
      });
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  if (done)
    return (
      <Card className="text-center p-12">
        <div
          aria-hidden
          className="mx-auto mb-4 max-w-48 rounded-xl border p-2"
        >
          {[1, 2, 3, 4].map((n) => (
            <motion.div
              key={n}
              className={
                "my-1 rounded bg-plum-300 " + (n === 2 ? "h-8" : "h-2")
              }
              initial={reduce ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: n * 0.12 }}
            />
          ))}
        </div>

        <h1 className="font-bold text-2xl my-4">
          <RevealText>{ui("Pharmacy created")}</RevealText>
        </h1>
        <p>{ui("Your website remains a draft.")}</p>
        <CurtainLink href={done} className="block mt-4 underline">
          {ui("Open pharmacy administration")}
        </CurtainLink>
      </Card>
    );
  return (
    <>
      <div className="flex justify-between items-center gap-2 mb-6">
        <strong className="text-lg">{ui("Pharmacy setup")}</strong>
        <span
          role="status"
          aria-busy={!busy && status === ui("Saving…")}
          data-saved={persisted === snapshot(step, d)}
          className="text-secondary text-sm flex items-center gap-2"
        >
          {status === ui("Saving…") ? (
            <Cloud size={17} className="motion-safe:animate-spin" />
          ) : persisted === snapshot(step, d) && status === ui("Saved") ? (
            <Check size={17} />
          ) : (
            <Cloud size={17} />
          )}
          {ui(
            status === ui("Saving…") || persisted === snapshot(step, d)
              ? status
              : "Unsaved",
          )}
        </span>
      </div>
      <ol className="hidden md:flex items-center mb-8">
        {["Create your account", steps[0], "Preview website"].map(
          (title, i) => (
            <li
              key={title}
              className="flex-1 flex items-center gap-2"
              aria-current={i === (step === 1 ? 1 : 2) ? "step" : undefined}
            >
              {i < (step === 1 ? 1 : 2) ? <Check size={16} /> : i + 1}{" "}
              {ui(title)}
            </li>
          ),
        )}
      </ol>
      <p className="md:hidden mb-4">
        {ui("Step")} {step === 1 ? 2 : 3} / 3
      </p>
      <Card className="p-5 sm:p-9">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl sm:text-3xl font-bold tracking-tight focus:outline-none"
        >
          <RevealText>{ui(headings[step - 1])}</RevealText>
        </h1>
        <p className="text-secondary mt-2 mb-7 text-sm">
          {ui(hints[step - 1])}{" "}
          {step === 1 &&
            (hi
              ? "वैकल्पिक लिखे फ़ील्ड छोड़ सकते हैं।"
              : "All fields are required unless marked optional.")}
        </p>
        <fieldset className="mb-5 grid gap-2">
          <legend className="font-semibold">{hi ? "सेटअप" : "Setup"}</legend>
          {[false, true].map((v) => (
            <label className="py-2" key={String(v)}>
              <input
                type="radio"
                name="help"
                checked={assisted === v}
                onChange={() => assist(v)}
              />{" "}
              {v
                ? hi
                  ? "मुझे मदद चाहिए। फ़ार्मेसी बनाने के बाद सहायता खोलें।"
                  : "I need help. Open support after creating my pharmacy."
                : hi
                  ? "मैं खुद सेटअप करूँगा"
                  : "I will set it up myself"}
            </label>
          ))}
        </fieldset>
        <form
          data-setup=""
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void (step === 5 ? move(6, "finish") : move(5, "next"));
          }}
        >
          <fieldset disabled={busy} className="min-w-0">
            <motion.div
              key={step}
              initial={reduce ? false : { opacity: 0, x: direction * 18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              {(step === 1 ? [1, 2, 3, 4] : [5, 6]).map((n) => (
                <section key={n} className="space-y-4">
                  {n !== step && (
                    <h2 className="font-semibold text-lg">
                      {ui(headings[n - 1])}
                    </h2>
                  )}
                  {n === 3 && p.phoneNumber && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        set({ ...d, businessPhone: p.phoneNumber! })
                      }
                    >
                      {ui("Use registered mobile number")}
                    </Button>
                  )}
                  {n === 4 && (
                    <p>
                      {ui(
                        "Suggested hours. Check every day before continuing.",
                      )}
                    </p>
                  )}
                  <Fields
                    d={d}
                    change={(patch) => {
                      show({});
                      confirm(false);
                      if ("slug" in patch) offer({ slug: "", label: "" });
                      set({ ...d, ...patch });
                    }}
                    email={p.email}
                    step={n}
                    issues={issues}
                    availability={availability}
                    edit={(n) => move(n === 5 ? 5 : 1, "edit")}
                  />
                </section>
              ))}
              {step === 5 && (
                <label className="flex gap-3 items-start text-sm">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0"
                    checked={confirmed}
                    onChange={(e) => confirm(e.target.checked)}
                  />
                  {ui(
                    "I confirm the details are correct and want to create this pharmacy.",
                  )}
                </label>
              )}
            </motion.div>
            {error && (
              <p role="alert" className="mt-4 text-red-700 dark:text-red-300">
                {ui(error)}{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => location.reload()}
                >
                  {ui("Reload")}
                </button>
              </p>
            )}
            <div className="flex gap-2 items-center mt-8 pt-5 border-t flex-wrap">
              {step > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => move(1, "edit")}
                >
                  {ui("Previous")}
                </Button>
              )}
              <AnimatedButton
                success={posting === "finish" && tick.success}
                busy={posting === "finish" && busy && !tick.success}
                data-pop="setup"
                data-liquid={step === 5 ? "full" : "subtle"}
                className="ml-auto"
                type="submit"
                disabled={
                  busy ||
                  (step === 5 && !confirmed) ||
                  (step === 5 && availability !== "Available")
                }
              >
                {step === 5 ? ui("Complete setup") : ui("Preview website")}
                <ArrowRight size={16} />
              </AnimatedButton>
            </div>
            <AnimatedButton
              data-leave=""
              success={posting === "leave" && tick.success}
              busy={posting === "leave" && busy && !tick.success}
              className="block mx-auto mt-3 text-secondary"
              type="button"
              variant="ghost"
              onClick={() => move(step, "leave")}
            >
              {ui("Save and continue later")}
            </AnimatedButton>
          </fieldset>
        </form>
      </Card>
    </>
  );
}
