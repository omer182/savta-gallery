import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db, images, paintingTags, paintings, tags } from "@/db";
import { derivativeUrl, srcSet } from "./imageUrls";
import { paintingHref } from "./slug";
import { thumbhashDataUrl } from "./thumb";

/** One photo of a painting, ready to render. */
export type Shot = {
  /** height / width */
  ratio: number;
  small: string;
  large: string;
  webp: string;
  avif: string;
  /** A tiny blurred data URL of the photo: its colours, for backgrounds. */
  tint: string | null;
};

/** A painting as the trial gallery views need it. */
export type Work = {
  key: string;
  title: string;
  year: number | null;
  medium: string | null;
  href: string;
  /** The canvas alone, falling back to the staged picture. */
  plain: Shot;
  /** The staged picture, when there is one. */
  staged: Shot | null;
};

function shot(r: { hash: string | null; w: number | null; h: number | null; th: string | null }): Shot | null {
  if (!r.hash || !r.w || !r.h) return null;
  return {
    ratio: Math.min(5, Math.max(0.2, r.h / r.w)),
    small: derivativeUrl(r.hash, 400, "webp"),
    large: derivativeUrl(r.hash, r.w >= 1600 ? 1600 : 800, "webp"),
    webp: srcSet(r.hash, r.w, "webp"),
    avif: srcSet(r.hash, r.w, "avif"),
    tint: thumbhashDataUrl(r.th),
  };
}

/** Every published painting (in one subject, if `tag` is given), in gallery order, with both of its photos. */
export function allWorks(tag?: string): Work[] {
  const rows = db
    .select({
      id: paintings.id,
      publicId: paintings.publicId,
      title: paintings.title,
      year: paintings.year,
      medium: paintings.medium,
      primary: images.isPrimary,
      hash: images.derivedHash,
      w: images.width,
      h: images.height,
      th: images.thumbhash,
    })
    .from(paintings)
    .innerJoin(images, eq(images.paintingId, paintings.id))
    .where(
      and(
        eq(paintings.status, "published"),
        isNotNull(images.derivedHash),
        tag
          ? inArray(
              paintings.id,
              db
                .select({ id: paintingTags.paintingId })
                .from(paintingTags)
                .innerJoin(tags, eq(tags.id, paintingTags.tagId))
                .where(eq(tags.slug, tag)),
            )
          : undefined,
      ),
    )
    .orderBy(asc(paintings.sortOrder), desc(paintings.id), asc(images.sortOrder))
    .all();

  const byId = new Map<number, Work>();
  for (const r of rows) {
    const s = shot(r);
    if (!s) continue;
    let w = byId.get(r.id);
    if (!w) {
      w = {
        key: r.publicId,
        title: r.title,
        year: r.year,
        medium: r.medium,
        href: paintingHref(r.publicId, r.title),
        plain: s,
        staged: null,
      };
      byId.set(r.id, w);
    }
    if (r.primary) w.staged = s;
    else w.plain = s;
  }
  return [...byId.values()];
}
