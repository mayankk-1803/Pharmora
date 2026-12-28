import en from "./en.json";
function normalized(label: string) {
  return label
    .replace(/[_\s]+/g, " ")
    .trim()
    .toLowerCase();
}
const ids = new Map(Object.entries(en).map(([k, v]) => [normalized(v), k]));
// Only for interface labels and built-in error messages. Do not pass tenant record values.
export function lookup(source: string, read: (key: string) => string): string {
  const key = ids.get(normalized(source));
  if (key) return source.replace(source.trim(), () => read(key));
  if (source.includes(" · "))
    return source
      .split(" · ")
      .map((part) => lookup(part, read))
      .join(" · ");
  if (source.endsWith(" *")) return lookup(source.slice(0, -2), read) + " *";
  if (/^Invalid (input|option|format)|^Too (big|small)/.test(source))
    return read("Check_this_field");
  return source;
}
