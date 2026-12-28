"use client";
import { useCopy } from "@/i18n/copy";

import { useState } from "react";
import { Button, Card } from "@pharmora/ui";
import type {
  DisplayChoice,
  DisplaySettings,
  StockPage,
  Kind,
} from "@pharmora/types";
import {
  control,
  useResource,
  useOwner,
  message,
  refreshDashboard,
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
  initial,
  save,
  busy,
}: {
  initial: DisplaySettings;
  save: (body: object) => void;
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
        save({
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
        });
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
          label={ui("Approve a public thumbnail of the current logo")}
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
      <Button disabled={busy} className="justify-self-start">
        {ui("Save business display")}
      </Button>
    </form>
  );
}
function Choices({
  kind,
  save,
  busy,
}: {
  kind: Kind;
  save: (body: object) => void;
  busy: boolean;
}) {
  const ui = useCopy();

  const [page, go] = useState(1);
  const { value, pending } = useResource<StockPage<DisplayChoice>>(
    "website/choices?kind=" + kind + "&page=" + page + "&limit=8",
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
          {value.items.map((r) => {
            const update = (approved: boolean, photo: boolean) =>
              save({
                kind,
                id: r.id,
                version: r.version,
                mediaRevision: r.mediaRevision,
                approved,
                photo,
              });
            return (
              <div key={r.id} className="border-t py-3 grid gap-2">
                <p>
                  {r.label} · {r.approved ? ui("Approved") : ui("Private")}
                </p>
                <div className="flex gap-2 flex-wrap">
                  <Button
                    disabled={busy}
                    variant="ghost"
                    onClick={() => update(!r.approved, false)}
                  >
                    {r.approved
                      ? ui("Hide record")
                      : ui("Approve public details")}
                  </Button>
                  {r.approved && r.hasPhoto && (
                    <Button
                      disabled={busy}
                      variant="ghost"
                      onClick={() => update(true, !r.photo)}
                    >
                      {r.photo
                        ? ui("Hide photo")
                        : ui("Approve public photo thumbnail")}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          {value.total > value.limit && (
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
export function Display({ updated }: { updated: Saved }) {
  const ui = useCopy();

  const { request } = useOwner();
  const { value, pending, reload } =
    useResource<DisplaySettings>("website/display");
  const [revision, refresh] = useState(0);
  const [busy, lock] = useState(false),
    [note, tell] = useState("");
  async function save(body: object) {
    lock(true);
    tell("");
    try {
      await request("website/display", "PATCH", body);
      tell("Display preferences saved.");
      if ("kind" in body && body.kind === "profile") reload();
      else refresh((n) => n + 1);
      updated();
      refreshDashboard();
    } catch (e) {
      tell(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <Card className="p-5 grid gap-6">
      <h2 className="text-xl font-bold">{ui("Public display preferences")}</h2>
      <p>
        {ui(
          "Approve only details you have permission to display. Record approvals include licence or registration numbers, issuing authority and dates. Pharmacist profiles also include names, qualifications and designation. Edits require renewed approval. Original files stay private.",
        )}
      </p>
      <p role="status">{ui(note)}</p>
      {value ? (
        <>
          <Business initial={value} save={save} busy={busy} />
          <p className="text-secondary">
            {ui("Record choices save immediately.")}
          </p>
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
