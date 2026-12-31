export type Ticket = {
  endpoint: string;
  intent: string;
  fields: Record<string, string>;
  expiresAt: string;
};
export function metadata(file: File) {
  const ext = /\.(xlsx|csv|jpe?g|png|webp|pdf)$/i.exec(file.name)?.[0];
  if (!ext) throw Error("Unsupported file type. Choose a supported file.");
  if (!file.size || file.size > 10485760)
    throw Error("Choose a nonempty file up to 10 MB.");
  return {
    filename:
      (file.name
        .slice(0, -ext.length)
        .replace(/[^\p{L}\p{N} _-]/gu, "_")
        .slice(0, 72) || "upload") + ext,
    bytes: file.size,
  };
}
export function transfer(
  ticket: Ticket,
  file: File,
  signal: AbortSignal,
  progress?: (p: number) => void,
) {
  const { endpoint, fields, intent } = ticket;
  if (
    !/^https:\/\/api\.cloudinary\.com\/v1_1\/[\w-]+\/raw\/upload$/.test(
      endpoint,
    ) ||
    fields.type !== "authenticated" ||
    fields.overwrite !== "false" ||
    !fields.public_id ||
    !fields.signature
  )
    throw Error("Invalid upload configuration. Contact support.");
  if (Date.parse(ticket.expiresAt) <= Date.now())
    throw Error("Upload expired. Retry with the file.");
  return new Promise<{ intent: string; assetId: string }>((resolve, reject) => {
    signal.throwIfAborted();
    const body = new FormData();
    for (const [key, value] of Object.entries(fields)) body.append(key, value);
    body.append("file", file, "upload." + file.name.split(".").pop());
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.withCredentials = false;
    xhr.responseType = "json";
    xhr.timeout = 120000;
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    xhr.onabort = () => reject(Error("Upload cancelled."));
    xhr.onerror = () =>
      reject(Error("Upload interrupted. Check your connection and retry."));
    xhr.ontimeout = () =>
      reject(Error("Upload timed out. Retry with a stable connection."));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total)
        progress?.(Math.min(99, Math.floor((100 * e.loaded) / e.total)));
    };
    xhr.onload = () => {
      const r = xhr.response;
      if (
        xhr.status !== 200 ||
        !r?.asset_id ||
        r.public_id !== fields.public_id ||
        r.type !== "authenticated" ||
        r.resource_type !== "raw" ||
        r.existing
      ) {
        reject(
          Error(
            xhr.status === 413
              ? "File exceeds the allowed size."
              : "Cloudinary rejected the upload. Retry or contact support.",
          ),
        );
        return;
      }
      progress?.(100);
      resolve({ intent, assetId: r.asset_id });
    };
    xhr.send(body);
  });
}
