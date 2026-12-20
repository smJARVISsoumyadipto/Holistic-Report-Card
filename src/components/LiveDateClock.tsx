import React, { useEffect, useMemo, useState } from 'react';

/**
 * Compact, high-contrast live date & real-time clock pill anchored in the top-left.
 * Uses standard Intl.DateTimeFormat across Android, iOS, macOS, and Windows with tabular-nums.
 */
export function LiveDateClock() {
  const [now, setNow] = useState<Date>(() => new Date());

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
      }),
    [],
  );

  const timeFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }),
    [],
  );

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const datePart = dateFormatter.format(now);
  const timePart = timeFormatter.format(now);

  return (
    <div
      className="obsidian-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] text-slate-100 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs"
      aria-label={`Current local date and time: ${datePart} ${timePart}`}
    >
      <span className="font-medium text-violet-100/90">{datePart}</span>
      <span className="text-violet-300/45" aria-hidden="true">·</span>
      <span className="font-mono font-semibold tabular-nums text-white">{timePart}</span>
    </div>
  );
}
