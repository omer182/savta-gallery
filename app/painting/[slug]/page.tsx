import type { Metadata } from "next";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { notFound } from "next/navigation";
import { asc, isNotNull } from "drizzle-orm";
import { PaintingEditor } from "@/app/admin/paintings/[id]/PaintingEditor";
import { db, paintings as paintingsTable, tags as tagsTable } from "@/db";
import { InlineAdmin } from "@/components/InlineAdmin";
import { getSession } from "@/lib/auth";
import g from "@/components/gallery.module.css";
import { PaintingPhotos, type PhotoView } from "@/components/PaintingPhotos";
import { Placard } from "@/components/Placard";
import { PublicShell } from "@/components/PublicShell";
import { DERIVATIVE_WIDTHS, derivativeUrl, fallbackUrl, srcSet } from "@/lib/imageUrls";
import { getImages, getPaintingByPublicId, getTagsFor, neighbours } from "@/lib/queries";
import { paintingHref, paintingSlug, publicIdFromSlug } from "@/lib/slug";
import { thumbhashDataUrl } from "@/lib/thumb";
import s from "./page.module.css";

/**
 * Must never be cached: this page now renders admin-only content, including the
 * PRIVATE provenance field (§5). A cached copy produced for an admin could
 * otherwise be served to an anonymous visitor. Reading cookies already forces
 * dynamic rendering, but that is too important to leave implicit.
 */
export const dynamic = "force-dynamic";

/** A stray "%" in a title would make decodeURIComponent throw. */
function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function load(slugParam: string, includeUnpublished = false) {
  const publicId = publicIdFromSlug(slugParam);
  const painting = getPaintingByPublicId(publicId, includeUnpublished);
  return { publicId, painting };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { painting } = load(slug);
  if (!painting) return {};

  const imgs = getImages(painting.id);
  const primary = imgs.find((i) => i.isPrimary && i.derivedHash) ?? imgs.find((i) => i.derivedHash);

  return {
    title: painting.title,
    description: painting.story?.slice(0, 200) ?? undefined,
    openGraph: {
      title: painting.title,
      description: painting.story?.slice(0, 200) ?? undefined,
      images: primary?.derivedHash ? [fallbackUrl(primary.derivedHash)] : undefined,
    },
  };
}

export default async function PaintingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  const isAdmin = session?.role === "admin";

  // An admin may open an unpublished painting here — otherwise unpublishing
  // from this page would 404 it out from under them on the very next render.
  const { painting } = load(slug, isAdmin);
  if (!painting) notFound();

  // The Hebrew tail is cosmetic; the id is the identity. A stale or missing tail
  // still resolves, then canonical-redirects to the current form (PLAN.md §12).
  //
  // The redirect target MUST be percent-encoded: a Location header may only
  // contain ASCII, and a raw Hebrew slug throws ERR_INVALID_CHAR and 500s the
  // page. Only the tail is encoded — encoding the whole path would eat the "/".
  const canonical = paintingSlug(painting.publicId, painting.title);
  if (safeDecode(slug) !== canonical) {
    permanentRedirect(`/painting/${encodeURIComponent(canonical)}`);
  }

  const imgs = getImages(painting.id);
  const tags = getTagsFor(painting.id);
  const { prev, next } = neighbours(painting.sortOrder, painting.id);

  /*
   * The main photograph first, then the canvas on its own when there is one
   * (PLAN.md §5). A second photo still being processed is left out rather than
   * offered as an empty frame; the first keeps its placeholder.
   *
   * ratio is height / width. The PROCESSED IMAGE wins over the canvas
   * centimetres, the same precedence the cards use - the hero is sized from
   * this, so if the two disagree the frame would not match what is inside it.
   */
  const canvasRatio =
    painting.widthCm && painting.heightCm ? painting.heightCm / painting.widthCm : 1;
  const shown = imgs.filter((img, i) => i === 0 || img.derivedHash).slice(0, 2);
  const photos: PhotoView[] = (shown.length ? shown : [null]).map((img, i) => {
    const hash = img?.derivedHash ?? null;
    const w = img?.width ?? null;
    return {
      id: img?.id ?? 0,
      label: i === 0 ? "התמונה הראשית" : "הציור בלבד",
      thumb: hash ? derivativeUrl(hash, DERIVATIVE_WIDTHS[0], "webp") : null,
      avif: hash && w ? srcSet(hash, w, "avif") : null,
      webp: hash && w ? srcSet(hash, w, "webp") : null,
      fallback: hash ? fallbackUrl(hash) : null,
      placeholder: thumbhashDataUrl(img?.thumbhash),
      width: w,
      height: img?.height ?? null,
      ratio: w && img?.height ? img.height / w : canvasRatio,
    };
  });

  const paragraphs = (painting.story ?? "").split(/\n{2,}/).filter((p) => p.trim());

  // Only queried for the admin panel, so a visitor's render does no extra work.
  const allTags = isAdmin
    ? db.select({ name: tagsTable.name }).from(tagsTable).orderBy(asc(tagsTable.name)).all()
    : [];
  const allMedia = isAdmin
    ? Array.from(
        new Set([
          "שמן על בד",
          "שמן על לוח",
          "אקוורל",
          "רישום",
          ...db
            .selectDistinct({ medium: paintingsTable.medium })
            .from(paintingsTable)
            .where(isNotNull(paintingsTable.medium))
            .all()
            .map((m) => m.medium)
            .filter((m): m is string => !!m),
        ]),
      )
    : [];

  return (
    <PublicShell current="">
      {/* s.fill makes the page at least as tall as the scroller, which is what
          gives the pager a bottom edge to sit against on a short painting. */}
      <div className={`${g.wrap} ${s.fill}`}>
        <div className={s.detail}>
          <Link className={s.back} href="/gallery">
            → חזרה לגלריה
          </Link>

          <div className={s.top}>
            <PaintingPhotos photos={photos} alt={painting.title} />

            {/* Title and her telling together; the wall label beneath them. */}
            <div className={s.side}>
              <h2 className={s.title} dir="auto">
                {painting.title}
              </h2>

              {paragraphs.length > 0 && (
                <div className={s.story}>
                  {paragraphs.map((p, i) => (
                    <p key={i} dir="auto">
                      {p}
                    </p>
                  ))}
                </div>
              )}

              <div className={s.meta}>
                <Placard
                  title={painting.title}
                  year={painting.year}
                  medium={painting.medium}
                  widthCm={painting.widthCm}
                  heightCm={painting.heightCm}
                  variant="plain"
                  large
                  showTitle={false}
                />
                {tags.length > 0 && (
                  <div className={s.taglist}>
                    {tags.map((t) => (
                      <Link key={t.slug} href={`/gallery?tag=${encodeURIComponent(t.slug)}`}>
                        {t.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {isAdmin && (
            <InlineAdmin status={painting.status}>
              <PaintingEditor
                painting={{
                  id: painting.id,
                  title: painting.title,
                  year: painting.year,
                  medium: painting.medium,
                  widthCm: painting.widthCm,
                  heightCm: painting.heightCm,
                  story: painting.story,
                  status: painting.status,
                  provenance: painting.provenance,
                }}
                tagNames={tags.map((t) => t.name)}
                allTags={allTags.map((t) => t.name)}
                allMedia={allMedia}
              />
            </InlineAdmin>
          )}

          <div className={s.pager}>
            {prev ? (
              <Link href={paintingHref(prev.publicId, prev.title)} dir="auto">
                {prev.title} →
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={paintingHref(next.publicId, next.title)} dir="auto">
                ← {next.title}
              </Link>
            ) : (
              <span />
            )}
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
