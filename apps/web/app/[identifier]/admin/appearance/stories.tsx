import { Removal } from "../removal";
import type {
  Design,
  Story,
  Gallery,
  Images,
} from "../../../../../../packages/types/studio";
import { useState } from "react";
import Image from "next/image";
import { useIndia } from "@/i18n/copy";
const templates = [
  ["Introduction", "परिचय"],
  ["About the pharmacy", "फ़ार्मेसी के बारे में"],
  ["Our story", "हमारी कहानी"],
  ["Established", "स्थापना"],
  ["Founder", "संस्थापक"],
  ["Mission", "उद्देश्य"],
  ["Vision", "दृष्टि"],
  ["Services", "सेवाएँ"],
  ["Facilities", "सुविधाएँ"],
  ["Areas served", "सेवा क्षेत्र"],
  ["Our team", "हमारी टीम"],
  ["Hospital association", "अस्पताल से संबंध"],
  ["Custom section", "अन्य जानकारी"],
];
export const gallery = [
  "gallery1",
  "gallery2",
  "gallery3",
  "gallery4",
] as const;
export function Stories({
  d,
  update,
  images,
  remove,
}: {
  remove: (key: string, restore: boolean) => Promise<() => void>;
  d: Design;
  update: (p: Partial<Design>) => void;
  images: Images;
}) {
  const rows = d.stories ?? [],
    [pick, choose] = useState(0),
    { hindi } = useIndia();
  const put = (stories: Story[]) => update({ stories });
  function move(i: number, j: number) {
    if (!rows[i] || !rows[j] || i === j) return;
    const list = rows.slice();
    list.splice(j, 0, ...list.splice(i, 1));
    put(list);
  }
  const input = "block border p-2 w-full bg-card rounded-lg";
  return (
    <div className="grid gap-3">
      {(["aboutTitle", "aboutTitleHi", "subtitle", "subtitleHi"] as const).map(
        (key, i) => (
          <label key={key}>
            {["Page title", "शीर्षक", "Subtitle", "उपशीर्षक"][i]}
            <input
              className={input}
              maxLength={i < 2 ? 100 : 240}
              value={d[key] ?? ""}
              onChange={(e) => update({ [key]: e.target.value })}
            />
          </label>
        ),
      )}
      <label>
        Primary pharmacy photo
        <select
          className={input}
          value={d.primaryPhoto ?? "heroImage"}
          onChange={(e) =>
            update({ primaryPhoto: e.target.value as Design["primaryPhoto"] })
          }
        >
          <option value="heroImage">Hero image</option>
          {gallery.map((g, i) => (
            <option key={g} value={g} disabled={!images[g]}>
              Gallery {i + 1}
            </option>
          ))}
        </select>
      </label>
      <p>
        Use **bold** and line breaks. Only enabled sections with text appear.
        Gallery photos are public after publishing.
      </p>
      {rows.map((row, i) => {
        const patch = (v: Partial<Story>) =>
          put(rows.map((r) => (r.id === row.id ? { ...r, ...v } : r)));
        return (
          <details
            data-record={"theme/story-" + row.id}
            className="border rounded-xl p-2"
            data-order=""
            key={row.id}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("application/story"))
                e.preventDefault();
            }}
            onDrop={(e) => {
              const id = e.dataTransfer.getData("application/story");
              move(
                rows.findIndex((r) => r.id === id),
                i,
              );
            }}
          >
            <summary
              draggable
              onDragStart={(e) =>
                e.dataTransfer.setData("application/story", row.id)
              }
              className="cursor-grab font-semibold py-2"
            >
              {i + 1}. {(hindi && row.titleHi) || row.title || "Section"}
            </summary>
            <div className="grid gap-2">
              <label>
                <input
                  type="checkbox"
                  checked={row.enabled}
                  onChange={(e) => patch({ enabled: e.target.checked })}
                />{" "}
                Show section
              </label>
              {(["title", "titleHi", "body", "bodyHi"] as const).map(
                (key, j) => (
                  <label key={key}>
                    {["Heading", "शीर्षक", "Description", "विवरण"][j]}
                    <textarea
                      className={input}
                      rows={j < 2 ? 1 : 5}
                      maxLength={j < 2 ? 100 : 1500}
                      value={row[key]}
                      onChange={(e) => patch({ [key]: e.target.value })}
                    />
                  </label>
                ),
              )}
              <label>
                Photo
                <select
                  className={input}
                  value={row.image ?? ""}
                  onChange={(e) =>
                    patch({
                      image: (e.target.value || undefined) as
                        Gallery | undefined,
                    })
                  }
                >
                  <option value="">No photo</option>
                  {gallery.map((g, n) => (
                    <option key={g} value={g} disabled={!images[g]}>
                      Gallery {n + 1}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={row.right}
                  onChange={(e) => patch({ right: e.target.checked })}
                />{" "}
                Photo on right
              </label>
              <div className="flex justify-between">
                <button disabled={!i} onClick={() => move(i, i - 1)}>
                  Move up
                </button>
                <button disabled={!rows[i + 1]} onClick={() => move(i, i + 1)}>
                  Down
                </button>
                <Removal
                  path={"theme/story-" + row.id}
                  name={row.title || row.titleHi || "Section"}
                  studio={(undo) => remove("story-" + row.id, undo)}
                />
              </div>
            </div>
          </details>
        );
      })}
      <select
        className={input}
        aria-label="Section type"
        value={pick}
        onChange={(e) => choose(Number(e.target.value))}
      >
        {templates.map((pair, i) => (
          <option key={i} value={i}>
            {pair[+hindi]}
          </option>
        ))}
      </select>
      <button
        className="border rounded-xl p-2"
        disabled={rows.length >= 16}
        onClick={() =>
          put([
            ...rows,
            {
              id: crypto.randomUUID(),
              title: templates[pick][0],
              titleHi: templates[pick][1],
              body: "",
              bodyHi: "",
              right: !!(rows.length % 2),
              enabled: true,
            },
          ])
        }
      >
        + {hindi ? "अनुभाग जोड़ें" : "Add section"}
      </button>
      {gallery.map(
        (g) =>
          images[g] && (
            <Image
              key={g}
              data-record={"preview/" + g}
              unoptimized
              width={300}
              height={200}
              src={images[g]}
              alt={g}
              className="w-full h-auto rounded-xl"
            />
          ),
      )}
    </div>
  );
}
