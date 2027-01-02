import {
  AnimatedButton,
  useActionGroup,
  useSuccess,
} from "@/app/action-motion";
import { useNow } from "next-intl";
import { useEffect, useState } from "react";
import { useCopy, useIndia } from "@/i18n/copy";
import { message } from "@/app/errors";
import type { Call } from "./super-admin/model";
import { CurtainLink as Link } from "@/app/transitions";
import { Button } from "@pharmora/ui";
const topics = {
  profile: "Pharmacy Details",
  inventory: "My Medicines",
  imports: "Upload Medicine List",
  licences: "Drug Licences",
  pharmacists: "Pharmacists",
  appearance: "Customize Website",
  publishing: "My Website",
};
type Topic = keyof typeof topics;
type Ticket = {
  _id: string;
  topic: Topic;
  answer?: Topic;
  state: string;
  expiresAt: string;
};
type Product = {
  _id: string;
  product: Record<string, string | number | null>;
  source: string;
  revision: number;
};
export function Assistance({ call, base }: { call: Call; base?: string }) {
  const ui = useCopy(),
    { hindi } = useIndia(),
    t = (en: string, hi: string) => (hindi ? hi : en);
  const now = useNow({ updateInterval: 60000 });
  const [rows, set] = useState<Ticket[]>([]),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [n, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    call<Ticket[]>("assistance")
      .then((v) => {
        if (live) set(v);
      })
      .catch((e) => {
        if (live) fail(message(e));
      });
    return () => {
      live = false;
    };
  }, [call, n]);
  const actions = useActionGroup();
  async function send(body: {
    id?: string;
    action?: string;
    [key: string]: unknown;
  }) {
    if (busy) return;
    actions.begin((body.id ?? "new") + (body.action ?? ""));
    lock(true);
    fail("");
    try {
      await call("assistance", body);
      await actions.complete();
      refresh((v) => v + 1);
    } catch (e) {
      fail(message(e));
    } finally {
      actions.end();
      lock(false);
    }
  }
  const select = (
    <select
      name="topic"
      className="p-3 rounded-xl bg-card border max-w-full"
      aria-label={t("Topic", "विषय")}
    >
      {Object.entries(topics).map(([k, v]) => (
        <option key={k} value={k}>
          {ui(v)}
        </option>
      ))}
    </select>
  );
  return (
    <section id="request" className="surface grid gap-3 scroll-mt-24">
      <h2>
        {base
          ? t("Request setup help", "सेटअप में मदद लें")
          : t("Client Onboarding", "ग्राहक सेटअप")}
      </h2>
      {base && (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send({
              topic: new FormData(e.currentTarget).get("topic"),
              authorize: true,
            });
          }}
        >
          {select}
          <label>
            <input required type="checkbox" />{" "}
            {t(
              "Share only this topic for 24 hours so support can suggest a next step. No account access.",
              "अगले चरण का सुझाव पाने के लिए केवल यह विषय 24 घंटे साझा करें। खाते का ऐक्सेस नहीं दिया जाएगा।",
            )}
          </label>
          <AnimatedButton
            {...actions.props("new")}
            disabled={busy}
            type="submit"
          >
            {t("Request guidance", "मार्गदर्शन माँगें")}
          </AnimatedButton>
        </form>
      )}
      <Button
        variant="ghost"
        disabled={busy}
        onClick={() => {
          fail("");
          refresh((v) => v + 1);
        }}
      >
        {ui("Refresh")}
      </Button>
      {error && <p role="alert">{error}</p>}
      {rows.map((row) => {
        const open = ["ASSIGNED", "OPEN", "ANSWERED"].includes(row.state),
          expired = open && Date.parse(row.expiresAt) <= now.getTime();
        return (
          <div className="border-t py-3 grid gap-2" key={row._id}>
            <strong>
              {ui(topics[row.topic])} ·{" "}
              {expired
                ? ui("Expired")
                : hindi
                  ? (
                      {
                        OPEN: "अनुरोध भेजा",
                        ASSIGNED: "सौंपा गया",
                        ANSWERED: "जवाब मिला",
                        ACCEPTED: "स्वीकृत",
                        REVOKED: "अनुमति वापस ली",
                      } as Record<string, string>
                    )[row.state]
                  : row.state}
            </strong>
            <small>
              {new Date(row.expiresAt).toLocaleString(
                hindi ? "hi-IN" : "en-IN",
              )}
            </small>
            {base && row.answer && row.state !== "REVOKED" && (
              <Link className="underline" href={base + "/" + row.answer}>
                {t("Suggested next step", "सुझाया गया अगला चरण")} ·{" "}
                {ui(topics[row.answer])}
              </Link>
            )}
            {!expired &&
              open &&
              (base ? (
                <>
                  {row.answer && (
                    <AnimatedButton
                      {...actions.props(row._id + "ACCEPTED")}
                      disabled={busy}
                      onClick={() => send({ id: row._id, action: "ACCEPTED" })}
                    >
                      {t("Accept suggestion", "सुझाव स्वीकार करें")}
                    </AnimatedButton>
                  )}
                  <AnimatedButton
                    {...actions.props(row._id + "REVOKED")}
                    variant="ghost"
                    disabled={busy}
                    onClick={() => send({ id: row._id, action: "REVOKED" })}
                  >
                    {t("Revoke", "अनुमति वापस लें")}
                  </AnimatedButton>
                </>
              ) : row.state === "OPEN" ? (
                <AnimatedButton
                  {...actions.props(row._id)}
                  disabled={busy}
                  onClick={() => send({ id: row._id })}
                >
                  {t("Assign to me", "मुझे सौंपें")}
                </AnimatedButton>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send({
                      id: row._id,
                      answer: new FormData(e.currentTarget).get("topic"),
                    });
                  }}
                >
                  {select}
                  <AnimatedButton
                    {...actions.props(row._id)}
                    type="submit"
                    disabled={busy}
                  >
                    {t("Suggest next step", "अगला चरण सुझाएँ")}
                  </AnimatedButton>
                </form>
              ))}
          </div>
        );
      })}
    </section>
  );
}
export function Catalogue({
  call,
  pick,
}: {
  call: Call;
  pick?: (product: Product["product"]) => void;
}) {
  const { hindi } = useIndia(),
    t = (en: string, hi: string) => (hindi ? hi : en);
  const tick = useSuccess();
  const [q, search] = useState(""),
    [items, set] = useState<Product[]>([]),
    [error, fail] = useState(""),
    [json, change] = useState(""),
    [busy, lock] = useState(false),
    [status, say] = useState("");
  useEffect(() => {
    if (q.trim().length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      call<Product[]>("catalogue?q=" + encodeURIComponent(q.trim()))
        .then((v) => {
          if (live) set(v);
        })
        .catch((e) => {
          if (live) fail(message(e));
        });
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, call]);
  return (
    <section className="grid gap-2">
      <strong>{t("Master medicine catalogue", "मुख्य दवा सूची")}</strong>
      <input
        className="border bg-card rounded-xl p-3 min-w-0"
        type="search"
        aria-label={t("Search catalogue", "सूची खोजें")}
        maxLength={80}
        placeholder={t(
          "Brand, generic, strength or form",
          "ब्रांड, जेनेरिक, क्षमता या रूप",
        )}
        value={q}
        onChange={(e) => {
          fail("");
          set([]);
          search(e.target.value);
        }}
      />
      {items.map((r) => (
        <div className="guide p-3 rounded-xl bg-muted" key={r._id}>
          <strong>
            {r.product.name} · {r.product.form}
          </strong>
          <p>
            {r.product.composition} · {r.product.manufacturer} ·{" "}
            {r.product.packaging}
          </p>
          <small>
            {r.source} · v{r.revision}
          </small>
          <Button
            type="button"
            onClick={() => {
              if (pick) {
                pick(r.product);
                search("");
                set([]);
              } else
                change(
                  JSON.stringify(
                    {
                      product: r.product,
                      source: r.source,
                      revision: r.revision,
                    },
                    null,
                    2,
                  ),
                );
            }}
          >
            {pick
              ? t("Use details and review", "विवरण भरकर जाँचें")
              : t("Revise", "संशोधन करें")}
          </Button>
          {!pick && (
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                change(
                  JSON.stringify({
                    id: r._id,
                    revision: r.revision,
                    retire: true,
                  }),
                )
              }
            >
              {t("Prepare retirement", "हटाने की तैयारी करें")}
            </Button>
          )}
        </div>
      ))}
      {!pick && (
        <form
          className="grid gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            lock(true);
            say("");
            fail("");
            try {
              const d = JSON.parse(json);
              await call("catalogue", d.retire ? d : { ...d, approved: true });
              tick.mark();
              change("");
              set([]);
              search("");
              say(t("Saved", "सहेजा गया"));
            } catch (e) {
              fail(
                e instanceof SyntaxError
                  ? t("Check JSON formatting", "JSON प्रारूप जाँचें")
                  : message(e),
              );
            } finally {
              lock(false);
            }
          }}
        >
          <textarea
            className="rounded-xl border p-3 bg-card"
            rows={6}
            required
            aria-label="Catalogue JSON"
            value={json}
            placeholder={JSON.stringify({
              source: "",
              revision: 0,
              product: {
                name: "",
                generic: "",
                composition: "",
                manufacturer: "",
                category: "",
                form: "",
                packaging: "",
                baseUnit: "",
              },
            })}
            onChange={(e) => change(e.target.value)}
          />
          <label key={json}>
            <input type="checkbox" required />{" "}
            {t(
              "I reviewed this change, source rights and packaging.",
              "मैंने बदलाव, स्रोत के अधिकार और पैकेजिंग जाँच ली है।",
            )}
          </label>
          <AnimatedButton
            busy={busy}
            success={tick.success}
            type="submit"
            disabled={busy}
          >
            {t("Save catalogue change", "सूची में बदलाव सहेजें")}
          </AnimatedButton>
          <span role="status">{status}</span>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
