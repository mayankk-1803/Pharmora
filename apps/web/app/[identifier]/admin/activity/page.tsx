"use client";
import { useState } from "react";
import { Button, Card } from "@pharmora/ui";
import { useCopy, useIndia } from "@/i18n/copy";
import { useResource, control } from "../controls";
import { Category } from "../../_reports/category";
type Log = {
  _id: string;
  event: string;
  summary: string;
  category: string;
  createdAt: string;
};
export default function Activity() {
  const ui = useCopy(),
    india = useIndia();
  const [page, go] = useState(1),
    [query, set] = useState("");
  const { value, pending, reload } = useResource<{
    items: Log[];
    total: number;
  }>("activity?page=" + page + "&" + query);
  return (
    <div className="grid gap-5">
      <h1 className="font-bold text-3xl">{ui("Activity history")}</h1>
      <Card className="p-4">
        <form
          className="flex flex-wrap gap-3 items-end text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            const params = new URLSearchParams();
            new FormData(e.currentTarget).forEach((v, k) => {
              if (typeof v === "string" && v.trim()) params.set(k, v.trim());
            });
            go(1);
            set(params.toString());
            reload();
          }}
        >
          <label className="flex-1 min-w-36">
            {ui("Search")}
            <input name="q" className={control} type="search" maxLength={80} />
          </label>
          <Category />
          <label>
            {ui("From date")}
            <input name="from" type="date" className={control} />
          </label>
          <label>
            {ui("Through date")}
            <input name="to" type="date" className={control} />
          </label>
          <Button>{ui("Apply filters")}</Button>
          <Button
            variant="ghost"
            type="reset"
            onClick={() => {
              set("");
              go(1);
            }}
          >
            {ui("Clear filters")}
          </Button>
        </form>
      </Card>
      {!value ? (
        pending
      ) : (
        <Card className="p-5">
          {!value.items.length && <p>{ui("No records found")}</p>}
          {value.items.map((r) => (
            <article
              key={r._id}
              className="flex flex-wrap gap-3 items-center py-4 border-b text-sm"
            >
              <span className="rounded-xl bg-muted px-3 py-1">
                {ui(r.category)}
              </span>
              <div className="mr-auto">
                <strong>{ui(r.summary)}</strong>
                <code className="block text-xs text-secondary wrap-anywhere">
                  {r.event}
                </code>
              </div>
              <time>{india.stamp(r.createdAt)}</time>
            </article>
          ))}
          <div className="flex items-center justify-between pt-4 text-sm">
            <Button
              variant="ghost"
              disabled={page === 1}
              onClick={() => go(page - 1)}
            >
              {ui("Previous")}
            </Button>
            {page} · {india.number(value.total)}
            <Button
              variant="ghost"
              disabled={page * 15 >= value.total}
              onClick={() => go(page + 1)}
            >
              {ui("Next")}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
