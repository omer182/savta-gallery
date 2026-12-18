"use client";

import { useEffect, useState } from "react";

/**
 * Steps through `len` items: each is shown for `hold` ms, faded out over
 * `fade` ms, then the next fades in. `gap` true leaves a moment of bare
 * paper between two paintings (fade out, then in); false crossfades.
 * `delay` staggers several cycles on one page. Stays put under reduced motion.
 */
export function useCycle(len: number, { hold, fade, gap, delay = 0 }: { hold: number; fade: number; gap: boolean; delay?: number }) {
  const [at, setAt] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (len < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: number;
    const step = () => {
      if (gap) {
        setVisible(false);
        t = window.setTimeout(() => {
          setAt((v) => (v + 1) % len);
          setVisible(true);
          t = window.setTimeout(step, hold + fade);
        }, fade);
      } else {
        setAt((v) => (v + 1) % len);
        t = window.setTimeout(step, hold + fade);
      }
    };
    t = window.setTimeout(step, hold + delay);
    return () => window.clearTimeout(t);
  }, [len, hold, fade, gap, delay]);

  return { at, visible };
}
