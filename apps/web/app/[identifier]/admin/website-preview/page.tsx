"use client";
import { useCopy } from "@/i18n/copy";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Monitor, Smartphone, RefreshCw, Settings2 } from "lucide-react";
import { Button } from "@pharmora/ui";
import type { PharmacySite, SitePage } from "@pharmora/types";
import { Title, useResource } from "../controls";
import { Renderer, type Navigate } from "../../_site/renderer";
import { query, type Search } from "../../_site/routes";
import type { Draft } from "../../../../../../packages/types/studio";
import { Display } from "./display";
export default function Preview() {
  const ui = useCopy();

  const display = useSearchParams().get("display"),
    medicines = display === "medicines";
  const [page, setPage] = useState<SitePage>(
      medicines ? "medicines" : display === "credentials" ? "about" : "home",
    ),
    [search, setSearch] = useState<Search>({}),
    [choice, size] = useState<boolean>(),
    [narrow, setNarrow] = useState(true),
    [editing, edit] = useState(medicines || display === "credentials");
  const frame = useRef<HTMLDivElement>(null);
  const mobile = choice ?? narrow;
  useEffect(() => {
    const box = frame.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) =>
      setNarrow(entry.contentRect.width < 1080),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const draft = useResource<Draft>("theme");
  const params = query(page, search);
  const { value, pending, reload } = useResource<PharmacySite>(
    "website/preview?section=" + page + (params ? "&" + params : ""),
  );
  const navigate: Navigate = (p, q) => {
    setPage(p);
    setSearch(q);
    frame.current?.scrollIntoView({ block: "start" });
    frame.current?.focus({ preventScroll: true });
  };
  return (
    <div className="min-w-0 grid gap-5">
      <Title
        title={ui("Website preview")}
        subtitle={ui(
          "Private owner view · Changes to display preferences do not publish your site.",
        )}
      >
        <Button
          variant="ghost"
          aria-expanded={editing}
          onClick={() => edit(!editing)}
        >
          <Settings2 size={17} />
          {editing ? ui("Close preferences") : ui("Display preferences")}
        </Button>
      </Title>
      {editing && <Display updated={reload} />}
      <div className="flex flex-wrap items-center gap-2">
        <span className="bg-muted px-3 py-2 rounded-xl font-semibold mr-auto">
          {value?.status ?? ui("Private")} {ui("· Preview")}
        </span>
        <Button
          variant={mobile ? "ghost" : "default"}
          data-subnav=""
          aria-pressed={!mobile}
          onClick={() => size(false)}
        >
          <Monitor size={17} />
          {ui("Desktop")}
        </Button>
        <Button
          variant={mobile ? "default" : "ghost"}
          data-subnav=""
          aria-pressed={mobile}
          onClick={() => size(true)}
        >
          <Smartphone size={17} />
          {ui("Mobile")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            reload();
            draft.reload();
          }}
        >
          <RefreshCw size={16} />
          {ui("Refresh preview")}
        </Button>
      </div>
      <div
        className="min-w-0 overflow-x-auto rounded-2xl border bg-muted p-1.5"
        tabIndex={0}
        role="region"
        aria-label={ui("Website preview")}
        ref={frame}
      >
        <div
          className={
            mobile ? "mx-auto w-full max-w-[390px] shadow-lg" : "min-w-[1080px]"
          }
        >
          {value && draft.value ? (
            <Renderer
              key={page + params}
              site={value}
              draft={draft.value}
              page={page}
              search={search}
              navigate={navigate}
            />
          ) : value ? (
            draft.pending
          ) : (
            pending
          )}
        </div>
      </div>
    </div>
  );
}
