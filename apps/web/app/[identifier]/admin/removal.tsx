"use client";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { Trash2, Undo2, Check } from "lucide-react";
import { toast } from "react-toastify";
import { useState } from "react";
import { useLocale } from "next-intl";
import type { InventoryItem } from "@pharmora/types";
import { FieldError, problemCode, explanation } from "@/app/errors";
import { confirmAction, type Recovery } from "@/app/confirmation";
import { enabled } from "@/app/effects";
import { message, refreshDashboard, useOwner } from "./controls";

function geometry() {
  return new Map(
    Array.from(
      document.querySelectorAll<HTMLElement>("[data-record]"),
      (el) => [el.dataset.record, el.getBoundingClientRect()] as const,
    ),
  );
}
function transition(path: string, restore: boolean, scope: HTMLElement) {
  const before = geometry();
  const observer = new MutationObserver(() => {
    const current = Array.from(
      scope.querySelectorAll<HTMLElement>("[data-record]"),
    );
    if (current.some((el) => el.dataset.record === path) !== restore) return;
    stop();
    for (const el of current) {
      if (!enabled(el)) continue;
      const rect = el.getBoundingClientRect(),
        old = before.get(el.dataset.record);
      if (
        el.dataset.record === path ||
        (restore &&
          path.startsWith("theme/") &&
          el.dataset.record === path.replace("theme/", "preview/"))
      ) {
        el.getAnimations()
          .filter((a) => a.playState === "finished")
          .forEach((a) => a.cancel());
        el.animate(
          [
            { opacity: 0, transform: "translateX(-16px) scaleY(.6)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 500, easing: "ease-out" },
        );
        el.animate(
          [
            { backgroundColor: "color-mix(in srgb,#22c55e 24%,transparent)" },
            { backgroundColor: "transparent" },
          ],
          1800,
        );
      } else if (old && (old.top !== rect.top || old.left !== rect.left)) {
        el.animate(
          [
            {
              translate:
                old.left - rect.left + "px " + (old.top - rect.top) + "px",
            },
            { translate: "0px 0px" },
          ],
          { duration: 450, easing: "ease-out" },
        );
      }
    }
  });
  const timeout = setTimeout(stop, 4000);
  function stop() {
    observer.disconnect();
    clearTimeout(timeout);
  }
  observer.observe(scope, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-record"],
  });
}
export function Removal({
  path,
  name,
  version = 0,
  archived = false,
  item,
  linkedId,
  manageStock,
  media,
  studio,
  disabled = false,
}: {
  path: string;
  name: string;
  version?: number;
  archived?: boolean;
  item?: InventoryItem;
  linkedId?: string;
  manageStock?: (id: string) => void;
  studio?: (restore: boolean) => Promise<() => void>;
  media?: (restore: boolean) => void;
  disabled?: boolean;
}) {
  const tick = useSuccess(),
    { request, data, profile } = useOwner(),
    hi = useLocale() === "hi",
    [busy, set] = useState(false);
  const kind = path.split("/")[0],
    staff = kind === "staff",
    invite = path.startsWith("staff/invitations/"),
    credential = kind === "licences" || kind === "pharmacists";
  const scopeId = profile.id + "-" + data.pharmacy.adminCode;
  const title = studio
    ? hi
      ? "ड्राफ़्ट से हटाएँ?"
      : "Remove from draft?"
    : hi
      ? invite
        ? "आमंत्रण रद्द करें?"
        : staff
          ? "कर्मचारी हटाएँ?"
          : media
            ? "चित्र हटाएँ?"
            : kind === "licences"
              ? "लाइसेंस हटाएँ?"
              : credential
                ? "फ़ार्मासिस्ट हटाएँ?"
                : "दवा हटाएँ?"
      : invite
        ? "Cancel invitation?"
        : staff
          ? "Remove staff member?"
          : media
            ? "Remove image?"
            : kind === "licences"
              ? "Remove drug licence?"
              : credential
                ? "Remove pharmacist?"
                : "Remove medicine?";
  const detail = studio
    ? hi
      ? "ड्राफ़्ट से हटेगा। प्रकाशित साइट नहीं बदलेगी।"
      : "Remove this item from the draft. The published site stays unchanged. You can undo this change."
    : invite
      ? hi
        ? "पुराना लिंक अमान्य होगा। नया आमंत्रण भेजना होगा।"
        : "This invalidates the link. Send a new invitation to invite them again."
      : staff
        ? hi
          ? "इस फ़ार्मेसी की पहुँच तुरंत हटेगी। बहाली के बाद फिर साइन इन करें।"
          : "Access to this pharmacy ends immediately. Undo restores membership and requires a new sign-in."
        : media
          ? hi
            ? "चित्र हटेगा। आप इसे वापस ला सकते हैं।"
            : "Detach this image from its record and website. You can undo this change."
          : credential
            ? hi
              ? "संग्रह करने से सार्वजनिक प्रदर्शन और प्रकाशन योग्यता बदल सकती है। प्राथमिक पद हट जाएगा।"
              : "Archive and remove from public display. This can affect publishing readiness. Documents are retained." +
                (kind === "pharmacists"
                  ? " Any primary designation will be cleared."
                  : "")
            : hi
              ? "सक्रिय सूची से हटाएँ। पहले पूरा स्टॉक निपटाएँ।"
              : "Archive this record and retain its history. Resolve physical stock first. You can undo this change.";
  async function run(button: HTMLElement) {
    const scope = button.closest<HTMLElement>("[data-workspace]");
    if (!scope) return;
    const valid = () =>
      scope.isConnected &&
      scope.dataset.workspace === scopeId &&
      (!studio || !!scope.querySelector("[data-studio]"));
    const row = button.closest<HTMLElement>("[data-record]");
    function refresh(restore: boolean) {
      if (!valid()) return;
      if (!studio) transition(path, restore, scope!);
      if (media) media(restore);
      else if (!studio)
        window.dispatchEvent(
          new CustomEvent("record-change", { detail: kind }),
        );
      refreshDashboard();
    }
    const receipt = media ? { removalId: crypto.randomUUID() } : undefined;
    let restoring = false;
    async function restore() {
      if (restoring) return;
      if (!valid()) {
        toast.error(
          hi
            ? "कार्यस्थल बदल गया है।"
            : "Workspace changed. Reopen the original record.",
        );
        return;
      }
      restoring = true;
      try {
        const n = version + (archived ? 0 : 1);
        if (studio) {
          const apply = await studio(true);
          transition(path, true, scope!);
          apply();
        } else
          await request(
            path + (staff ? "/reactivate" : "/restore"),
            media ? "PATCH" : "POST",
            media ? receipt : staff ? { revision: n } : { version: n },
            { quiet: true },
          );
        if (!valid()) return;
        if (archived) {
          await tick.complete();
          if (valid()) refresh(true);
          return;
        }
        refresh(true);
        toast.success(
          <div>
            <strong>
              {name} {hi ? "बहाल हुआ" : "restored successfully"}
            </strong>
            <div>
              {staff
                ? hi
                  ? "सदस्यता बहाल हुई। फिर साइन इन करें।"
                  : "Membership restored. Sign in again."
                : studio
                  ? hi
                    ? "ड्राफ़्ट में बहाल हुआ"
                    : "Restored to the draft."
                  : media
                    ? hi
                      ? "चित्र बहाल हुआ"
                      : "Image reattached."
                    : hi
                      ? "रिकॉर्ड बहाल हुआ"
                      : "Restored to active records."}
            </div>
          </div>,
          { autoClose: 3000, className: "restored-toast" },
        );
      } catch (e) {
        if (valid()) toast.error(message(e));
      } finally {
        restoring = false;
      }
    }
    if (archived) return restore();
    function stockBlock(
      id: string,
      balance?: InventoryItem,
      physical = true,
    ): Recovery {
      const t = (en: string, hindi: string) => (hi ? hindi : en);
      const total = balance?.onHand ?? 0;
      const breakdown = balance
        ? ([
            [t("Available", "उपलब्ध"), balance.available],
            [t("Damaged", "क्षतिग्रस्त"), balance.damaged],
            [t("Quarantined", "अलग रखा"), balance.quarantined],
            [
              t(
                "Expired (excluding held units)",
                "समाप्त (अलग रखी और क्षतिग्रस्त मात्रा छोड़कर)",
              ),
              total - balance.available - balance.damaged - balance.quarantined,
            ],
          ] as const)
        : [];
      const quantity = (n: number) =>
        new Intl.NumberFormat(hi ? "hi-IN" : "en-IN").format(n) +
        " " +
        (balance?.medicine.baseUnit ?? "");
      return {
        title: t("Cannot remove medicine", "दवा नहीं हटा सकते"),
        description: physical
          ? t(
              "This medicine still has physical stock in your inventory. Resolve all remaining stock before removing it.",
              "आपकी सूची में इस दवा का स्टॉक बाकी है। हटाने से पहले पूरे स्टॉक का हिसाब करें।",
            )
          : explanation("LINKED_INVENTORY"),
        content: physical ? (
          <section className="rounded-xl p-4 bg-amber-50 text-amber-950 dark:bg-amber-950 dark:text-amber-100 text-sm">
            <h3 className="font-semibold">
              {t("Stock resolution required", "स्टॉक का हिसाब आवश्यक है")}
            </h3>
            <p className="mt-1">
              {t(
                "Available, damaged, expired and quarantined stock must be accounted for before removal.",
                "हटाने से पहले उपलब्ध, क्षतिग्रस्त, समाप्त और अलग रखे स्टॉक का हिसाब करें।",
              )}
            </p>
            {total > 0 && (
              <dl className="mt-3 grid gap-1 tabular-nums">
                <div className="flex justify-between gap-2 font-bold">
                  <dt>{t("Total physical stock", "कुल भौतिक स्टॉक")}</dt>
                  <dd>{quantity(total)}</dd>
                </div>
                {breakdown.every(([, n]) => n >= 0) &&
                  breakdown.map(
                    ([label, n]) =>
                      n > 0 && (
                        <div className="flex gap-2 justify-between" key={label}>
                          <dt>{label}</dt>
                          <dd>{quantity(n)}</dd>
                        </div>
                      ),
                  )}
              </dl>
            )}
            {!data.permissions?.includes("adjust") && (
              <p>
                {t(
                  "Ask an owner or a staff member with stock adjustment access to resolve the balance.",
                  "स्टॉक सुधारने के लिए मालिक या अधिकृत कर्मचारी से संपर्क करें।",
                )}
              </p>
            )}
          </section>
        ) : null,
        label: t("Manage Stock", "स्टॉक प्रबंधित करें"),
        action: () => {
          if (valid()) manageStock?.(id);
        },
      };
    }
    async function readStock(id: string, physical: boolean) {
      const latest = await request<InventoryItem>("inventory/" + id).catch(
        () => undefined,
      );
      return stockBlock(
        id,
        latest,
        physical ||
          !!(latest?.onHand || latest?.damaged || latest?.quarantined),
      );
    }
    const blocked =
      manageStock &&
      item &&
      (item.onHand > 0 || item.damaged > 0 || item.quarantined > 0)
        ? stockBlock(item.id, item)
        : manageStock && linkedId
          ? await readStock(linkedId, false)
          : undefined;
    if (!valid()) return;

    let commitDraft: (() => void) | undefined;
    let error = "";
    if (
      !(await confirmAction(detail, {
        title,
        blocked,
        recover: async (cause) => {
          const code = problemCode(cause);
          if (
            manageStock &&
            (code === "PHYSICAL_STOCK" || code === "LINKED_INVENTORY")
          ) {
            const target =
              item?.id ??
              (cause instanceof FieldError ? cause.targetId : undefined);
            if (target) return readStock(target, code === "PHYSICAL_STOCK");
          }
        },
        removal: name,
        error: () => error,
        run: async () => {
          if (!valid()) return false;
          try {
            if (studio) {
              commitDraft = await studio(false);
            } else
              await request(
                path + (media || staff ? "" : "/archive"),
                media || staff ? "DELETE" : "POST",
                media ? receipt : staff ? { revision: version } : { version },
                { quiet: true },
              );
          } catch (e) {
            error = message(e);
            throw e;
          }
        },
      })) ||
      !valid()
    )
      return;
    if (row?.isConnected && enabled(row)) {
      row
        .querySelectorAll("details[open]")
        .forEach((panel) => panel.removeAttribute("open"));
      if (studio) {
        const preview = Array.from(
          scope.querySelectorAll<HTMLElement>("[data-record]"),
        ).find(
          (el) => el.dataset.record === path.replace("theme/", "preview/"),
        );
        preview?.animate(
          [
            { opacity: 1 },
            { opacity: 0, transform: "translateX(12px) scaleY(.2)" },
          ],
          { duration: 450, fill: "forwards" },
        );
      }
      const anim = row.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0.25, transform: "translateX(10px)", offset: 0.65 },
          { opacity: 0, transform: "translateX(14px) scaleY(.2)" },
        ],
        { duration: 450, easing: "ease-in-out", fill: "forwards" },
      );
      await anim.finished.catch(() => {});
      if (
        media ||
        invite ||
        studio ||
        (staff && row.closest("[data-all-staff]"))
      )
        anim.cancel();
      else setTimeout(() => anim.cancel(), 4000);
    }
    if (commitDraft) {
      transition(path, false, scope);
      commitDraft();
    }
    refresh(false);
    if (!valid()) return;
    if (invite) {
      toast.info(hi ? "आमंत्रण रद्द हुआ" : "Invitation cancelled");
      return;
    }
    const watch = new MutationObserver(() => {
      if (!valid()) {
        watch.disconnect();
        toast.dismiss(id);
      }
    });
    watch.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-workspace"],
    });
    const id = toast(
      ({ closeToast }) => (
        <div className="undo-content">
          <Check size={18} />
          <div>
            <strong>
              {name} {hi ? "हटाया गया" : "removed"}
            </strong>
            <div>
              {hi ? "10 सेकंड में वापस लें।" : "Undo available for 10 seconds."}
            </div>
          </div>
          <button
            type="button"
            onFocus={() => toast.pause({ id })}
            onBlur={() => toast.play({ id })}
            onClick={(event) => {
              const icon = event.currentTarget.querySelector("svg");
              if (icon && enabled(scope))
                icon.animate([{ rotate: "0deg" }, { rotate: "-360deg" }], 550);
              closeToast();
              void restore();
            }}
          >
            <Undo2 size={18} />
            {hi ? "वापस लें" : "Undo"}
          </button>
        </div>
      ),
      {
        autoClose: 10000,
        hideProgressBar: false,
        closeOnClick: false,
        pauseOnHover: true,
        className: "undo-toast",
        onClose: () => watch.disconnect(),
        role: "status",
        draggable: false,
      },
    );
  }
  const label =
    (archived ? (hi ? "बहाल करें" : "Restore") : title) + " · " + name;
  return (
    <AnimatedButton
      plain
      busy={archived && busy && !tick.success}
      success={archived && tick.success}
      type="button"
      className={archived ? "record-restore" : "record-trash"}
      title={label}
      aria-label={label}
      disabled={busy || disabled}
      onClick={async (e) => {
        set(true);
        try {
          await run(e.currentTarget);
        } finally {
          set(false);
        }
      }}
    >
      {archived ? (
        <>
          <Undo2 size={18} />
          {hi ? "बहाल करें" : "Restore"}
        </>
      ) : (
        <Trash2 size={19} />
      )}
    </AnimatedButton>
  );
}
