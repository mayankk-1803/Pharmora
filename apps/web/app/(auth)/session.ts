import { accountChanged } from "@/pwa/drafts";
export type Clock = {
  scope: string;
  last: number;
  now: number;
  deadline: number;
  absolute: number;
  warningMs: number;
};
export const session = {
  clock: undefined as Clock | undefined,
  offset: 0,
  ending: false,
  controller: new AbortController(),
};
export const remaining = () =>
  session.clock
    ? session.clock.deadline - Date.now() - session.offset
    : Infinity;
export function acceptClock(clock: Clock) {
  if (!clock || session.ending) return;
  const old = session.clock;
  if (old && old.scope !== clock.scope) {
    endSession("changed", false);
    return;
  }
  if (old && (clock.now < old.now || clock.last < old.last)) return;
  session.clock = clock;
  session.offset = clock.now - Date.now();
  window.dispatchEvent(new Event("pharmora-clock"));
}
export function announce(action: "updated" | "logout") {
  const scope = session.clock?.scope;
  if (!scope) return;
  const key = "pharmora-idle-" + scope;
  try {
    localStorage.setItem(key, action + ":" + Date.now());
    localStorage.removeItem(key);
  } catch {}
  try {
    const channel = new BroadcastChannel(key);
    channel.postMessage(action);
    channel.close();
  } catch {}
}
export function endSession(reason = "expired", broadcast = true) {
  if (session.ending) return;
  session.ending = true;
  if (broadcast) announce("logout");
  session.controller.abort();
  document.documentElement.dataset.signedOut = "";
  document
    .querySelectorAll<HTMLDialogElement>("dialog[open]")
    .forEach((d) => d.close());
  if (reason !== "changed") void accountChanged();
  location.replace("/login" + (reason ? "?session=" + reason : ""));
}
export function expired() {
  return remaining() <= 0 &&
    session.clock &&
    session.clock.deadline < session.clock.absolute
    ? "idle"
    : "expired";
}
