"use client";
import { captureSuccess } from "@/app/burst";

import { UploadProgress } from "../upload-progress";
import { LoadingLayout } from "@/app/loading-layout";

import { confirmAction } from "@/app/confirmation";
import { toast } from "react-toastify";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { useCopy } from "@/i18n/copy";

import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { motion, MotionConfig } from "motion/react";
import {
  Monitor,
  Tablet,
  Smartphone,
  Maximize2,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import { Button } from "@pharmora/ui";
import type { PharmacySite, SitePage } from "@pharmora/types";
import type {
  Design,
  Draft,
  Slot,
} from "../../../../../../packages/types/studio";
import { Title, useResource, useOwner, useDirty, message } from "../controls";
import dynamic from "next/dynamic";
import type { Navigate } from "../../_site/renderer";
const Renderer = dynamic(
  () => import("../../_site/renderer").then((m) => m.Renderer),
  { loading: () => <LoadingLayout path="preview" /> },
);
import { query, keys, pages, type Search } from "../../_site/routes";
import { names } from "./presets";
const Customize = dynamic(
  () => import("./customize").then((m) => m.Customize),
  { loading: () => <LoadingLayout path="preview" /> },
);
import { contrast } from "../../_site/colors";

export default function Appearance() {
  const theme = useResource<Draft>("theme"),
    presets = useResource<Design[]>("theme/presets");
  if (!theme.value) return theme.pending;
  if (!presets.value) return presets.pending;
  return (
    <Editor
      initial={theme.value}
      presets={presets.value}
      reload={theme.reload}
    />
  );
}
const devices = [
  ["Desktop", Monitor, 1152],
  ["Tablet", Tablet, 768],
  ["Mobile", Smartphone, 390],
] as const;
function Editor({
  initial,
  presets,
  reload,
}: {
  initial: Draft;
  presets: Design[];
  reload: () => void;
}) {
  const ui = useCopy();

  const { request } = useOwner();
  const tick = useSuccess(),
    resetTick = useSuccess(),
    [resetting, setResetting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, save] = useState(initial),
    [draft, set] = useState(initial),
    [busy, work] = useState(false),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  const [page, select] = useState<SitePage>("home"),
    [search, filter] = useState<Search>({}),
    [width, resize] = useState<number>(() =>
      typeof window !== "undefined" && window.innerWidth < 768 ? 390 : 1152,
    ),
    [full, expand] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    frame = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(true),
    [space, measure] = useState(0);
  useEffect(() => {
    const el = frame.current;
    if (!el || full) return;
    const observer = new ResizeObserver(([entry]) =>
      measure(entry.contentRect.width),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [full]);
  const params = query(page, search);
  const site = useResource<PharmacySite>(
    "website/preview?section=" + page + (params ? "&" + params : ""),
  );
  const d = draft.design;
  const dirty = JSON.stringify(d) !== JSON.stringify(saved.design);
  useDirty(dirty);
  const latest = useRef({ draft, saved, busy });
  useLayoutEffect(() => {
    latest.current = { draft, saved, busy };
  }, [draft, saved, busy]);
  const changing = useRef(false);
  async function remove(key: string, undo: boolean) {
    const current = latest.current;
    if (changing.current || current.busy)
      throw Error("Wait for the current save to finish.");
    const story = key.startsWith("story-"),
      slot = key as Slot;
    const rows = d.stories ?? [],
      index = rows.findIndex((r) => "story-" + r.id === key);
    const original = story ? rows[index] : d[slot];
    const read = (design: Design) =>
      story
        ? design.stories?.find((r) => "story-" + r.id === key)
        : design[slot];
    const persisted =
      !!original &&
      JSON.stringify(read(saved.design)) === JSON.stringify(original);
    function change(target: Draft): Draft {
      const existing = read(target.design);
      if (
        undo
          ? !!existing
          : JSON.stringify(existing) !== JSON.stringify(original)
      )
        throw Error("Draft changed. Review the latest version.");
      const design = { ...target.design },
        images = { ...target.images };
      if (story) {
        const list = [...(design.stories ?? [])];
        if (undo) list.splice(index, 0, rows[index]);
        else
          list.splice(
            list.findIndex((r) => "story-" + r.id === key),
            1,
          );
        design.stories = list;
      } else {
        design[slot] = undo ? (d[slot] ?? "") : "";
        if (undo) images[slot] = draft.images[slot];
        else delete images[slot];
        if (!undo && design.primaryPhoto === slot)
          design.primaryPhoto = "heroImage";
        if (
          undo &&
          d.primaryPhoto === slot &&
          design.primaryPhoto === "heroImage"
        )
          design.primaryPhoto = slot;
      }
      return { ...target, images, design };
    }
    const next = change(current.draft);
    changing.current = true;
    work(true);
    try {
      if (persisted) {
        const result = await request<Draft>(
          "theme/draft",
          "PUT",
          {
            revision: current.saved.revision,
            design: change(current.saved).design,
          },
          { quiet: true },
        );
        save(result);
        next.revision = result.revision;
      }
      return () => {
        set(next);
        changing.current = false;
        work(false);
      };
    } catch (error) {
      changing.current = false;
      work(false);
      throw error;
    }
  }
  const ratio = contrast(d.footerBackground, d.footerText);
  const valid =
    ratio >= 4.5 &&
    !/[<>]/.test(
      [
        d.heading,
        d.description,
        d.headingHi,
        d.descriptionHi,
        d.footerNote,
        d.footerNoteHi,
        d.aboutTitle,
        d.aboutTitleHi,
        d.subtitle,
        d.subtitleHi,
        ...(d.stories ?? []).flatMap((r) => [
          r.title,
          r.titleHi,
          r.body,
          r.bodyHi,
        ]),
      ].join(""),
    );
  function update(patch: Partial<Design>) {
    notify("");
    fail("");
    const images = { ...draft.images };
    for (const slot of Object.keys(images) as Slot[])
      if (patch[slot] === "") delete images[slot];
    if (patch.heroImage === "") delete images.heroImage;
    if (d.primaryPhoto && patch[d.primaryPhoto] === "")
      patch.primaryPhoto = "heroImage";
    const next = { ...draft, design: { ...d, ...patch }, images };
    set(next);
    toast.dismiss("studio-undo");
    const before = d.stories ?? [];
    if (
      patch.order ||
      patch.preset ||
      patch.stories?.some(
        (r, i) => r.id !== before[i]?.id || r.enabled !== before[i]?.enabled,
      ) ||
      (patch.stories && patch.stories.length !== before.length)
    ) {
      toast(
        ({ closeToast }) => (
          <div>
            Draft updated{" "}
            <button
              className="underline font-bold"
              onClick={() => {
                set((current) => (current === next ? draft : current));
                closeToast();
              }}
            >
              Undo
            </button>
          </div>
        ),
        {
          toastId: "studio-undo",
          autoClose: 6500,
          hideProgressBar: false,
          closeOnClick: false,
        },
      );
    }
  }
  async function perform(task: () => Promise<void>) {
    toast.dismiss("studio-undo");
    work(true);
    fail("");
    notify("");
    try {
      await task();
    } catch (e) {
      fail(message(e));
    } finally {
      work(false);
    }
  }
  const cancel = useRef<AbortController | null>(null);
  const [percent, progress] = useState<number>();
  const [retryFile, retry] = useState<{ slot: Slot; file: File }>();
  function upload(slot: Slot, file: File) {
    if (busy || cancel.current) return;
    retry(undefined);
    void perform(async () => {
      if (file.size > 5242880) throw Error("Choose an image up to 5 MB.");
      const form = new FormData();
      form.append("file", file);
      const controller = new AbortController();
      cancel.current = controller;
      const result = await request<{ id: string; src: string }>(
        "theme/images/" + slot,
        "POST",
        form,
        { onProgress: progress, signal: controller.signal },
      )
        .catch((error) => {
          retry({ slot, file });
          throw error;
        })
        .finally(() => {
          progress(undefined);
          cancel.current = null;
        });
      set({
        ...draft,
        design: { ...d, [slot]: result.id },
        images: { ...draft.images, [slot]: result.src },
      });
      captureSuccess(document.querySelector("[data-image-slot=" + slot + "]"))(
        "standard",
      );
      notify(ui("Image ready. Save the draft to keep it."));
    });
  }
  async function commit(reset = false) {
    if (
      reset &&
      !(await confirmAction(
        ui("Replace your saved draft and unsaved edits with ") +
          names[d.preset] +
          ui(" defaults?"),
      ))
    )
      return;
    void perform(async () => {
      tick.mark(false);
      resetTick.mark(false);
      setResetting(reset);
      setSaving(!reset);
      try {
        const revision = saved.revision;
        const next = await request<Draft>(
          reset ? "theme/reset" : "theme/draft",
          "PUT",
          reset ? { revision, preset: d.preset } : { revision, design: d },
        );
        save(next);
        if (reset) resetTick.mark();
        else tick.mark();
        if (!reset)
          captureSuccess(document.querySelector('[data-pop="appearance"]'))();
        set(next);
        notify(reset ? ui("Preset defaults saved.") : ui("Draft saved."));
      } finally {
        setResetting(false);
        setSaving(false);
      }
    });
  }
  const [direction, setDirection] = useState(1);
  useEffect(
    () => () => {
      toast.dismiss("studio-undo");
    },
    [],
  );
  const navigate: Navigate = (p, q) => {
    setDirection(Math.sign(keys.indexOf(p) - keys.indexOf(page)));
    select(p);
    filter(q);
    frame.current?.scrollTo(0, 0);
    frame.current?.focus({ preventScroll: true });
  };
  const preview = (
    <div
      tabIndex={0}
      ref={frame}
      aria-label={ui("Interactive website preview")}
      role="region"
      className={
        "overflow-auto bg-muted min-w-0 " + (full ? "flex-1" : "h-[70dvh] p-2")
      }
    >
      <motion.div
        initial={false}
        style={{ zoom: !full && fit && space ? Math.min(space / width, 1) : 1 }}
        animate={{ width: full ? "100%" : width }}
        transition={{ duration: 0.2 }}
        className="studio-canvas mx-auto shadow-sm"
      >
        {site.value ? (
          <motion.div
            key={page}
            initial={{ x: direction * 14 }}
            animate={{ x: 0 }}
            transition={{ duration: 0.24 }}
          >
            <Renderer
              key={page + params}
              site={site.value}
              page={page}
              search={search}
              navigate={navigate}
              draft={draft}
            />
          </motion.div>
        ) : (
          site.pending
        )}
      </motion.div>
    </div>
  );
  const picker = (
    <select
      aria-label={ui("Preview page")}
      className="rounded-xl bg-card border px-3 min-h-10 text-sm"
      value={page}
      onChange={(e) => navigate(e.target.value as SitePage, {})}
    >
      {keys.map((k) => (
        <option key={k} value={k}>
          {ui(pages[k])}
        </option>
      ))}
    </select>
  );
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-w-0 gap-4">
        <Title
          title={ui("Website Studio")}
          subtitle={ui("Private draft · Changes stay private when saved.")}
        >
          <div className="flex flex-wrap gap-2 items-center">
            <span
              role="status"
              aria-busy={busy && !saving && !resetting}
              className={
                "rounded-full px-3 py-1.5 text-xs font-semibold " +
                (dirty ? "bg-amber-100 text-amber-950" : "bg-muted")
              }
            >
              {busy
                ? ui("Working…")
                : dirty
                  ? ui("Unsaved changes")
                  : ui("Saved design")}
            </span>
            <AnimatedButton
              busy={resetting}
              success={resetTick.success}
              variant="ghost"
              disabled={busy}
              onClick={() => commit(true)}
            >
              <RotateCcw size={16} />
              {ui("Reset to default")}
            </AnimatedButton>
            <AnimatedButton
              data-pop="appearance"
              data-liquid="subtle"
              busy={saving}
              success={tick.success && !dirty}
              disabled={busy || !dirty || !valid}
              onClick={() => commit()}
            >
              <Save size={16} />
              {ui("Save draft")}
            </AnimatedButton>
          </div>
        </Title>
        {notice && <p role="status">{ui(notice)}</p>}
        {error && (
          <div role="alert" className="p-3 rounded-xl border bg-card">
            {ui(error)}{" "}
            <button
              disabled={busy}
              className="underline"
              onClick={async () => {
                if (
                  !dirty ||
                  (await confirmAction(
                    ui("Discard local edits and load the latest draft?"),
                  ))
                )
                  reload();
              }}
            >
              {ui("Load latest draft")}
            </button>
          </div>
        )}
        {!valid && (
          <p role="alert">
            {ratio < 4.5
              ? ui("Footer contrast is ") +
                ratio.toFixed(2) +
                ui(":1. Adjust text or background to reach 4.5:1.")
              : ui("Use plain text without angle brackets.")}
          </p>
        )}
        <div className="grid min-w-0 gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] items-start">
          <UploadProgress
            value={percent}
            cancel={() => cancel.current?.abort()}
          />
          {retryFile && error && !busy && (
            <Button
              variant="ghost"
              onClick={() => upload(retryFile.slot, retryFile.file)}
            >
              {ui("Retry")} · {retryFile.file.name}
            </Button>
          )}
          <fieldset
            data-studio=""
            disabled={busy}
            className="min-w-0 rounded-2xl border bg-card text-sm shadow-sm overflow-auto max-h-[40dvh] lg:max-h-[78dvh]"
          >
            <legend className="sr-only">{ui("Customize website")}</legend>
            <Customize
              remove={remove}
              images={draft.images}
              d={d}
              presets={presets}
              update={update}
              upload={upload}
            />
          </fieldset>
          <section className="min-w-0 rounded-2xl overflow-hidden bg-card border shadow-sm">
            <div className="p-3 flex flex-wrap items-center gap-2">
              {picker}
              <div
                role="group"
                aria-label={ui("Preview size")}
                className="flex items-center gap-1 p-1"
              >
                {devices.map(([label, Icon, w]) => (
                  <button
                    key={w}
                    data-subnav=""
                    title={ui(label) + " · " + w + ui(" px")}
                    aria-label={ui(label)}
                    aria-pressed={width === w}
                    onClick={() => resize(w)}
                    className="p-3"
                  >
                    <Icon size={18} />
                  </button>
                ))}
              </div>
              <button
                data-subnav=""
                className="text-sm font-semibold px-2 min-h-10"
                aria-pressed={fit}
                onClick={() => setFit(!fit)}
              >
                {ui("Fit width")}
              </button>
              <Button
                className="ml-auto"
                variant="ghost"
                onClick={() => {
                  expand(true);
                  dialog.current?.showModal();
                }}
              >
                <Maximize2 size={16} />
                {ui("Full preview")}
              </Button>
            </div>
            {!full && preview}
          </section>
        </div>
        <dialog
          ref={dialog}
          aria-label={ui("Full website preview")}
          className="m-auto max-w-none max-h-none w-screen h-dvh open:flex flex-col bg-card text-foreground"
          onClose={() => expand(false)}
        >
          <div className="flex flex-wrap items-center gap-3 p-2 border-b">
            {full && picker}
            <span className="text-xs">{ui("Private preview")}</span>
            <Button
              variant="ghost"
              className="ml-auto"
              onClick={() => dialog.current?.close()}
            >
              <X size={16} />
              {ui("Close")}
            </Button>
          </div>
          {full && preview}
        </dialog>
      </div>
    </MotionConfig>
  );
}
