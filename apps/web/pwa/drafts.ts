// Only sealed movements and opaque scope identifiers are persisted.
const marker = "pharmora-stock-owner";
export const currentMarker = () => localStorage.getItem(marker);
const encoder = new TextEncoder();
async function tag(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", encoder.encode(value)),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("pharmora-stock-v1", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("pending");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error("Local drafts unavailable."));
  });
}
async function transact<T>(
  action: (store: IDBObjectStore) => IDBRequest<T>,
  owner?: string,
) {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("pending", "readwrite");
      tx.onabort = () => reject(Error("Local drafts unavailable."));
      if (owner && localStorage.getItem(marker) !== owner) {
        tx.abort();
        return;
      }
      const request = action(tx.objectStore("pending"));
      tx.oncomplete = () => resolve(request.result);
    });
  } finally {
    db.close();
  }
}
export async function accountChanged(user?: string) {
  try {
    const old = localStorage.getItem(marker);
    if (!old && user) return;
    if (user && old === (await tag(user))) return;
    localStorage.removeItem(marker);
    if (typeof indexedDB !== "undefined")
      await transact((store) => store.clear());
  } catch {
    /* Storage restrictions must never prevent logout. */
  }
}
export function watchAccount(reset: () => void) {
  const listener = (event: StorageEvent) => {
    if (event.key === null || (event.key === marker && event.oldValue)) reset();
  };
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}
export type Draft = {
  item: string;
  name: string;
  batch?: string;
  created: number;
  body: {
    idempotencyKey: string;
    type: string;
    reason: string;
    unit: string;
    quantity: number;
    expectedVersion: number;
    batchId?: string;
    expectedBatchVersion?: number;
  };
};
type Sealed = { iv: Uint8Array<ArrayBuffer>; bytes: ArrayBuffer };
export async function unlock(
  user: string,
  encoded: string,
  previousMarker: string | null,
) {
  const owner = await tag(user),
    prefix = (await tag(encoded)) + ":";
  const key = await crypto.subtle.importKey(
    "raw",
    Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  const previous = localStorage.getItem(marker);
  if ((previous && previous !== owner) || previous !== previousMarker)
    throw Error("Account changed.");
  localStorage.setItem(marker, owner);
  const range = IDBKeyRange.bound(prefix, prefix + "~");
  return {
    async put(d: Draft) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const bytes = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        encoder.encode(JSON.stringify(d)),
      );
      await transact(
        (store) => store.put({ iv, bytes }, prefix + d.body.idempotencyKey),
        owner,
      );
    },
    async list() {
      const rows: Sealed[] = await transact(
        (store) => store.getAll(range),
        owner,
      );
      const drafts = await Promise.all(
        rows.map(async (row) => {
          const data = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: row.iv },
            key,
            row.bytes,
          );
          const draft: Draft = JSON.parse(new TextDecoder().decode(data));
          return draft;
        }),
      );
      if (currentMarker() !== owner) throw Error("Account changed.");
      return drafts;
    },
    remove: (d: Draft) =>
      transact((store) => store.delete(prefix + d.body.idempotencyKey), owner),
    count: () => transact((store) => store.count(range), owner),
  };
}
export type Vault = Awaited<ReturnType<typeof unlock>>;
export async function optedIn(user: string) {
  try {
    return (
      !!localStorage.getItem(marker) &&
      localStorage.getItem(marker) === (await tag(user))
    );
  } catch {
    return false;
  }
}
