"use client";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { Medicines } from "./medicines";
import Image from "next/image";
import { BadgeCheck, EyeOff } from "lucide-react";
import { confirmAction } from "@/app/confirmation";

import { useIndia, useCopy } from "@/i18n/copy";

import { useState, useEffect } from "react";
import { Button, Card } from "@pharmora/ui";
import type {
  DisplayChoice,
  DisplaySettings,
  StockPage,
  Kind,
} from "@pharmora/types";
import {
  control,
  useDirty,
  useResource,
  useOwner,
  message,
  refreshDashboard,
  notifyMedia,
} from "../controls";
type Saved = () => void;
function Switch({
  label,
  checked,
  set,
}: {
  label: string;
  checked: boolean;
  set: (v: boolean) => void;
}) {
  const ui = useCopy();

  return (
    <label className="flex gap-2 items-center min-h-11 cursor-pointer">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-primary"
        checked={checked}
        onChange={(e) => set(e.target.checked)}
      />
      {ui(label)}
    </label>
  );
}
function Business({
  tick,
  initial,
  save,
  busy,
}: {
  tick: ReturnType<typeof useSuccess> & { pending: boolean };
  initial: DisplaySettings;
  save: (body: object, inline?: boolean) => Promise<boolean>;
  busy: boolean;
}) {
  const ui = useCopy();

  const [about, describe] = useState(initial.about),
    [logo, showLogo] = useState(initial.logo),
    [whatsapp, allow] = useState(initial.whatsapp);
  const [services, offer] = useState(initial.services.join("\n")),
    [facilities, provide] = useState(initial.facilities.join("\n"));
  const [servicesHi, offerHi] = useState(initial.servicesHi?.join("\n") ?? ""),
    [facilitiesHi, provideHi] = useState(
      initial.facilitiesHi?.join("\n") ?? "",
    );
  const editedLists =
    services !== initial.services.join("\n") ||
    facilities !== initial.facilities.join("\n") ||
    servicesHi !== (initial.servicesHi?.join("\n") ?? "") ||
    facilitiesHi !== (initial.facilitiesHi?.join("\n") ?? "");
  const dirty =
    editedLists ||
    about !== initial.about ||
    logo !== initial.logo ||
    whatsapp !== initial.whatsapp;
  useDirty(dirty);
  const lines = (s: string) =>
    s
      .split("\n")
      .map((v) => v.trim())
      .filter(Boolean);
  const { profileVersion, version, mediaRevision } = initial;
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const persist = (inline = false) =>
          save(
            {
              kind: "profile",
              version,
              profileVersion,
              mediaRevision,
              about,
              logo,
              whatsapp,
              services: lines(services),
              servicesHi: servicesHi.split("\n"),
              facilitiesHi: facilitiesHi.split("\n"),
              facilities: lines(facilities),
            },
            inline,
          );
        if (
          (about && !initial.about) ||
          (logo && !initial.logo) ||
          (whatsapp && !initial.whatsapp)
        )
          void confirmAction(
            ui("Share the selected business information publicly?"),
            { run: persist },
          );
        else void persist(true);
      }}
    >
      <h3 className="font-bold">{ui("Business details")}</h3>
      <p>
        {ui(
          "Business name, type, address, business contacts and hours appear automatically. Review optional details again after editing the pharmacy profile.",
        )}
      </p>
      <Switch
        label={ui("Show description, establishment year and hospital details")}
        checked={about}
        set={describe}
      />
      {initial.hasWhatsapp && (
        <Switch
          label={ui("Show business WhatsApp")}
          checked={whatsapp}
          set={allow}
        />
      )}
      {initial.hasLogo && (
        <Switch
          label={ui("Show my logo on the website")}
          checked={logo}
          set={showLogo}
        />
      )}
      <p className="text-secondary">
        {ui(
          "Only list services and facilities you provide. Enter one per line, up to 20 per field and 80 characters per line.",
        )}
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        <label>
          {ui("Services")}
          <textarea
            className={control}
            rows={4}
            value={services}
            onChange={(e) => offer(e.target.value)}
          />
        </label>
        <label>
          {ui("Facilities")}
          <textarea
            rows={4}
            className={control}
            value={facilities}
            onChange={(e) => provide(e.target.value)}
          />
        </label>
      </div>
      <p>
        {ui(
          "Match Hindi entries to English lines. Leave a line blank to use English.",
        )}
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        <label>
          {ui("Services in Hindi")}
          <textarea
            className={control}
            rows={4}
            value={servicesHi}
            onChange={(e) => offerHi(e.target.value)}
          />
        </label>
        <label>
          {ui("Facilities in Hindi")}
          <textarea
            className={control}
            rows={4}
            value={facilitiesHi}
            onChange={(e) => provideHi(e.target.value)}
          />
        </label>
      </div>
      <AnimatedButton
        busy={tick.pending && !tick.success}
        success={tick.success}
        disabled={busy || !dirty}
        className="justify-self-start"
      >
        {ui("Save public information")}
      </AnimatedButton>
    </form>
  );
}
function CredentialThumbnail({
  asset,
  kind,
  label,
}: {
  asset: string;
  kind: Kind;
  label: string;
}) {
  const { request } = useOwner();
  const [src, set] = useState("");
  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      void request<{ src: string }>("website/image-preview", "PATCH", {
        kind,
        asset,
        boxes: [],
        thumbnail: true,
      })
        .then((r) => {
          if (live) set(r.src);
        })
        .catch(() => undefined);
    }, 150);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [asset, kind, request]);
  return src ? (
    <Image
      src={src}
      width={88}
      height={88}
      unoptimized
      alt={label}
      className="size-22 rounded-xl object-contain border"
    />
  ) : null;
}
function ImagePublication({ status }: { status: DisplayChoice["photoState"] }) {
  const { base } = useOwner();
  const { hindi } = useIndia();
  if (!status) return null;
  return status === "awaiting" ? (
    <a className="text-sm underline font-semibold" href={base + "/publishing"}>
      {hindi
        ? "स्वीकृत चित्र अभी वेबसाइट पर नहीं है। अपडेट प्रकाशित करें।"
        : "Approved image is not live yet. Publish website updates."}
    </a>
  ) : (
    <small>
      {status === "published"
        ? hindi
          ? "वेबसाइट पर प्रकाशित"
          : "Published on website"
        : hindi
          ? "वेबसाइट पर छिपा है"
          : "Hidden on website"}
    </small>
  );
}
function Choices({
  recordId,
  kind,
  save,
  busy,
}: {
  recordId?: string;
  kind: Kind;
  save: (body: object) => Promise<boolean>;
  busy: boolean;
}) {
  const ui = useCopy();

  const [bios, setBio] = useState<Record<string, string>>({});
  const [holders, selectHolder] = useState<Record<string, boolean>>({});
  const [page, go] = useState(1);
  const { value, pending } = useResource<StockPage<DisplayChoice>>(
    "website/choices?kind=" +
      kind +
      "&page=" +
      page +
      "&limit=8" +
      (recordId ? "&id=" + encodeURIComponent(recordId) : ""),
  );
  return (
    <section className="grid gap-3">
      <h3 className="font-bold">
        {kind === "licences" ? ui("Drug licences") : ui("Active pharmacists")}
      </h3>
      {!value ? (
        pending
      ) : (
        <>
          {!value.items.length && <p>{ui("No eligible records.")}</p>}
          {value.items
            .filter((r) => !recordId || r.id === recordId)
            .map((r) => {
              const update = (
                approved: boolean,
                photo: boolean,
                boxes?: object[],
              ) =>
                save({
                  kind,
                  id: r.id,
                  version: r.version,
                  mediaRevision: r.mediaRevision,
                  approved,
                  photo,
                  consent: photo,
                  boxes,
                  asset: r.asset,
                  intro: r.approved ? r.intro : bios[r.id],
                  holder: r.approved ? r.holder : holders[r.id],
                });
              return (
                <div key={r.id} className="border-t py-3 grid gap-2">
                  {r.asset && r.photo && (
                    <ImagePublication status={r.photoState} />
                  )}
                  {!recordId && r.asset && (
                    <CredentialThumbnail
                      key={r.asset + String(r.photo)}
                      asset={r.asset}
                      kind={kind}
                      label={r.label}
                    />
                  )}
                  <small>
                    {ui(
                      kind === "licences" ? "Licence image" : "Profile photo",
                    )}{" "}
                    · {r.photo ? ui("Public") : ui("Private")}
                    {kind === "licences" && (
                      <>
                        {" "}
                        · {ui("Holder name")} ·{" "}
                        {r.holder ? ui("Public") : ui("Private")}
                      </>
                    )}
                  </small>
                  <p>
                    {r.label} · {r.approved ? ui("Public") : ui("Private")}
                  </p>
                  {kind === "pharmacists" && !r.approved && (
                    <label>
                      {ui("Optional public introduction")}
                      <textarea
                        className="block w-full border rounded-xl bg-card p-3"
                        maxLength={500}
                        value={bios[r.id] ?? ""}
                        onChange={(e) =>
                          setBio({ ...bios, [r.id]: e.target.value })
                        }
                      />
                    </label>
                  )}
                  {r.intro && <p>{r.intro}</p>}
                  {kind === "licences" && !r.approved && (
                    <label>
                      <input
                        type="checkbox"
                        checked={!!holders[r.id]}
                        onChange={(e) =>
                          selectHolder({ ...holders, [r.id]: e.target.checked })
                        }
                      />{" "}
                      {ui("Include licence holder name publicly")}
                    </label>
                  )}
                  {r.holder && (
                    <small>
                      {ui("Holder name public · Hide record to withdraw")}
                    </small>
                  )}
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      disabled={busy}
                      className="border"
                      variant={r.approved ? "ghost" : "default"}
                      onClick={() =>
                        r.approved
                          ? r.photo
                            ? confirmAction(
                                ui(
                                  "Hide this record and its website image? You can show it again after reviewing the image.",
                                ),
                                {
                                  label: ui("Hide from website"),
                                  run: () => update(false, false),
                                },
                              )
                            : update(false, false)
                          : confirmAction(
                              r.label +
                                " · " +
                                ui(
                                  "Share the details shown here on your website? Original files stay private.",
                                ),
                              {
                                label: ui("Show on website"),
                                run: () => update(!r.approved, false),
                              },
                            )
                      }
                    >
                      {r.approved ? (
                        <EyeOff size={16} />
                      ) : (
                        <BadgeCheck size={16} />
                      )}
                      {ui(r.approved ? "Hide from website" : "Show on website")}
                    </Button>
                    {!recordId && r.approved && r.photo && (
                      <Button
                        className="border"
                        disabled={busy}
                        variant="ghost"
                        onClick={() =>
                          confirmAction(r.label, {
                            hold: true,
                            label: ui("Hide photo"),
                            run: () => update(true, false),
                          })
                        }
                      >
                        <EyeOff size={16} />
                        {ui("Hide photo")}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          {!recordId && value.total > value.limit && (
            <div className="flex gap-2">
              <Button
                disabled={page <= 1}
                variant="ghost"
                onClick={() => go(page - 1)}
              >
                {ui("Previous")}
              </Button>
              <Button
                disabled={page * value.limit >= value.total}
                variant="ghost"
                onClick={() => go(page + 1)}
              >
                {ui("Next")}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
export function RecordVisibility({ kind, id }: { kind: Kind; id: string }) {
  const { request, data } = useOwner();
  const ui = useCopy();
  const [busy, lock] = useState(false),
    [note, tell] = useState(""),
    [revision, bump] = useState(0);
  if (data.role !== "PHARMACY_OWNER") return null;
  async function save(body: object) {
    if (busy) return false;
    lock(true);
    try {
      await request("website/display", "PATCH", body);
      notifyMedia(data.pharmacy.adminCode, data.pharmacy.slug);
      refreshDashboard();
      bump((n) => n + 1);
      tell(ui("Display preferences saved."));
      return true;
    } catch (e) {
      tell(message(e));
      return false;
    } finally {
      lock(false);
    }
  }
  return (
    <details className="rounded-xl p-4 bg-card border space-y-3">
      <summary className="font-semibold cursor-pointer">
        {ui("Website visibility")}
      </summary>
      <p>
        {ui(
          "Public details include numbers, issuing authority and dates. Pharmacist profiles also include name, qualifications and designation. Images require separate permission.",
        )}
      </p>
      <Choices
        key={revision}
        kind={kind}
        recordId={id}
        save={save}
        busy={busy}
      />
      {note && <p role="status">{note}</p>}
    </details>
  );
}
export function Display({ updated }: { updated: Saved }) {
  const ui = useCopy();

  const { request, data } = useOwner();
  const { value, pending, reload } =
    useResource<DisplaySettings>("website/display");
  const tick = useSuccess(),
    [pendingSave, track] = useState(false);
  const [revision, refresh] = useState(0);
  const [busy, lock] = useState(false),
    [note, tell] = useState("");
  async function save(body: object, inline = false) {
    if (busy) return false;
    track(inline);
    lock(true);
    tell("");
    try {
      await request("website/display", "PATCH", body);
      if (inline) await tick.complete();
      track(false);
      notifyMedia(data.pharmacy.adminCode, data.pharmacy.slug);
      tell("Display preferences saved.");
      if ("kind" in body && body.kind === "profile") reload();
      else refresh((n) => n + 1);
      updated();
      refreshDashboard();
      return true;
    } catch (e) {
      tell(message(e));
      return false;
    } finally {
      track(false);
      lock(false);
    }
  }
  return (
    <Card className="p-5 grid gap-6 min-w-0">
      <h2 className="text-xl font-bold">{ui("Public display preferences")}</h2>
      <p>
        {ui(
          "Public details include numbers, issuing authority and dates. Pharmacist profiles also include name, qualifications and designation. Images require separate permission.",
        )}
      </p>
      <Medicines updated={updated} />
      <p role="status">{ui(note)}</p>
      {note === "Display preferences saved." && (
        <p>
          {ui(
            "Your display preferences have changed. Publish your website to make these changes live.",
          )}{" "}
          <a
            className="underline"
            href={"/" + data.pharmacy.adminCode + "/admin/publishing"}
          >
            {ui("Publish website")}
          </a>
        </p>
      )}
      {value ? (
        <>
          <Business
            tick={{ ...tick, pending: pendingSave }}
            initial={value}
            save={save}
            busy={busy}
          />
          <p className="text-secondary">
            {ui("Record choices save immediately.")}
          </p>
          <div id="display-credentials" className="scroll-mt-24" />
          <Choices
            key={"l" + revision}
            kind="licences"
            save={save}
            busy={busy}
          />
          <Choices
            key={"p" + revision}
            kind="pharmacists"
            save={save}
            busy={busy}
          />
        </>
      ) : (
        pending
      )}
    </Card>
  );
}
