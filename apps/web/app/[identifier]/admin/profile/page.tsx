"use client";
import { useEditor } from "../use-editor";
import { useState } from "react";
import { Button } from "@pharmora/ui";
import { Save, Clock3 } from "lucide-react";
import type { Business, Hours } from "@pharmora/types";
import {
  Title,
  Block,
  Fields,
  useResource,
  useOwner,
  changed,
  refreshDashboard,
  message,
  useDirty,
  control,
} from "../controls";
import { Uploads } from "../uploads";

export default function Profile() {
  const { value, pending } = useResource<Business>("profile");
  return value ? <Editor initial={value} /> : pending;
}
function Editor({ initial }: { initial: Business }) {
  const { data, request } = useOwner();
  const [saved, set] = useState(initial),
    {
      values,
      change,
      reset: edit,
      validate,
    } = useEditor("profile", initial.fields),
    [hours, schedule] = useState(initial.openingHours);
  const [error, fail] = useState<unknown>(),
    [busy, working] = useState(false),
    [notice, info] = useState("");
  const fields = changed(saved.fields, values),
    hoursChanged = JSON.stringify(hours) !== JSON.stringify(saved.openingHours);
  const dirty = Boolean(Object.keys(fields).length || hoursChanged);
  useDirty(dirty);
  function reset(v: Business) {
    set(v);
    edit(v.fields);
    schedule(v.openingHours);
    fail(null);
    info("");
  }
  async function submit() {
    if (!dirty || busy) return;
    working(true);
    fail(null);
    try {
      const result = await request<Business>("profile", "PATCH", {
        version: saved.version,
        fields,
        ...(hoursChanged ? { openingHours: hours } : {}),
      });
      reset(result);
      info("Profile saved.");
      refreshDashboard();
    } catch (e) {
      fail(e);
    } finally {
      working(false);
    }
  }
  const props = {
    values,
    error,
    change: (k: string, v: string) => {
      change(k, v);
      info("");
      fail(null);
    },
  };
  const actions = (
    <div className="flex flex-wrap gap-2 items-center">
      {dirty && (
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            if (confirm("Discard your unsaved changes?")) reset(saved);
          }}
        >
          Discard
        </Button>
      )}
      <Button type="submit" disabled={!dirty || busy}>
        <Save size={16} />
        {busy ? "Saving…" : "Save changes"}
      </Button>
    </div>
  );
  return (
    <form onSubmit={validate(submit, fail)} className="grid gap-5">
      <Title
        title="Pharmacy Profile"
        subtitle="Keep your business details and weekly hours up to date."
      >
        {actions}
      </Title>
      <div className="rounded-2xl bg-muted p-4">
        <strong>{saved.completion.percentage}% complete</strong> ·{" "}
        {saved.completion.completed} of {saved.completion.total} required fields{" "}
        {saved.completion.missing.join(", ")}
        <p role="status">{dirty ? "Unsaved changes" : notice}</p>
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-5">
        <fieldset disabled={busy} className="grid gap-5 min-w-0 content-start">
          <Block title="Business information">
            <Fields
              {...props}
              spec={[
                ["name", "Pharmacy display name *"],
                ["registeredName", "Registered business name"],
                ["year", "Established in"],
                ["website", "Existing website", "url"],
                ["description", "Description", "textarea"],
              ]}
            />
          </Block>
          <Block title="Business contacts">
            <Fields
              {...props}
              spec={[
                ["businessPhone", "Business phone *", "tel"],
                ["alternatePhone", "Alternate phone", "tel"],
                ["businessEmail", "Business email *", "email"],
                ["whatsapp", "WhatsApp number", "tel"],
              ]}
            />
            <p className="mt-3 text-secondary text-xs">
              Changing the business email leaves your sign-in address unchanged.
            </p>
          </Block>
          <Block title="Address">
            <Fields
              {...props}
              spec={[
                ["addressLine1", "Address line 1 *"],
                ["addressLine2", "Address line 2"],
                ["locality", "Locality *"],
                ["landmark", "Landmark"],
                ["city", "City or town *"],
                ["district", "District *"],
                ["state", "State *"],
                ["pinCode", "PIN code *"],
                ["country", "Country *", ["India"]],
              ]}
            />
          </Block>
          {saved.pharmacyType === "HOSPITAL" && (
            <Block title="Hospital details">
              <Fields
                {...props}
                spec={[
                  ["hospital", "Hospital name"],
                  ["department", "Department"],
                  ["hospitalPhone", "Hospital phone", "tel"],
                  ["unitLocation", "Unit location"],
                ]}
              />
            </Block>
          )}
          <Block title="Weekly opening hours">
            <Schedule
              hours={hours}
              timezone={saved.timezone}
              change={(v) => {
                schedule(v);
                info("");
                fail(null);
              }}
            />
          </Block>
        </fieldset>
        <div className="grid gap-5 content-start min-w-0">
          <Block title="Pharmacy logo">
            <Uploads
              initial={initial.files}
              name={saved.fields.name}
              path="profile/self/media"
            />
          </Block>
          <Block title="Workspace · read only">
            <dl className="grid gap-4">
              {Object.entries({
                "Admin code": data.pharmacy.adminCode,
                "Website slug": data.pharmacy.slug,
                Type: saved.pharmacyType,
                Created: new Date(saved.createdAt).toLocaleDateString("en-IN"),
                Onboarding: data.pharmacy.onboardingStatus,
                Workspace: saved.status,
                Website: data.website?.status ?? "Unavailable",
              }).map(([label, v]) => (
                <div key={label}>
                  <dt className="text-secondary">{label}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </Block>
        </div>
      </div>
      <div className="sticky bottom-0 bg-card border rounded-2xl p-3 flex flex-wrap gap-3 justify-between items-center">
        <div>
          {Boolean(error) && (
            <p className="text-red-700 dark:text-red-300" role="alert">
              {message(error)}
            </p>
          )}
          <p role="status">
            {dirty ? "Unsaved changes" : notice || "All changes saved"}
          </p>
        </div>
        {actions}
      </div>
    </form>
  );
}
const interval = { opens: "09:00", closes: "18:00" };
function Schedule({
  hours,
  change,
  timezone,
}: {
  hours: Hours[];
  change: (h: Hours[]) => void;
  timezone: string;
}) {
  const [from, source] = useState(0),
    [targets, select] = useState<string[]>([]);
  function copy(names: string[]) {
    change(
      hours.map((h) =>
        names.includes(h.day) ? { ...hours[from], day: h.day } : h,
      ),
    );
  }
  return (
    <>
      <p className="flex items-center gap-2">
        <Clock3 size={16} />
        {timezone}
      </p>
      <p className="mt-2 text-secondary">
        An earlier closing time means the following day. Closed days have no new
        shifts.
      </p>
      {hours.map((h) => {
        const update = (patch: Partial<Hours>) =>
          change(hours.map((d) => (h === d ? { ...h, ...patch } : d)));
        return (
          <fieldset key={h.day} className="border-b py-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <strong>{h.day}</strong>
              <select
                aria-label={h.day + " schedule"}
                className={control + " sm:w-40"}
                value={h.mode}
                onChange={(e) => {
                  const mode = e.target.value as Hours["mode"];
                  update({
                    mode,
                    intervals: mode === "OPEN" ? [interval] : [],
                  });
                }}
              >
                <option value="OPEN">Open</option>
                <option value="ALL_DAY">24 hours</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>
            {h.intervals.map((v, j) => (
              <div key={j} className="flex gap-2 flex-wrap items-end mt-2">
                {(["opens", "closes"] as const).map((key) => (
                  <label
                    key={key}
                    className="text-xs capitalize min-w-0 flex-1"
                  >
                    {key}
                    <input
                      type="time"
                      required
                      className={control}
                      aria-label={h.day + " " + key + " " + (j + 1)}
                      value={v[key]}
                      onChange={(e) =>
                        update({
                          intervals: h.intervals.map((x, t) =>
                            j === t ? { ...x, [key]: e.target.value } : x,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
                {v.closes < v.opens && (
                  <span className="text-xs pb-3">Next day</span>
                )}
                {j > 0 && (
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() =>
                      update({
                        intervals: h.intervals.filter((_, t) => t !== j),
                      })
                    }
                  >
                    Remove
                  </Button>
                )}
              </div>
            ))}
            {h.mode === "OPEN" && h.intervals.length < 6 && (
              <button
                type="button"
                className="text-blue-700 dark:text-blue-300 font-medium py-3"
                onClick={() =>
                  update({ intervals: [...h.intervals, interval] })
                }
              >
                + Add interval
              </button>
            )}
          </fieldset>
        );
      })}
      <div className="mt-5">
        <label>
          Copy hours from
          <select
            value={from}
            onChange={(e) => source(Number(e.target.value))}
            className={control}
          >
            {hours.map((h, i) => (
              <option key={h.day} value={i}>
                {h.day}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-3 my-3">
          {hours.map(({ day }) => (
            <label key={day} className="py-2">
              <input
                type="checkbox"
                checked={targets.includes(day)}
                onChange={(e) =>
                  select(
                    e.target.checked
                      ? [...targets, day]
                      : targets.filter((x) => x !== day),
                  )
                }
              />{" "}
              {day.slice(0, 3)}
            </label>
          ))}
        </div>
        <Button
          type="button"
          disabled={!targets.length}
          onClick={() => copy(targets)}
        >
          Copy to selected days
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => copy(hours.slice(0, 5).map((d) => d.day))}
        >
          Copy to weekdays
        </Button>
      </div>
    </>
  );
}
