import type { Store } from "../auth/store";
import type { Scope } from "../management/scope";
import { design, readable, withPlatformDefaults } from "../themes/design";
import type { Design, Images } from "../../../../packages/types/studio";
import { windowDates } from "../management/rules";

export function credentialFilter(staff: boolean) {
  const { today } = windowDates("Asia/Kolkata", 0);
  const started = (field: string) => ({
    $or: [{ [field]: null }, { [field]: { $lte: today } }],
  });
  return {
    status: "ACTIVE",
    archivedAt: null,
    publicVersion: { $gte: 0 },
    $expr: { $eq: ["$publicVersion", "$version"] },
    $and: [
      started("issued"),
      {
        $or: [
          { validity: "NONE", due: { $in: ["", null] } },
          { validity: { $in: ["EXPIRY", "RENEWAL"] }, due: { $gte: today } },
        ],
      },
      ...(staff
        ? [
            started("start"),
            { $or: [{ end: { $in: ["", null] } }, { end: { $gte: today } }] },
          ]
        : []),
    ],
  };
}
export const slots = [
  "logo",
  "heroImage",
  "gallery1",
  "gallery2",
  "gallery3",
  "gallery4",
] as const;
export function checked(input: unknown, revision?: number | null) {
  const result = design.safeParse(input);
  return result.success &&
    readable(result.data.footerBackground, result.data.footerText)
    ? withPlatformDefaults(result.data, revision)
    : null;
}
// Snapshots hold references only. Recheck approval, slot, ownership and attachment on every read.
export async function resolveImages(
  db: Store,
  scope: Scope,
  themeId: string,
  d: Design,
  live: boolean,
) {
  const images: Images = {};
  for (const slot of slots) {
    if (!d[slot]) continue;
    const asset = await db.assets
      .findOne({
        ...scope,
        kind: "theme",
        owner: themeId,
        slot,
        _id: d[slot],
        phase: "ATTACHED",
        providerId: { $type: "string" },
        publicationApproved: live ? true : { $ne: false },
      })
      .select("+publicThumbnail")
      .lean();
    const src = asset?.publicThumbnail;
    if (src && /^data:image\/webp;base64,[a-zA-Z0-9+/]+=*$/.test(src))
      images[slot] = src;
  }
  return images;
}
