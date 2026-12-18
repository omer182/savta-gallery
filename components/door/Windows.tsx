"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ARTIST_NAME } from "@/components/door/name";
import type { DoorPlate } from "@/lib/doorPlates";
import s from "./windows.module.css";
import { useCycle } from "./useCycle";

function Pane({ plates, delay }: { plates: DoorPlate[]; delay: number }) {
  const { at } = useCycle(plates.length, { hold: 9000, fade: 3000, gap: false, delay });
  return (
    <div className={s.pane}>
      {plates.map((p, i) => (
        <Link key={p.key} href={p.href} className={`${s.img} ${i === at ? s.on : ""}`} tabIndex={i === at ? undefined : -1} aria-hidden={i !== at}>
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized derivatives, own srcSet */}
          <img src={p.small} srcSet={p.webp} sizes="(min-width: 900px) 24vw, 44vw" alt={p.title} decoding="async" />
        </Link>
      ))}
    </div>
  );
}

/** The whole room slowly takes on the colours of her paintings: each one, blurred far out. */
function Glow({ plates }: { plates: DoorPlate[] }) {
  const { at } = useCycle(plates.length, { hold: 7000, fade: 5000, gap: false, delay: 0 });
  return (
    <div className={s.haze} aria-hidden="true">
      {plates.map((p, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- a blurred colour wash, never the LCP
        <img key={p.key} src={p.small} alt="" className={i === at ? s.on : undefined} decoding="async" />
      ))}
    </div>
  );
}

/**
 * The front door: four windows onto her work, each changing quietly at its
 * own moment, in a room lit by the colours of her paintings. Nothing moves
 * fast and nothing happens all at once.
 */
export function Windows({ plates, footer }: { plates: DoorPlate[]; footer: ReactNode }) {
  const panes: DoorPlate[][] = [[], [], [], []];
  plates.forEach((p, i) => panes[i % 4]!.push(p));
  return (
    <div className={s.door}>
      <Glow plates={plates.slice(0, 8)} />
      <main className={s.room}>
        <div className={s.grid}>
          {panes.map((ps, i) => (
            <Pane key={i} plates={ps} delay={[0, 4500, 2200, 6700][i]!} />
          ))}
        </div>
        <div className={s.words}>
          <h1 className={s.name}>{ARTIST_NAME}</h1>
          <Link className={s.cta} href="/gallery">
            <span>כניסה לגלריה</span>
            <span aria-hidden="true">←</span>
          </Link>
        </div>
      </main>
      {footer}
    </div>
  );
}
