"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Work } from "@/lib/galleryWorks";
import s from "./salon.module.css";

type Row = { items: { w: Work; i: number }[]; height: number; full: boolean };

/** Lays paintings into rows of one height that fill the width exactly, none cropped. */
function justify(works: Work[], width: number, target: number, GAP: number): Row[] {
  const rows: Row[] = [];
  let cur: { w: Work; i: number }[] = [];
  let aspect = 0;
  works.forEach((w, i) => {
    cur.push({ w, i });
    aspect += 1 / w.plain.ratio;
    const natural = aspect * target + GAP * (cur.length - 1);
    if (natural >= width) {
      rows.push({ items: cur, height: (width - GAP * (cur.length - 1)) / aspect, full: true });
      cur = [];
      aspect = 0;
    }
  });
  if (cur.length) rows.push({ items: cur, height: target, full: false });
  return rows;
}

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A museum wall in justified rows: every painting whole and uncropped, at
 * one height per row, so the wall reads as an orderly hang. Each one opens
 * its own page.
 */
export function Salon({ works }: { works: Work[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useIso(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const target = width < 600 ? 150 : width < 1100 ? 230 : 290;
  const rows = width ? justify(works, width, target, width < 600 ? 6 : 10) : [];

  return (
    <div className={s.room}>
      <div className={s.wall} ref={ref}>
        {rows.map((r, ri) => (
          <div key={ri} className={s.row} style={{ height: r.height }}>
            {r.items.map(({ w }) => (
              <Link
                key={w.key}
                href={w.href}
                className={s.tile}
                style={{ width: r.height / w.plain.ratio, animationDelay: `${Math.min(ri, 4) * 90}ms` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized derivatives, own srcSet */}
                <img
                  src={w.plain.small}
                  srcSet={w.plain.webp}
                  sizes={`${Math.ceil(r.height / w.plain.ratio)}px`}
                  alt={w.title}
                  loading={ri < 3 ? "eager" : "lazy"}
                  decoding="async"
                  style={w.plain.tint ? { backgroundImage: `url(${w.plain.tint})` } : undefined}
                />
                <span className={s.cap}>
                  <b>{w.title}</b>
                  {w.year && <span>{w.year}</span>}
                </span>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
