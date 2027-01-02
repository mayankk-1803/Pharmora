"use client";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { useState } from "react";
import { Button } from "@pharmora/ui";
import { BadgeCheck, EyeOff } from "lucide-react";
import { useCopy, useIndia } from "@/i18n/copy";
import { confirmAction } from "@/app/confirmation";
import {
  useResource,
  useOwner,
  message,
  control,
  notifyMedia,
  refreshDashboard,
} from "../controls";
type Row = {
  id: string;
  version: number;
  visible: boolean;
  name: string;
  generic: string;
  manufacturer: string;
  form: string;
  status: string;
};
type Page = { items: Row[]; total: number; shown: number; active: number };
export function Medicines({ updated }: { updated: () => void }) {
  const { request, data } = useOwner(),
    ui = useCopy(),
    { hindi } = useIndia();
  const t = (en: string, hi: string) => (hindi ? hi : en);
  const [q, search] = useState(""),
    [filter, choose] = useState(""),
    [page, go] = useState(1),
    [selected, set] = useState<Row[]>([]),
    [busy, lock] = useState(false),
    [note, tell] = useState("");
  const path =
    "website/medicines?q=" +
    encodeURIComponent(q.trim()) +
    (filter ? "&filter=" + filter : "");
  const { value, pending, reload } = useResource<Page>(
    path + "&page=" + page + "&limit=10",
  );
  function reset() {
    go(1);
    set([]);
    tell("");
  }
  async function all() {
    lock(true);
    tell("");
    try {
      const rows = new Map<string, Row>();
      for (let n = 1; ; n++) {
        const next = await request<Page>(path + "&limit=50&page=" + n);
        next.items.forEach((r) => rows.set(r.id, r));
        if (n * 50 >= next.total) break;
      }
      set([...rows.values()]);
    } catch (e) {
      tell(message(e));
    } finally {
      lock(false);
    }
  }
  const show = ui("Show on website"),
    hide = ui("Hide from website");
  const tick = useSuccess(),
    [hiding, target] = useState("");
  async function change(rows: Row[], visible: boolean, trigger = "selected") {
    const targets = rows.filter((r) => r.visible !== visible);
    if (!targets.length || busy) return;
    let count = 0,
      reason = "";
    lock(true);
    tell("");
    if (!visible && targets.length === 1) {
      target(trigger);
      const { id, version } = targets[0];
      try {
        await request("website/medicines", "PATCH", {
          visible: false,
          rows: [{ id, version }],
        });
        await tick.complete();
        tell(ui("Display preferences saved."));
        set([]);
        reload();
        updated();
        refreshDashboard();
        notifyMedia(data.pharmacy.adminCode);
      } catch (e) {
        tell(message(e));
      } finally {
        target("");
        lock(false);
      }
      return;
    }
    const ok = await confirmAction(
      (visible ? show : hide) +
        " · " +
        targets.length +
        "\n" +
        t(
          "Updates appear immediately on an already published website.",
          "पहले से प्रकाशित वेबसाइट पर बदलाव तुरंत दिखेंगे।",
        ),
      {
        hold: !visible,
        label: visible ? show : hide,
        error: () => reason,
        run: async () => {
          try {
            while (count < targets.length) {
              const batch = targets
                .slice(count, count + 50)
                .map(({ id, version }) => ({ id, version }));
              await request("website/medicines", "PATCH", {
                visible,
                rows: batch,
              });
              count += batch.length;
            }
          } catch (e) {
            reason = message(e) + " · " + count + " / " + targets.length;
            return false;
          }
        },
      },
    );
    lock(false);
    if (ok || count || reason) {
      tell(ok ? ui("Display preferences saved.") + " · " + count : reason);
      set([]);
      reload();
      updated();
      refreshDashboard();
      notifyMedia(data.pharmacy.adminCode);
    }
  }
  return (
    <section id="medicines" className="grid gap-4 min-w-0 scroll-mt-24">
      <h3 className="text-lg font-bold">{ui("Medicines")}</h3>
      <p>
        {t(
          "Showing a medicine approves its public details. Changes are immediate on published sites. Draft sites remain private.",
          "दवा दिखाने पर उसके सार्वजनिक विवरण स्वीकृत होते हैं। प्रकाशित साइट पर बदलाव तुरंत दिखते हैं। ड्राफ्ट निजी रहते हैं।",
        )}
      </p>
      <fieldset disabled={busy} className="grid gap-3 min-w-0">
        <div className="grid sm:grid-cols-2 gap-3">
          <label>
            {ui("Search")}
            <input
              type="search"
              maxLength={80}
              className={control}
              value={q}
              onChange={(e) => {
                search(e.target.value);
                reset();
              }}
            />
          </label>
          <label>
            {t("Visibility", "दृश्यता")}
            <select
              className={control}
              value={filter}
              onChange={(e) => {
                choose(e.target.value);
                reset();
              }}
            >
              <option value="">{ui("All")}</option>
              <option value="visible">{ui("Public")}</option>
              <option value="hidden">{ui("Hidden")}</option>
            </select>
          </label>
        </div>
        <p role="status">{note}</p>
        {value ? (
          <>
            <p className="rounded-xl bg-muted p-3">
              {ui("Active")} {value.active} · {ui("Public")} {value.shown} ·{" "}
              {ui("Hidden")} {value.active - value.shown}
            </p>
            <div className="flex gap-2 flex-wrap items-center">
              <strong>
                {selected.length} {t("selected", "चयनित")}
              </strong>
              <Button variant="ghost" disabled={!value.total} onClick={all}>
                {t("Select all matches", "सभी परिणाम चुनें")} ({value.total})
              </Button>
              <Button variant="ghost" onClick={() => set([])}>
                {ui("Clear")}
              </Button>
              <Button
                disabled={!selected.some((r) => !r.visible)}
                onClick={() => change(selected, true)}
              >
                <BadgeCheck size={16} />
                {show}
              </Button>
              <AnimatedButton
                busy={hiding === "selected" && !tick.success}
                success={hiding === "selected" && tick.success}
                variant="ghost"
                className="border"
                disabled={!selected.some((r) => r.visible)}
                onClick={() => change(selected, false)}
              >
                <EyeOff size={16} />
                {t("Hide selected", "चयनित छिपाएँ")}
              </AnimatedButton>
            </div>
            {!value.total && <p>{ui("No eligible records.")}</p>}
            {value.items.map((r) => (
              <div
                key={r.id}
                className="border-t flex flex-wrap items-center gap-3 py-3"
              >
                <label className="flex items-center gap-3 mr-auto wrap-anywhere">
                  <input
                    className="size-5 shrink-0 accent-primary"
                    type="checkbox"
                    checked={selected.some((s) => s.id === r.id)}
                    onChange={(e) =>
                      set(
                        e.target.checked
                          ? [...selected, r]
                          : selected.filter((s) => s.id !== r.id),
                      )
                    }
                  />
                  <span>
                    <strong>{r.name}</strong>
                    <br />
                    {r.generic} · {r.manufacturer} · {ui(r.form)}
                    <br />
                    {ui(r.status)} · {r.visible ? ui("Public") : ui("Hidden")}
                  </span>
                </label>
                <AnimatedButton
                  busy={hiding === r.id && !tick.success}
                  success={hiding === r.id && tick.success}
                  variant={r.visible ? "ghost" : "default"}
                  className="border"
                  onClick={() => change([r], !r.visible, r.id)}
                >
                  {r.visible ? <EyeOff size={16} /> : <BadgeCheck size={16} />}
                  {r.visible ? hide : show}
                </AnimatedButton>
              </div>
            ))}
            <div className="flex gap-2 items-center">
              <Button
                variant="ghost"
                disabled={page <= 1}
                onClick={() => go(page - 1)}
              >
                {ui("Previous")}
              </Button>
              {page}
              <Button
                variant="ghost"
                disabled={page * 10 >= value.total}
                onClick={() => go(page + 1)}
              >
                {ui("Next")}
              </Button>
            </div>
          </>
        ) : (
          pending
        )}
      </fieldset>
    </section>
  );
}
