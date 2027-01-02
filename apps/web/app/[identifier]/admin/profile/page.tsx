"use client";
import { captureSuccess } from "@/app/burst";

import { confirmAction } from "@/app/confirmation";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { useCopy, useIndia } from "@/i18n/copy";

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
  const tick = useSuccess(),
    [origin, choose] = useState("top");
  const ui = useCopy();
  const india = useIndia();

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
  const [chat, setChat] = useState(initial.whatsappContact);
  const t = (en: string, hi: string) => (india.hindi ? hi : en);
  const fields = changed(saved.fields, values),
    hoursChanged = JSON.stringify(hours) !== JSON.stringify(saved.openingHours);
  const chatChanged =
    chat &&
    (chat.enabled !== saved.whatsappContact?.enabled ||
      chat.useBusiness !== saved.whatsappContact?.useBusiness ||
      (chat.enabled &&
        (chat.useBusiness
          ? fields.businessPhone !== undefined
          : fields.whatsapp !== undefined)));
  const dirty = Boolean(
    Object.keys(fields).length || hoursChanged || chatChanged,
  );
  useDirty(dirty);
  function reset(v: Business) {
    set(v);
    setChat(v.whatsappContact);
    edit(v.fields);
    schedule(v.openingHours);
    fail(null);
    info("");
  }
  async function submit() {
    if (!dirty || busy) return;
    if (
      chat?.enabled &&
      !(chat.useBusiness ? values.businessPhone : values.whatsapp)?.trim()
    ) {
      fail(
        new Error(
          t(
            "Enter a WhatsApp number or choose the business phone.",
            "WhatsApp नंबर दर्ज करें या व्यावसायिक नंबर चुनें।",
          ),
        ),
      );
      document
        .getElementById(chat.useBusiness ? "businessPhone" : "whatsapp")
        ?.focus();
      return;
    }
    working(true);
    tick.mark(false);
    fail(null);
    try {
      const result = await request<Business>("profile", "PATCH", {
        version: saved.version,
        ...(chatChanged ? { whatsappContact: chat } : {}),
        fields,
        ...(hoursChanged ? { openingHours: hours } : {}),
      });
      reset(result);
      tick.mark();
      captureSuccess(
        document.querySelector(
          '[data-pop={"profile-"+position} onClick={()=>choose(position)}]',
        ),
      )();
      info(ui("Profile saved."));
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
  const actions = (position: string) => (
    <div className="flex flex-wrap gap-2 items-center">
      {dirty && (
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            if (await confirmAction(ui("Discard your unsaved changes?")))
              reset(saved);
          }}
        >
          {ui("Discard")}
        </Button>
      )}
      <AnimatedButton
        data-pop="profile"
        data-liquid="subtle"
        type="submit"
        success={origin === position && tick.success && !dirty}
        busy={origin === position && busy}
        disabled={busy || !dirty}
      >
        <Save size={16} />
        {ui("Save changes")}
      </AnimatedButton>
    </div>
  );
  return (
    <form onSubmit={validate(submit, fail)} className="grid gap-5">
      <Title
        title={ui("Pharmacy Profile")}
        subtitle={ui("Keep your business details and weekly hours up to date.")}
      >
        {actions("top")}
      </Title>
      <div className="rounded-2xl bg-muted p-4">
        <strong>
          {saved.completion.percentage}
          {ui("% complete")}
        </strong>{" "}
        · {saved.completion.completed} {ui("of")} {saved.completion.total}{" "}
        {ui("required fields")}{" "}
        {saved.completion.missing.map((k) => ui(k)).join(", ")}
        <p role="status">{dirty ? ui("Unsaved changes") : ui(notice)}</p>
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-5">
        <fieldset disabled={busy} className="grid gap-5 min-w-0 content-start">
          <Block title={ui("Business information")}>
            <Fields
              {...props}
              spec={[
                ["name", "Pharmacy display name *"],
                ["registeredName", "Registered business name"],
                ["year", "Established in"],
                ["website", "Existing website", "url"],
                ["description", "Description", "textarea"],
                ["descriptionHi", "Hindi description (optional)", "textarea"],
              ]}
            />
          </Block>
          <Block title={t("Contact Information", "संपर्क जानकारी")}>
            <Fields
              {...props}
              spec={[
                ["businessPhone", "Business phone *", "tel"],
                ["alternatePhone", "Alternate phone", "tel"],
                ["businessEmail", "Business email *", "email"],
              ]}
            />
            {chat ? (
              <fieldset
                disabled={busy}
                className="mt-5 grid gap-3 rounded-xl border p-4"
              >
                <legend className="font-semibold px-1">WhatsApp</legend>
                <label className="flex items-center gap-3 min-h-11">
                  <input
                    type="checkbox"
                    className="size-5 accent-primary"
                    checked={chat.enabled}
                    onChange={(e) => {
                      setChat({ ...chat, enabled: e.target.checked });
                      fail(null);
                      info("");
                      if (!e.target.checked)
                        change("whatsapp", saved.fields.whatsapp || "");
                    }}
                  />
                  {t(
                    "Enable public WhatsApp contact",
                    "वेबसाइट पर WhatsApp संपर्क दिखाएँ",
                  )}
                </label>
                {chat.enabled && (
                  <>
                    <label className="flex items-center gap-3 min-h-11">
                      <input
                        type="checkbox"
                        className="size-5 accent-primary"
                        checked={chat.useBusiness}
                        onChange={(e) => {
                          setChat({ ...chat, useBusiness: e.target.checked });
                          fail(null);
                          info("");
                          if (e.target.checked)
                            change("whatsapp", saved.fields.whatsapp || "");
                        }}
                      />
                      {t(
                        "Use registered business number for WhatsApp",
                        "WhatsApp के लिए पंजीकृत व्यावसायिक नंबर इस्तेमाल करें",
                      )}
                    </label>
                    {!chat.useBusiness && (
                      <Fields
                        {...props}
                        spec={[["whatsapp", "WhatsApp number", "tel"]]}
                      />
                    )}
                    <p className="text-sm">
                      {t(
                        "Saving approves this number for public WhatsApp chats",
                        "सहेजने पर यह नंबर सार्वजनिक WhatsApp चैट के लिए स्वीकृत होगा",
                      )}{" "}
                      ·{" "}
                      <b dir="ltr">
                        {(chat.useBusiness
                          ? values.businessPhone
                          : values.whatsapp) || "—"}
                      </b>
                    </p>
                  </>
                )}
                <p className="text-xs text-secondary">
                  {t(
                    "Changes apply immediately to an already published website. Saving does not publish a draft.",
                    "बदलाव प्रकाशित वेबसाइट पर तुरंत लागू होंगे। सहेजने से ड्राफ़्ट प्रकाशित नहीं होता।",
                  )}
                </p>
              </fieldset>
            ) : (
              <Fields
                {...props}
                spec={[["whatsapp", "WhatsApp number", "tel"]]}
              />
            )}
            <p className="mt-3 text-secondary text-xs">
              {ui(
                "Changing the business email leaves your sign-in address unchanged.",
              )}
            </p>
          </Block>
          <Block title={ui("Address")}>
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
            <Block title={ui("Hospital details")}>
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
          <Block title={ui("Weekly opening hours")}>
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
          <div id="logo" className="scroll-mt-24" />
          <Block title={ui("Pharmacy logo")}>
            <Uploads
              initial={initial.files}
              name={saved.fields.name}
              path="profile/self/media"
            />
          </Block>
          <Block title={ui("Workspace · read only")}>
            <dl className="grid gap-4">
              {Object.entries({
                "Admin code": data.pharmacy.adminCode,
                "Website slug": data.pharmacy.slug,
                Type: saved.pharmacyType,
                Created: india.date(saved.createdAt, { dateStyle: "medium" }),
                Onboarding: data.pharmacy.onboardingStatus,
                Workspace: saved.status,
                Website: data.website?.status ?? "Unavailable",
              }).map(([label, v]) => (
                <div key={label}>
                  <dt className="text-secondary">{ui(label)}</dt>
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
              {ui(message(error))}
            </p>
          )}
          <p role="status">
            {dirty ? ui("Unsaved changes") : notice || ui("All changes saved")}
          </p>
        </div>
        {actions("bottom")}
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
  const ui = useCopy();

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
        {ui(
          "An earlier closing time means the following day. Closed days have no new shifts.",
        )}
      </p>
      {hours.map((h) => {
        const update = (patch: Partial<Hours>) =>
          change(hours.map((d) => (h === d ? { ...h, ...patch } : d)));
        return (
          <fieldset key={h.day} className="border-b py-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <strong>{ui(h.day)}</strong>
              <select
                aria-label={h.day + ui(" schedule")}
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
                <option value="OPEN">{ui("Open")}</option>
                <option value="ALL_DAY">{ui("24 hours")}</option>
                <option value="CLOSED">{ui("Closed")}</option>
              </select>
            </div>
            {h.intervals.map((v, j) => (
              <div key={j} className="flex gap-2 flex-wrap items-end mt-2">
                {(["opens", "closes"] as const).map((key) => (
                  <label
                    key={ui(key)}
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
                  <span className="text-xs pb-3">{ui("Next day")}</span>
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
                    {ui("Remove")}
                  </Button>
                )}
              </div>
            ))}
            {h.mode === "OPEN" && h.intervals.length < 6 && (
              <button
                type="button"
                className="text-plum-700 dark:text-plum-300 font-medium py-3"
                onClick={() =>
                  update({ intervals: [...h.intervals, interval] })
                }
              >
                {ui("+ Add interval")}
              </button>
            )}
          </fieldset>
        );
      })}
      <div className="mt-5">
        <label>
          {ui("Copy hours from")}
          <select
            value={from}
            onChange={(e) => source(Number(e.target.value))}
            className={control}
          >
            {hours.map((h, i) => (
              <option key={h.day} value={i}>
                {ui(h.day)}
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
              {ui(day.slice(0, 3))}
            </label>
          ))}
        </div>
        <Button
          type="button"
          disabled={!targets.length}
          onClick={() => copy(targets)}
        >
          {ui("Copy to selected days")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => copy(hours.slice(0, 5).map((d) => d.day))}
        >
          {ui("Copy to weekdays")}
        </Button>
      </div>
    </>
  );
}
