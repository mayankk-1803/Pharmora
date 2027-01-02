"use client";
import { FieldError, problemCode } from "@/app/errors";
import { AnimatedButton, useSuccess, shakeOnError } from "@/app/action-motion";
import { captureSuccess } from "@/app/burst";

import { Removal } from "../removal";

import { useSearchParams } from "next/navigation";
import { confirmAction } from "@/app/confirmation";
import { swashTab } from "@/app/transitions";
import { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { UserPlus, X } from "lucide-react";
import { useIndia, useCopy } from "@/i18n/copy";
import { useOwner, useResource, refreshDashboard, message } from "../controls";
const Chart = dynamic(() => import("../../_reports/charts"), { ssr: false });
type Member = {
  _id: string;
  email: string;
  role: string;
  status: string;
  protected?: boolean;
  fullName?: string;
  revision: number;
  permissions: string[];
  delivery?: string;
  createdAt: string;
  lastActiveAt?: string;
  expiresAt?: string;
};
type Summary = {
  deliveryEnabled: boolean;
  total: number;
  active: number;
  pending: number;
  roles: { name: string; value: number }[];
};
const roles = ["STAFF", "PHARMACIST", "PHARMACY_OWNER"],
  caps = [
    "inventory",
    "manage",
    "adjust",
    "imports",
    "compliance",
    "analytics",
  ];
export default function Staff() {
  const [direction, sort] = useState(0);
  const { data, request } = useOwner();
  const india = useIndia(data.preferences),
    ui = useCopy(),
    t = (en: string, hi: string) => (india.hindi ? hi : ui(en));
  const [version, bump] = useState(0);
  const query = useSearchParams();
  const [inv, setInv] = useState(query.has("invitations")),
    [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [q, setQ] = useState(""),
    [status, setStatus] = useState(inv ? "" : "ACTIVE"),
    [role, setRole] = useState("");
  const [edit, setEdit] = useState<Member | null>(null),
    [grant, setGrant] = useState<string[]>([]),
    [kind, setKind] = useState("STAFF"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [drawer, setDrawer] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [conflict, identify] = useState("");
  async function inspect() {
    if (busy) return;
    if (conflict === "invite") {
      dialog.current?.close();
      switchTab(true);
      identify("");
      setError("");
      return;
    }
    setBusy(true);
    try {
      const { items } = await request<{ items: Member[] }>("staff/" + conflict);
      const member = items[0];
      if (!member) throw Error();
      dialog.current?.close();
      switchTab(false);
      setSearch(member.email);
      setQ(member.email);
      setStatus(member.status);
      identify("");
      setError("");
      if (member.role !== "PHARMACY_OWNER" && !member.protected) open(member);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const recovery = conflict ? (
    <button
      className="underline font-semibold"
      disabled={busy}
      type="button"
      onClick={inspect}
    >
      {conflict === "invite"
        ? t("View invitations", "आमंत्रण देखें")
        : t("View Staff", "कर्मचारी देखें")}
    </button>
  ) : null;

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const path = inv ? "staff/invitations" : "staff",
    list = useResource<{ items: Member[]; total: number }>(
      path +
        "?" +
        new URLSearchParams({
          page: String(page),
          q,
          ...(status ? { status } : {}),
          ...(role ? { role } : {}),
        }),
    ),
    summary = useResource<Summary>("staff/summary"),
    s = summary.value;
  const names: Record<string, string> = {
    PHARMACY_OWNER: t("Owner", "मालिक"),
    PHARMACIST: t("Pharmacist", "फार्मासिस्ट"),
    STAFF: t("Staff", "कर्मचारी"),
    ACTIVE: t("Active", "सक्रिय"),
    INACTIVE: t("Removed / suspended", "हटाए गए / निलंबित"),
    PENDING: t("Pending", "लंबित"),
    REVOKED: t("Revoked", "रद्द"),
    ACCEPTED: t("Accepted", "स्वीकृत"),
    EXPIRED: t("Expired", "समाप्त"),
  };
  const labels = [
    t("View inventory", "स्टॉक देखें"),
    t("Manage inventory", "स्टॉक प्रबंधन"),
    t("Adjust stock", "स्टॉक समायोजन"),
    t("Import inventory", "स्टॉक आयात"),
    t("View compliance", "अनुपालन देखें"),
    t("View analytics", "विश्लेषण देखें"),
  ];
  function switchTab(next: boolean) {
    setInv(next);
    setPage(1);
    setRole("");
    setStatus(next ? "" : "ACTIVE");
    setSearch("");
    setQ("");
  }
  function open(m: Member | null) {
    identify("");
    if (!m) dialog.current?.querySelector("form")?.reset();
    setEdit(m);
    setKind(m?.role ?? "STAFF");
    setGrant(m?.permissions ?? []);
    setError("");
    dialog.current?.showModal();
    setDrawer(true);
  }
  const tick = useSuccess(),
    [resending, resend] = useState("");
  async function act(
    url: string,
    method: string,
    body: object,
    confirmText?: string,
  ) {
    identify("");
    if (busy || (confirmText && !(await confirmAction(confirmText)))) return;
    setBusy(true);
    resend(url.endsWith("/resend") ? url : "");
    setError("");
    try {
      await request(url, method, body);
      if (dialog.current?.open || url.endsWith("/resend"))
        await tick.complete();
      if (method === "PATCH" || url === "staff/invitations")
        captureSuccess(
          dialog.current?.querySelector("button.primary") ?? null,
        )();
      bump((n) => n + 1);
      dialog.current?.close();
      if (url === "staff/invitations") switchTab(true);
      if (method === "DELETE") setPage(1);
    } catch (e) {
      shakeOnError(dialog.current?.querySelector("button.primary"));
      setError(message(e));
      if (
        e instanceof FieldError &&
        e.code === "DUPLICATE_MEMBER" &&
        e.targetId
      )
        identify(e.targetId);
      else if (
        problemCode(e) === "DUPLICATE_INVITE" ||
        problemCode(e) === "INVITE"
      )
        identify("invite");
    } finally {
      setBusy(false);
      resend("");
      summary.reload();
      list.reload();
      refreshDashboard();
    }
  }
  const invite = t("Invite staff", "कर्मचारी आमंत्रित करें"),
    pharm = kind === "PHARMACIST";
  return (
    <div className="desk">
      <div className="cluster">
        <h1 className="mr-auto">{ui("Staff Management")}</h1>
        <button
          disabled={!s?.deliveryEnabled}
          data-liquid="subtle"
          className="primary"
          onClick={() => open(null)}
        >
          <UserPlus size={17} />
          {invite}
        </button>
      </div>
      {s && !s.deliveryEnabled && (
        <p role="status">
          {t(
            "Email invitations are paused until the shared EmailJS verification template is enabled for invitations.",
            "साझा ईमेल टेम्पलेट सक्षम होने तक आमंत्रण बंद हैं।",
          )}
        </p>
      )}
      {s ? (
        <div className="duo items-center">
          <div className="kpis">
            {[
              t("Members", "सदस्य"),
              names.ACTIVE,
              names.INACTIVE,
              t("Pending invitations", "लंबित आमंत्रण"),
            ].map((l, i) => (
              <div key={l}>
                {l}
                <strong>
                  {[s.total, s.active, s.total - s.active, s.pending][i]}
                </strong>
              </div>
            ))}
          </div>
          <Chart
            reduce={data.preferences?.reduce}
            mode="donut"
            fields={{ value: "Members" }}
            rows={s.roles.map((r) => ({ ...r, name: names[r.name] }))}
          />
        </div>
      ) : (
        summary.pending
      )}
      <section className="surface">
        <div className="cluster">
          <div className="segments">
            {[false, true].map((b) => (
              <button
                key={String(b)}
                aria-pressed={inv === b}
                onClick={(e) => {
                  if (inv !== b)
                    swashTab(e.currentTarget, "staff:" + b, () => switchTab(b));
                }}
              >
                {b ? t("Invitations", "आमंत्रण") : t("Members", "सदस्य")}
              </button>
            ))}
          </div>
          <input
            className="flex-1"
            type="search"
            maxLength={90}
            placeholder={ui("Search")}
            aria-label={ui("Search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label={ui("Role")}
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("All roles", "सभी भूमिकाएँ")}</option>
            {roles.slice(0, inv ? 2 : 3).map((k) => (
              <option key={k} value={k}>
                {names[k]}
              </option>
            ))}
          </select>
          <select
            aria-label={ui("Status")}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("All statuses", "सभी स्थितियाँ")}</option>
            {(inv
              ? ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"]
              : ["ACTIVE", "INACTIVE"]
            ).map((k) => (
              <option key={k} value={k}>
                {names[k]}
              </option>
            ))}
          </select>
        </div>
        {!drawer && error && (
          <div role="alert" className="problem">
            {ui(error)} {recovery}
          </div>
        )}
        {list.value ? (
          <>
            <div className="overflow-auto">
              <button
                onClick={() =>
                  sort(direction === 1 ? -1 : direction === -1 ? 0 : 1)
                }
              >
                {t("Name on this page", "इस पृष्ठ पर नाम")}{" "}
                <span data-sort-arrow={direction < 0 ? "desc" : "asc"}>
                  {direction ? "↑" : "↕"}
                </span>
              </button>
              <table>
                <thead>
                  <tr>
                    {[
                      ui("Email"),
                      ui("Role"),
                      ui("Status"),
                      inv ? t("Issued", "जारी") : t("Joined", "शामिल"),
                      inv
                        ? t("Expires", "समाप्ति")
                        : t("Last active", "अंतिम सक्रियता"),
                      ui("Actions"),
                    ].map((l) => (
                      <th key={l}>{l}</th>
                    ))}
                  </tr>
                </thead>
                <tbody data-all-staff={!status ? "" : undefined}>
                  {list.value.items
                    .slice()
                    .sort(
                      (a, b) =>
                        direction *
                        (a.fullName || a.email).localeCompare(
                          b.fullName || b.email,
                          india.hindi ? "hi" : "en",
                        ),
                    )
                    .map((m) => {
                      const url = path + "/" + m._id,
                        body = { revision: m.revision },
                        active = m.status === "ACTIVE";
                      return (
                        <tr
                          key={m._id}
                          data-record={m.status === "REVOKED" ? undefined : url}
                          data-order=""
                          data-flip-id={"staff-" + m._id}
                        >
                          <td>
                            <div className="cluster">
                              <b className="badge">
                                {(m.fullName || m.email)
                                  .slice(0, 2)
                                  .toUpperCase()}
                              </b>
                              <div>
                                {m.fullName}
                                <small className="block">{m.email}</small>
                              </div>
                            </div>
                          </td>
                          <td>{names[m.role]}</td>
                          <td>
                            {names[m.status]}
                            <small className="block">
                              {m.delivery && ui(m.delivery)}
                            </small>
                          </td>
                          <td>
                            {india.date(m.createdAt, {
                              dateStyle: data.preferences?.date ?? "medium",
                            })}
                          </td>
                          <td>
                            {india.stamp(inv ? m.expiresAt : m.lastActiveAt) ??
                              "—"}
                          </td>
                          <td>
                            {m.role === "PHARMACY_OWNER" || m.protected
                              ? "—"
                              : (!inv || m.status === "PENDING") && (
                                  <>
                                    <Removal
                                      path={url}
                                      name={m.fullName || m.email}
                                      version={m.revision}
                                      archived={!inv && !active}
                                      disabled={busy}
                                    />
                                    <details>
                                      <summary>{ui("Actions")}</summary>
                                      <fieldset
                                        disabled={busy}
                                        className="grid gap-2 text-left"
                                      >
                                        {inv ? (
                                          <AnimatedButton
                                            plain
                                            busy={
                                              resending === url + "/resend" &&
                                              !tick.success
                                            }
                                            success={
                                              resending === url + "/resend" &&
                                              tick.success
                                            }
                                            disabled={!s?.deliveryEnabled}
                                            onClick={() =>
                                              act(url + "/resend", "POST", body)
                                            }
                                          >
                                            {t("Resend", "फिर भेजें")}
                                          </AnimatedButton>
                                        ) : (
                                          <>
                                            <button onClick={() => open(m)}>
                                              {t(
                                                "Details & access",
                                                "विवरण और अनुमति",
                                              )}
                                            </button>
                                          </>
                                        )}
                                      </fieldset>
                                    </details>
                                  </>
                                )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
            {!list.value.items.length && ui("No records found")}
            <div className="cluster justify-end">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                {ui("Previous")}
              </button>
              {page} / {Math.max(1, Math.ceil(list.value.total / 12))}
              <button
                disabled={page * 12 >= list.value.total}
                onClick={() => setPage(page + 1)}
              >
                {ui("Next")}
              </button>
            </div>
          </>
        ) : (
          list.pending
        )}
      </section>
      <TeamHistory key={version} />
      <dialog
        className="staff-drawer"
        ref={dialog}
        onClose={() => setDrawer(!!dialog.current?.open)}
        aria-labelledby="invite-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form
          key={edit?._id ?? "invite"}
          onSubmit={(e) => {
            e.preventDefault();
            const body = { permissions: grant, role: kind };
            void (edit
              ? act("staff/" + edit._id, "PATCH", {
                  ...body,
                  revision: edit.revision,
                })
              : act("staff/invitations", "POST", {
                  ...body,
                  email: new FormData(e.currentTarget).get("email"),
                }));
          }}
        >
          <div className="cluster">
            <h2 id="invite-title" className="mr-auto">
              {edit?.fullName ?? invite}
            </h2>
            <button
              type="button"
              disabled={busy}
              aria-label={ui("Close")}
              onClick={() => {
                dialog.current?.close();
                setError("");
                identify("");
              }}
            >
              <X />
            </button>
          </div>
          {edit ? (
            <p>
              {edit.email} · {names[edit.status]}
            </p>
          ) : (
            <label>
              {ui("Email")}
              <input type="email" name="email" required maxLength={254} />
            </label>
          )}
          {edit && (
            <TeamHistory key={edit._id + ":" + version} member={edit._id} />
          )}
          <label>
            {ui("Role")}
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setGrant(e.target.value === "STAFF" ? [] : caps.slice(0, 3));
              }}
            >
              {roles.slice(0, 2).map((r) => (
                <option value={r} key={r}>
                  {names[r]}
                </option>
              ))}
            </select>
          </label>
          <p>
            {t(
              "Dashboard access is included. Professional records are managed separately.",
              "डैशबोर्ड शामिल है। पेशेवर रिकॉर्ड अलग हैं।",
            )}
          </p>
          {caps.slice(0, pharm ? 6 : 4).map((k, i) => (
            <label key={k}>
              {labels[i]}
              <input
                type="checkbox"
                role="switch"
                checked={grant.includes(k)}
                disabled={
                  (pharm && i < 3) ||
                  (i > 0 && i < 4 && !grant.includes("inventory"))
                }
                onChange={(e) =>
                  setGrant(
                    e.target.checked
                      ? [...grant, k]
                      : i === 0
                        ? []
                        : grant.filter((g) => g !== k),
                  )
                }
              />
            </label>
          ))}
          {error && (
            <div role="alert" className="problem">
              {ui(error)} {recovery}
            </div>
          )}
          <AnimatedButton
            plain
            data-liquid="subtle"
            className="primary"
            busy={busy && !tick.success}
            success={tick.success}
          >
            {edit ? ui("Save changes") : invite}
          </AnimatedButton>
        </form>
      </dialog>
    </div>
  );
}
function TeamHistory({ member }: { member?: string }) {
  const { hindi, stamp } = useIndia(useOwner().data.preferences),
    ui = useCopy(),
    [page, go] = useState(1);
  const r = useResource<{
    items: { _id: string; event: string; createdAt: string }[];
    total: number;
  }>(
    "activity?category=Staff&page=" +
      page +
      (member ? "&membership=" + member : ""),
  );
  const labels: Record<string, string> = {
    STAFF_EDIT: "अनुमतियाँ बदलीं",
    STAFF_REMOVE: "सदस्य हटाया",
    STAFF_SUSPEND: "सदस्य निलंबित",
    STAFF_REACTIVATE: "सदस्य पुनः सक्रिय",
    STAFF_INVITED: "आमंत्रण बनाया",
    STAFF_ACCEPTED: "आमंत्रण स्वीकार",
    STAFF_REVOKED: "आमंत्रण रद्द",
    STAFF_RESENT: "आमंत्रण फिर भेजा",
  };
  return (
    <details className="surface">
      <summary>{hindi ? "सदस्यता इतिहास" : "Membership history"}</summary>
      {r.value ? (
        <>
          {!r.value.total && ui("No records found")}
          {r.value.items.map((item) => (
            <div key={item._id} className="event">
              {hindi
                ? (labels[item.event] ?? item.event)
                : item.event.replaceAll("_", " ").toLowerCase()}
              <small>{stamp(item.createdAt)}</small>
            </div>
          ))}
          <div className="cluster">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => go(page - 1)}
            >
              {ui("Previous")}
            </button>
            {page}
            <button
              type="button"
              disabled={page * 15 >= r.value.total}
              onClick={() => go(page + 1)}
            >
              {ui("Next")}
            </button>
          </div>
        </>
      ) : (
        r.pending
      )}
    </details>
  );
}
