"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useCopy, useIndia } from "@/i18n/copy";
import type { PharmacySite, WebMedicine } from "@pharmora/types";
import { query, type Search } from "./routes";
import styles from "./website.module.css";
type Match = Pick<WebMedicine, "name" | "generic" | "form">;
export function Suggestions({
  site,
  preview,
  directory = false,
  search,
  field,
}: {
  site: PharmacySite;
  preview: boolean;
  directory?: boolean;
  search: Search;
  field: string;
}) {
  const ui = useCopy(),
    { hindi } = useIndia(),
    id = useId(),
    ref = useRef<HTMLInputElement>(null);
  const [busy, wait] = useState(false);
  const [term, type] = useState(""),
    [items, set] = useState<Match[]>([]),
    [index, select] = useState(-1),
    [note, report] = useState("");
  const slug = site.slug,
    local = preview ? site.medicines?.items : undefined;
  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (directory) wait(true);
      try {
        const form = ref.current?.form;
        const params = form ? new FormData(form) : null;
        const category = String(params?.get("category") || ""),
          dosage = String(params?.get("form") || "");
        let rows: WebMedicine[];
        if (preview) {
          rows = (local ?? []).filter(
            (m) =>
              (!category || m.category === category) &&
              (!dosage || m.form === dosage) &&
              [m.name, m.generic, m.composition].some((text) =>
                text.toLowerCase().includes(term.toLowerCase()),
              ),
          );
        } else {
          const qs = query("medicines", { q: term, category, form: dosage });
          const res = await fetch(
            "/api/v1/public/pharmacies/" +
              encodeURIComponent(slug) +
              "/medicines?" +
              qs,
            {
              cache: "no-store",
              credentials: "omit",
              redirect: "error",
              signal: controller.signal,
            },
          );
          if (!res.ok) throw Error();
          const data: PharmacySite = await res.json();
          if (
            data.slug !== slug ||
            data.status !== "PUBLISHED" ||
            !data.publication ||
            !data.medicines
          )
            throw Error();
          rows = data.medicines.items;
        }
        if (controller.signal.aborted) return;
        set(
          rows
            .slice(0, 5)
            .map(({ name, generic, form }) => ({ name, generic, form })),
        );
        if (!rows.length)
          report(
            hindi
              ? "कोई सुझाव नहीं। पूरी सूची में खोजें।"
              : "No suggestions. Search the full directory.",
          );
      } catch {
        if (!controller.signal.aborted)
          report(
            hindi
              ? "सुझाव उपलब्ध नहीं हैं।"
              : "Suggestions unavailable. You can still search.",
          );
      } finally {
        if (!controller.signal.aborted) wait(false);
      }
    }, 320);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, slug, preview, local, hindi, directory]);
  function reset(value = "") {
    wait(false);
    type(value.trim());
    select(-1);
    set([]);
    report("");
  }
  function choose(m: Match) {
    const input = ref.current!;
    input.value = m.name.slice(0, 80);
    reset();
    input.form?.requestSubmit();
  }
  const open = items.length > 0;
  return (
    <div className={styles.lookup}>
      <input
        ref={ref}
        name="q"
        className={field}
        type="search"
        maxLength={80}
        autoComplete="off"
        defaultValue={search.q}
        role="combobox"
        aria-label={ui("Search medicines")}
        placeholder={ui("Brand, generic or ingredient")}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={index >= 0 ? id + index : undefined}
        onChange={(e) => reset(e.target.value)}
        onBlur={() => reset()}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            reset();
            return;
          }
          if (!open) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const next =
              e.key === "ArrowDown"
                ? (index + 1) % items.length
                : index <= 0
                  ? items.length - 1
                  : index - 1;
            select(next);
            document
              .getElementById(id + next)
              ?.scrollIntoView({ block: "nearest" });
          } else if (e.key === "Enter" && index >= 0) {
            e.preventDefault();
            choose(items[index]);
          }
        }}
      />
      {open && (
        <ul id={id} role="listbox" aria-label={ui("Search medicines")}>
          {items.map((m, i) => (
            <li
              role="option"
              aria-selected={index === i}
              id={id + i}
              key={i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(m)}
            >
              <strong>{m.name}</strong>
              <small>
                {m.generic} · {m.form}
              </small>
            </li>
          ))}
        </ul>
      )}
      {busy && (
        <div className={styles.suggestLoading} role="status">
          <span className="sr-only">
            {hindi ? "खोज जारी है" : "Searching medicines"}
          </span>
          <i />
          <i />
        </div>
      )}
      <span role="status">{note}</span>
    </div>
  );
}
