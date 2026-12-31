"use client";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "react-toastify";
import { GripVertical, ArrowLeft, ArrowRight } from "lucide-react";
import { useIndia } from "@/i18n/copy";
export function Widgets({
  scope,
  children,
}: {
  scope: string;
  children: ReactNode[];
}) {
  const storage = "pharmora:widgets:" + scope + ":" + children.length;
  return (
    <OrderedWidgets key={storage} storage={storage}>
      {children}
    </OrderedWidgets>
  );
}
function OrderedWidgets({
  storage,
  children,
}: {
  storage: string;
  children: ReactNode[];
}) {
  const [order, set] = useState<number[]>(() => {
      try {
        const ids = JSON.parse(localStorage.getItem(storage) || "[]");
        if (
          Array.isArray(ids) &&
          new Set(ids).size === children.length &&
          ids.length === children.length &&
          ids.every((v) => Number.isInteger(v) && v >= 0 && v < children.length)
        )
          return ids;
      } catch {}
      return [];
    }),
    [over, hover] = useState(-1),
    { hindi } = useIndia();
  useEffect(() => {
    return () => {
      toast.dismiss(storage);
    };
  }, [storage, children.length]);
  const list =
    order.length === children.length ? order : children.map((_, i) => i);
  function persist(ids: number[]) {
    set(ids);
    try {
      localStorage.setItem(storage, JSON.stringify(ids));
    } catch {}
  }
  function move(i: number, j: number) {
    if (i === j || list[i] === undefined || list[j] === undefined) return;
    const next = list.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    persist(next);
    toast.dismiss(storage);
    toast(
      ({ closeToast }) => (
        <div>
          {hindi ? "क्रम बदला" : "Widgets moved"}{" "}
          <button
            className="font-bold underline"
            onClick={() => {
              persist(list);
              closeToast();
            }}
          >
            {hindi ? "पूर्ववत करें" : "Undo"}
          </button>
        </div>
      ),
      {
        toastId: storage,
        autoClose: 6000,
        closeOnClick: false,
        hideProgressBar: false,
      },
    );
  }
  return (
    <div className="kpis">
      {list.map((id, i) => (
        <div
          data-order=""
          key={id}
          className={over === i ? "outline rounded-lg" : ""}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes("application/widget")) {
              e.preventDefault();
              hover(i);
            }
          }}
          onDragLeave={() => hover(-1)}
          onDrop={(e) => {
            hover(-1);
            const value = e.dataTransfer.getData("application/widget");
            if (value) move(+value, i);
          }}
        >
          {children[id]}
          <div className="flex items-center gap-2 mt-2">
            <span
              className="cursor-grab"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("application/widget", String(i));
                e.dataTransfer.setDragImage(
                  e.currentTarget.parentElement!.parentElement!,
                  14,
                  14,
                );
              }}
              onDragEnd={() => hover(-1)}
            >
              <GripVertical size={16} />
            </span>
            {[-1, 1].map((n) => (
              <button
                key={n}
                className="p-2 disabled:opacity-30"
                disabled={list[i + n] === undefined}
                onClick={() => move(i, i + n)}
                aria-label={
                  (hindi ? "स्थान बदलें" : "Move widget") +
                  " " +
                  (i + 1) +
                  (n < 0 ? " ←" : " →")
                }
              >
                {n < 0 ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
