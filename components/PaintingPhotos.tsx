"use client";

import { useState } from "react";
import { BlurImage } from "./BlurImage";
import s from "@/app/painting/[slug]/page.module.css";

export type PhotoView = {
  id: number;
  label: string;
  thumb: string | null;
  avif: string | null;
  webp: string | null;
  fallback: string | null;
  placeholder: string | null;
  width: number | null;
  height: number | null;
  /** height / width of the processed image. */
  ratio: number;
};

/**
 * The painting's photograph, and the switch to its second one when there is
 * one: the staged picture first, then the canvas on its own (PLAN.md §5).
 *
 * The second photo is only fetched when asked for.
 */
export function PaintingPhotos({ photos, alt }: { photos: PhotoView[]; alt: string }) {
  const [at, setAt] = useState(0);
  const cur = photos[at] ?? photos[0];
  if (!cur) return null;

  return (
    <div className={`${s.art} ${photos.length > 1 ? s.artTwo : ""}`}>
      {/* --r lets the CSS cap the hero by HEIGHT as well as width, so the whole
          photograph fits the screen without being cropped. */}
      <div className={s.heroFrame} style={{ "--r": cur.ratio } as React.CSSProperties}>
        <BlurImage
          key={cur.id}
          alt={alt}
          avif={cur.avif}
          webp={cur.webp}
          fallback={cur.fallback}
          placeholder={cur.placeholder}
          width={cur.width}
          height={cur.height}
          ratio={cur.ratio}
          sizes="(min-width: 900px) 760px, 100vw"
          priority
        />
      </div>

      {photos.length > 1 && (
        <div className={s.thumbs} role="group" aria-label="תמונות של הציור">
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className={`${s.thumb} ${i === at ? s.thumbOn : ""}`}
              aria-pressed={i === at}
              aria-label={p.label}
              title={p.label}
              onClick={() => setAt(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.thumb && <img src={p.thumb} alt="" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
