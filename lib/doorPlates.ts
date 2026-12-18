import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db, images, paintings } from "@/db";
import { derivativeUrl, fallbackUrl, srcSet } from "./imageUrls";
import { paintingHref } from "./slug";

/** One painting for a front-door experiment (/1, /2, /3). */
export type DoorPlate = {
  key: string;
  title: string;
  year: number | null;
  href: string;
  /** height / width */
  ratio: number;
  width: number;
  small: string;
  webp: string;
  avif: string;
  fallback: string;
};

/**
 * A random handful of published paintings, re-drawn per visit.
 *
 * `plain` takes the canvas on its own (the second photo) where there is one;
 * `staged` takes the main, staged picture.
 */
export function doorPlates(n: number, which: "plain" | "staged"): DoorPlate[] {
  const rows = db
    .select({
      publicId: paintings.publicId,
      title: paintings.title,
      year: paintings.year,
      hash: images.derivedHash,
      w: images.width,
      h: images.height,
    })
    .from(paintings)
    .innerJoin(
      images,
      and(eq(images.paintingId, paintings.id), eq(images.isPrimary, which === "staged")),
    )
    .where(and(eq(paintings.status, "published"), isNotNull(images.derivedHash)))
    .orderBy(sql`random()`)
    .limit(n)
    .all();

  return rows
    .filter((r) => r.hash && r.w && r.h)
    .map((r) => ({
      key: r.publicId,
      title: r.title,
      year: r.year,
      href: paintingHref(r.publicId, r.title),
      ratio: r.h! / r.w!,
      width: r.w!,
      small: derivativeUrl(r.hash!, 400, "webp"),
      webp: srcSet(r.hash!, r.w!, "webp"),
      avif: srcSet(r.hash!, r.w!, "avif"),
      fallback: fallbackUrl(r.hash!),
    }));
}
