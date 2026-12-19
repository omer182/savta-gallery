import Link from "next/link";
import { GalleryFeed } from "@/components/GalleryFeed";
import { GallerySearch } from "@/components/GallerySearch";
import s from "@/components/gallery.module.css";
import { PublicShell } from "@/components/PublicShell";
import { Salon } from "@/components/views/Salon";
import { Years } from "@/components/views/Years";
import { toCardView } from "@/lib/cardView";
import { allWorks } from "@/lib/galleryWorks";
import { countPublished, listPublished, listTagsInUse } from "@/lib/queries";

/**
 * Never prerendered. Two reasons, and the second is load-bearing:
 *
 * 1. SiteHeader reads the session cookie, so this page's output already
 *    differs per visitor and must not be cached across them.
 * 2. A prerender runs its queries AT BUILD TIME, where there is no database —
 *    the container build has no /data — and the page dies with SQLITE_ERROR.
 *    The build must never depend on the archive existing.
 */
export const dynamic = "force-dynamic";

/** The ways to look at the gallery. The first is the default and needs no ?view=. */
const VIEWS = [
  { key: "mosaic", name: "פסיפס" },
  { key: "wall", name: "קיר מוזיאון" },
  { key: "years", name: "לפי שנים" },
] as const;
type ViewKey = (typeof VIEWS)[number]["key"];

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string; page?: string; q?: string; view?: string }>;
}) {
  const sp = await searchParams;
  const tag = sp.tag;
  const page = Math.max(1, Number(sp.page) || 1);
  const view: ViewKey = VIEWS.some((v) => v.key === sp.view) ? (sp.view as ViewKey) : "mosaic";

  const { items, hasMore } = view === "mosaic" ? listPublished({ tag, page }) : { items: [], hasMore: false };
  const works = view === "mosaic" ? [] : allWorks(tag);
  const allTags = listTagsInUse();
  const total = countPublished();

  const href = (v: ViewKey, slug?: string) => {
    const qs = new URLSearchParams();
    if (v !== "mosaic") qs.set("view", v);
    if (slug) qs.set("tag", slug);
    const str = qs.toString();
    return str ? `/gallery?${str}` : "/gallery";
  };
  const tagHref = (slug?: string) => href(view, slug);

  return (
    <PublicShell current="gallery" count={total}>
      <div className={s.wrap}>
        <GallerySearch
          initialQuery={sp.q ?? ""}
          tags={
            <div className={s.tagbar}>
              <nav className={s.views} aria-label="תצוגה">
                {VIEWS.map((v) => (
                  <Link
                    key={v.key}
                    href={href(v.key, tag)}
                    scroll={false}
                    className={`${s.viewBtn} ${view === v.key ? s.viewOn : ""}`}
                    aria-current={view === v.key ? "page" : undefined}
                  >
                    {v.name}
                  </Link>
                ))}
              </nav>
              <div className={s.tagscroll}>
                <Link href={tagHref()} className={`${s.tag} ${!tag ? s.tagOn : ""}`}>
                  הכול
                </Link>
                {allTags.map((t) => (
                  <Link
                    key={t.slug}
                    href={tagHref(t.slug)}
                    className={`${s.tag} ${tag === t.slug ? s.tagOn : ""}`}
                  >
                    {t.name}
                  </Link>
                ))}
              </div>
            </div>
          }
        >
          {view !== "mosaic" ? (
            works.length === 0 ? (
              <div className={s.empty}>אין כאן ציורים עדיין.</div>
            ) : view === "wall" ? (
              <Salon key={tag ?? "all"} works={works} />
            ) : (
              <Years key={tag ?? "all"} works={works} />
            )
          ) : items.length === 0 ? (
            <div className={s.empty}>אין כאן ציורים עדיין.</div>
          ) : (
          /*
           * Keyed by tag so switching filters starts a fresh wall rather than
           * appending the new tag's first page onto the old tag's results.
           */
            <GalleryFeed
              key={tag ?? "all"}
              initialItems={items.map(toCardView)}
              initialHasMore={hasMore}
              initialPage={page}
              tag={tag}
            />
          )}
        </GallerySearch>
      </div>
    </PublicShell>
  );
}
