"use client";
import { captureSuccess } from "@/app/burst";

import { captureTab, CurtainLink } from "../transitions";
import { RevealText } from "../motion";
import { useCopy } from "@/i18n/copy";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Cloud, CheckCircle2 } from "lucide-react";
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

  const [d, set] = useState<Data>(() => ({
    ...initial,
    ...draft.formData,
    openingHours: initial.openingHours.map(
      (h) =>
        draft.formData.openingHours?.find((item) => item.day === h.day) ?? h,
    ),
  }));
  const [direction, slide] = useState(1);
  const [step, go] = useState(draft.currentStep),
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
      const timer = setTimeout(() => location.replace(done), 1800);
      return () => clearTimeout(timer);
    }
  }, [done]);
  async function move(
    next: number,
    action: "next" | "edit" | "leave" | "finish",
  ) {
    if (busy) return;
    if (action === "next" || action === "finish") {
      for (let n = action === "finish" ? 1 : step; n <= step; n++) {
        const invalid = errors(n, d);
        if (Object.keys(invalid).length) {
          slide(n < step ? -1 : 1);
          go(n);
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
    const navigateStep = captureTab();
    lock(true);
    fail("");
    try {
      await save(next, d, true);
      if (action === "leave") {
        await api("logout", "POST", undefined, true, p.id);
        location.replace("/login");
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
        captureSuccess(document.querySelector("[data-pop=setup]"))(
          "celebration",
        );
        finish("/" + result.adminCode + "/admin");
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
        <CheckCircle2 size={54} className="mx-auto text-plum-500" />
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
          aria-busy={status === ui("Saving…")}
          data-saved={persisted === snapshot(step, d)}
          className="text-secondary text-sm flex items-center gap-2"
        >
          <Cloud size={17} />
          {ui(
            status === ui("Saving…") || persisted === snapshot(step, d)
              ? status
              : "Unsaved",
          )}
        </span>
      </div>
      <ol className="hidden md:flex items-center mb-8">
        {steps.map((title, i) => (
          <li
            className={
              "flex items-center gap-2 text-sm font-semibold " +
              (step === i + 1
                ? "text-plum-700 dark:text-plum-300"
                : "text-secondary") +
              (i < 5 ? " flex-1" : "")
            }
            key={title}
            aria-current={step === i + 1 ? "step" : undefined}
          >
            <span
              className={
                "size-8 grid place-items-center rounded-full border " +
                (step >= i + 1
                  ? "bg-primary border-plum-600 text-white"
                  : "bg-card")
              }
            >
              {step > i + 1 ? <Check size={16} /> : i + 1}
            </span>
            {ui(title)}
            {i < 5 && <span className="grow border-t mr-2" />}
          </li>
        ))}
      </ol>
      <div className="md:hidden mb-5 text-sm">
        {ui("Step")} {step} {ui("of 6 ·")} {ui(steps[step - 1])}
        <div className="h-1.5 mt-2 rounded-full bg-muted">
          <div
            className="bg-primary h-full rounded-full"
            style={{ width: (step / 6) * 100 + "%" }}
          />
        </div>
      </div>
      <Card className="p-5 sm:p-9">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl sm:text-3xl font-bold tracking-tight focus:outline-none"
        >
          <RevealText>{ui(headings[step - 1])}</RevealText>
        </h1>
        <p className="text-secondary mt-2 mb-7 text-sm">
          {ui(hints[step - 1])}
        </p>
        <form
          data-setup=""
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void (step === 6 ? move(6, "finish") : move(step + 1, "next"));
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
              <Fields
                d={d}
                change={(patch) => {
                  show({});
                  if ("slug" in patch) offer({ slug: "", label: "" });
                  set({ ...d, ...patch });
                }}
                email={p.email}
                step={step}
                issues={issues}
                availability={availability}
                edit={(n) => move(n, "edit")}
              />
              {step === 6 && (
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
                  onClick={() => move(step - 1, "edit")}
                >
                  {ui("Previous")}
                </Button>
              )}
              <Button
                data-pop="setup"
                data-liquid={step === 6 ? "full" : "subtle"}
                className="ml-auto"
                type="submit"
                disabled={
                  busy ||
                  (step === 6 && !confirmed) ||
                  (step === 5 && availability !== "Available")
                }
              >
                {step === 6 ? ui("Create pharmacy") : ui("Next")}
                <ArrowRight size={16} />
              </Button>
            </div>
            <Button
              className="block mx-auto mt-3 text-secondary"
              type="button"
              variant="ghost"
              onClick={() => move(step, "leave")}
            >
              {ui("Save and continue later")}
            </Button>
          </fieldset>
        </form>
      </Card>
    </>
  );
}
