import { z } from "zod";
import { Injectable } from "@nestjs/common";
import { Store } from "../auth/store";
import { audit, parse, stale, type Owner } from "../management/scope";
import { medicine, identify, normalize } from "../inventory/rules";
import { text } from "../management/profile";
const id = z.string().regex(/^[a-f0-9]{24}$/);
const topic = z.enum([
  "profile",
  "imports",
  "licences",
  "pharmacists",
  "appearance",
  "publishing",
  "inventory",
]);
const active = () => ({ expiresAt: { $gt: new Date() } });
@Injectable()
export class Assistance {
  constructor(private db: Store) {}
  search(input: unknown) {
    const { q } = parse(z.strictObject({ q: text(80).min(2) }), input);
    const words = normalize(q).split(" ").slice(0, 6);
    return this.db.master
      .find({
        active: true,
        $and: words.map((word) => ({
          search: { $regex: word.replace(/[^a-zA-Z0-9 ]/gu, "\\$&") },
        })),
      })
      .select("product source revision")
      .limit(8)
      .lean();
  }
  manage(actor: string, input: unknown) {
    const d = parse(
      z.union([
        z.strictObject({
          product: medicine,
          source: text(180).min(3),
          approved: z.literal(true),
          revision: z.int().nonnegative(),
        }),
        z.strictObject({
          id,
          revision: z.int().positive(),
          retire: z.literal(true),
        }),
      ]),
      input,
    );
    return this.db.connection.transaction(async () => {
      if ("product" in d) {
        const { identity, search } = identify(d.product);
        const values = {
          identity,
          search: search + " " + normalize(d.product.form),
          product: d.product,
          source: d.source,
          active: true,
        };
        if (!d.revision)
          await this.db.master.create({ ...values, revision: 1 });
        else if (
          !(
            await this.db.master.updateOne(
              { identity, revision: d.revision },
              { $set: values, $inc: { revision: 1 } },
            )
          ).matchedCount
        )
          throw stale();
      } else if (
        !(
          await this.db.master.updateOne(
            { _id: d.id, revision: d.revision, active: true },
            { $set: { active: false }, $inc: { revision: 1 } },
          )
        ).matchedCount
      )
        throw stale();
      await this.db.log("MASTER_CATALOGUE_CHANGED", actor);
      return { saved: true };
    });
  }
  history(o: Owner) {
    return this.db.tickets
      .find({ ...o.scope, userId: o.userId })
      .select("topic state answer expiresAt createdAt")
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
  }
  owner(o: Owner, input: unknown) {
    const d = parse(
      z.union([
        z.strictObject({ topic, authorize: z.literal(true) }),
        z.strictObject({ id, action: z.enum(["REVOKED", "ACCEPTED"]) }),
      ]),
      input,
    );
    const who = { ...o.scope, userId: o.userId };
    return this.db.connection.transaction(async () => {
      if ("topic" in d) {
        const ticket = await this.db.tickets.create({
          ...who,
          topic: d.topic,
          state: "OPEN",
          expiresAt: new Date(Date.now() + 86400000),
        });
        await audit(this.db, o, "HELP_REQUESTED", "assistance", ticket.id);
      } else {
        const ticket = await this.db.tickets.findOneAndUpdate(
          {
            ...who,
            _id: d.id,
            state:
              d.action === "ACCEPTED"
                ? "ANSWERED"
                : { $in: ["OPEN", "ASSIGNED", "ANSWERED"] },
            ...active(),
          },
          { $set: { state: d.action } },
        );
        if (!ticket) throw stale();
        await audit(this.db, o, "HELP_" + d.action, "assistance", d.id);
      }
      return { saved: true };
    });
  }
  queue(actor: string) {
    return this.db.tickets
      .find({
        ...active(),
        $or: [{ state: "OPEN" }, { state: "ASSIGNED", assignee: actor }],
      })
      .select("topic state expiresAt")
      .sort({ expiresAt: 1 })
      .limit(50)
      .lean();
  }
  reply(actor: string, input: unknown) {
    const d = parse(z.strictObject({ id, answer: topic.optional() }), input);
    return this.db.connection.transaction(async () => {
      const ticket = await this.db.tickets.findOneAndUpdate(
        {
          _id: d.id,
          ...active(),
          ...(d.answer
            ? { assignee: actor, state: "ASSIGNED" }
            : { state: "OPEN" }),
        },
        {
          $set: d.answer
            ? { state: "ANSWERED", answer: d.answer }
            : { assignee: actor, state: "ASSIGNED" },
        },
      );
      if (!ticket) throw stale();
      await audit(
        this.db,
        {
          scope: {
            tenantId: String(ticket.tenantId),
            pharmacyId: String(ticket.pharmacyId),
          },
          userId: actor,
        },
        d.answer ? "HELP_ANSWERED" : "HELP_ASSIGNED",
        "assistance",
        d.id,
      );
      return { saved: true };
    });
  }
}
