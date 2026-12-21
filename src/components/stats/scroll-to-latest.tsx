"use client";

import { useEffect, useRef } from "react";

/**
 * Horizontal scroller that starts on the most recent day with games, so a
 * phone opens on the latest nights instead of January.
 */
export function ScrollToLatest({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = ref.current;
    if (!scroller) return;
    const days = scroller.querySelectorAll<HTMLElement>("[data-game-day]");
    const latest = days[days.length - 1];
    if (latest) {
      scroller.scrollLeft = Math.max(0, latest.offsetLeft - scroller.clientWidth + latest.offsetWidth + 24);
    } else {
      scroller.scrollLeft = scroller.scrollWidth;
    }
  }, []);

  return (
    <div ref={ref} className="overflow-x-auto pb-1">
      {children}
    </div>
  );
}
