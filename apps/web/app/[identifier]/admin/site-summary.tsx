"use client";
import { useCopy } from "@/i18n/copy";
import { CurtainLink as Link } from "@/app/transitions";
import { useOwner } from "./controls";
import { websiteState } from "./sections";
import { useState } from "react";
export function WebsiteCard({ ready }: { ready: boolean }) {
  const { data, base } = useOwner(),
    ui = useCopy(),
    site = data.website,
    live = site?.status === "PUBLISHED";
  const [feedback, set] = useState("");
  return (
    <section className="surface site-summary">
      <div className="cluster">
        <h2 className="mr-auto">
          {ui("My Website")} · {ui(websiteState(site?.status))}
        </h2>
        <strong>
          {ui("Pharmacy setup")} · {data.setup.percentage}%
        </strong>
      </div>
      {site && <p className="break-all">{site.publicPath}</p>}
      <progress
        aria-label={ui("Pharmacy setup")}
        className="w-full accent-plum-300"
        max={100}
        value={data.setup.percentage}
      />
      <div className="cluster">
        <Link href={base + "/website-preview"}>{ui("Preview website")}</Link>
        <Link href={base + "/publishing"}>
          {ui(
            live
              ? "Update website"
              : ready && site?.status !== "SUSPENDED"
                ? "Publish website"
                : "Publishing",
          )}{" "}
          ↗
        </Link>
        {live && (
          <>
            <a target="_blank" rel="noopener noreferrer" href={site.publicPath}>
              {ui("View live website")} ↗
            </a>
            <button
              onClick={async () => {
                const url = new URL(site.publicPath, location.origin).href;
                try {
                  if (navigator.share) await navigator.share({ url });
                  else {
                    await navigator.clipboard.writeText(url);
                    set(ui("Copied"));
                  }
                } catch (e) {
                  if (!(e instanceof Error && e.name === "AbortError"))
                    set(url);
                }
              }}
            >
              {ui("Share website")}
            </button>
          </>
        )}
      </div>
      <output>{feedback}</output>
    </section>
  );
}
