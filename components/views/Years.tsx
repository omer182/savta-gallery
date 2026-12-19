import Link from "next/link";
import type { Work } from "@/lib/galleryWorks";
import s from "./years.module.css";

/**
 * Her years, one after another: each year's paintings hang together under
 * the year, oldest first, so the archive reads as the story of her painting.
 * The year stays in view while its paintings scroll past.
 */
export function Years({ works }: { works: Work[] }) {
  const byYear = new Map<number | null, Work[]>();
  for (const w of works) {
    const list = byYear.get(w.year) ?? [];
    list.push(w);
    byYear.set(w.year, list);
  }
  const groups = [...byYear.keys()]
    .sort((a, b) => (a === null ? 1 : b === null ? -1 : a - b))
    .map((year) => ({ year, list: byYear.get(year)! }));

  return (
    <div className={s.years}>
      {groups.map((g, gi) => (
        <section key={g.year ?? "none"} className={s.year}>
          <h2 className={s.label}>
            <span className={s.num}>{g.year ?? "ללא שנה"}</span>
            <span className={s.count}>
              {g.list.length === 1 ? "ציור אחד" : `${g.list.length} ציורים`}
            </span>
          </h2>
          <div className={s.hang}>
            {g.list.map((w) => (
              <Link
                key={w.key}
                href={w.href}
                className={s.tile}
                style={{ aspectRatio: `${1 / w.plain.ratio}`, ["--ar" as string]: 1 / w.plain.ratio }}
                aria-label={w.title}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized derivatives, own srcSet */}
                <img
                  src={w.plain.small}
                  srcSet={w.plain.webp}
                  sizes="(max-width: 700px) 40vw, 260px"
                  alt={w.title}
                  loading={gi < 2 ? "eager" : "lazy"}
                  decoding="async"
                  style={w.plain.tint ? { backgroundImage: `url(${w.plain.tint})` } : undefined}
                />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
