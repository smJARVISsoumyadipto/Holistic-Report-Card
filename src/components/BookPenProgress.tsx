import React from 'react';

interface BookPenProgressProps {
  /** Overall percentage from 0 to 100 */
  percent: number;
  currentPage: number;
  totalPages: number;
}

const LEFT_LINES = [
  { x1: 38, x2: 126, y: 40 },
  { x1: 38, x2: 126, y: 56 },
  { x1: 38, x2: 122, y: 72 },
  { x1: 38, x2: 126, y: 88 },
  { x1: 38, x2: 112, y: 104 },
];

const RIGHT_LINES = [
  { x1: 158, x2: 246, y: 40 },
  { x1: 158, x2: 246, y: 56 },
  { x1: 158, x2: 242, y: 72 },
  { x1: 158, x2: 246, y: 88 },
  { x1: 158, x2: 232, y: 104 },
];

/**
 * Animated open-book + moving fountain-pen/nib progress indicator.
 * - 0% → 50%: Pen writes line-by-line across the LEFT page.
 * - 50% → 100%: Pen crosses the center spine and writes line-by-line across the RIGHT page.
 */
export function BookPenProgress({
  percent,
  currentPage,
  totalPages,
}: BookPenProgressProps) {
  const clamped = Math.max(0, Math.min(100, percent));

  // Map 0..50 -> leftPageProgress 0..1, 50..100 -> rightPageProgress 0..1
  const leftProgress = Math.max(0, Math.min(1, clamped / 50));
  const rightProgress = Math.max(0, Math.min(1, (clamped - 50) / 50));

  const getLineState = (
    pageProgress: number,
    index: number,
    line: { x1: number; x2: number; y: number },
    totalLines: number,
  ) => {
    const start = index / totalLines;
    const end = (index + 1) / totalLines;
    const local = Math.max(0, Math.min(1, (pageProgress - start) / (end - start)));
    const endX = line.x1 + (line.x2 - line.x1) * local;
    return { local, endX };
  };

  // Compute active nib position (exact tip of the pen SVG)
  let nibX = LEFT_LINES[0].x1;
  let nibY = LEFT_LINES[0].y;
  let penTilt = -32;

  if (clamped < 50) {
    const activeIdx = Math.min(
      LEFT_LINES.length - 1,
      Math.floor(leftProgress * LEFT_LINES.length),
    );
    const line = LEFT_LINES[activeIdx];
    const { endX } = getLineState(leftProgress, activeIdx, line, LEFT_LINES.length);
    nibX = endX;
    nibY = line.y;
    penTilt = -34 + Math.sin(clamped * 1.4) * 3;
  } else if (clamped < 100) {
    const activeIdx = Math.min(
      RIGHT_LINES.length - 1,
      Math.floor(rightProgress * RIGHT_LINES.length),
    );
    const line = RIGHT_LINES[activeIdx];
    const { endX } = getLineState(rightProgress, activeIdx, line, RIGHT_LINES.length);
    nibX = endX;
    nibY = line.y;
    penTilt = -34 + Math.sin(clamped * 1.4) * 3;
  } else {
    const last = RIGHT_LINES[RIGHT_LINES.length - 1];
    nibX = last.x2 + 6;
    nibY = last.y - 4;
    penTilt = -22;
  }

  return (
    <div className="flex flex-col items-center">
      <div
        className="w-full max-w-[320px]"
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Scanning page ${currentPage} of ${totalPages}`}
      >
        <svg
          viewBox="0 0 284 148"
          className="h-auto w-full overflow-visible drop-shadow-[0_12px_22px_rgba(76,29,149,0.2)]"
        >
          <defs>
            <linearGradient id="bookCoverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#312e81" />
              <stop offset="50%" stopColor="#4c1d95" />
              <stop offset="100%" stopColor="#6d28d9" />
            </linearGradient>
            <linearGradient id="leftPageGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f8f7ff" />
              <stop offset="86%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="rightPageGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="14%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#f8f7ff" />
            </linearGradient>
            <linearGradient id="inkStrokeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4f46e5" />
              <stop offset="100%" stopColor="#9333ea" />
            </linearGradient>
            <linearGradient id="penBodyGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="55%" stopColor="#4338ca" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
          </defs>

          {/* Outer hardcover silhouette */}
          <path
            d="M 16 28 Q 78 16 142 26 Q 206 16 268 28 L 268 128 Q 206 116 142 128 Q 78 116 16 128 Z"
            fill="url(#bookCoverGrad)"
          />

          {/* Subtle page stack edge */}
          <path
            d="M 22 26 Q 82 15 142 25 Q 202 15 262 26 L 262 123 Q 202 112 142 124 Q 82 112 22 123 Z"
            fill="#e2e8f0"
          />

          {/* Left page */}
          <path
            d="M 24 23 Q 84 12 142 23 L 142 122 Q 84 111 24 121 Z"
            fill="url(#leftPageGrad)"
            stroke="#cbd5e1"
            strokeWidth="0.9"
          />

          {/* Right page */}
          <path
            d="M 142 23 Q 200 12 260 23 L 260 121 Q 200 111 142 122 Z"
            fill="url(#rightPageGrad)"
            stroke="#cbd5e1"
            strokeWidth="0.9"
          />

          {/* Center spine line */}
          <line
            x1="142"
            y1="23"
            x2="142"
            y2="122"
            stroke="#94a3b8"
            strokeWidth="1.2"
          />

          {/* Left ruled lines (faint guide + animated ink stroke) */}
          {LEFT_LINES.map((line, idx) => {
            const { local, endX } = getLineState(leftProgress, idx, line, LEFT_LINES.length);
            return (
              <g key={`left-${idx}`}>
                <line
                  x1={line.x1}
                  y1={line.y}
                  x2={line.x2}
                  y2={line.y}
                  stroke="#e2e8f0"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {local > 0 && (
                  <line
                    x1={line.x1}
                    y1={line.y}
                    x2={endX}
                    y2={line.y}
                    stroke="url(#inkStrokeGrad)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}

          {/* Right ruled lines (faint guide + animated ink stroke) */}
          {RIGHT_LINES.map((line, idx) => {
            const { local, endX } = getLineState(rightProgress, idx, line, RIGHT_LINES.length);
            return (
              <g key={`right-${idx}`}>
                <line
                  x1={line.x1}
                  y1={line.y}
                  x2={line.x2}
                  y2={line.y}
                  stroke="#e2e8f0"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {local > 0 && (
                  <line
                    x1={line.x1}
                    y1={line.y}
                    x2={endX}
                    y2={line.y}
                    stroke="url(#inkStrokeGrad)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}

          {/* Moving fountain pen / nib SVG anchored precisely at its tip (0,0) */}
          <g
            transform={`translate(${nibX.toFixed(1)}, ${nibY.toFixed(1)}) rotate(${penTilt.toFixed(1)})`}
            style={{
              transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {/* Active ink dot right at nib tip */}
            <circle cx="0" cy="0" r="2.2" fill="#7c3aed" opacity={clamped < 100 ? 0.9 : 0} />
            {/* Gold-tinted nib */}
            <path
              d="M 0 0 L 7 -13 L 13 -7 Z"
              fill="#f59e0b"
              stroke="#78350f"
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
            <line x1="0" y1="0" x2="8" y2="-8" stroke="#78350f" strokeWidth="0.6" />
            {/* Grip collar */}
            <rect
              x="7.5"
              y="-15"
              width="7.5"
              height="6"
              rx="1.2"
              transform="rotate(-45 10 -12)"
              fill="#e2e8f0"
              stroke="#64748b"
              strokeWidth="0.5"
            />
            {/* Pen barrel */}
            <path
              d="M 10 -10 L 39 -39 Q 44 -44 48 -40 Q 52 -36 47 -31 L 18 -2 Z"
              fill="url(#penBodyGrad)"
              stroke="#1e1b4b"
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            {/* Subtle specular shine on barrel */}
            <line
              x1="16"
              y1="-10"
              x2="41"
              y2="-35"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* Bookmark ribbon tail at bottom spine */}
          <path
            d="M 139 121 L 145 121 L 145 139 L 142 135 L 139 139 Z"
            fill="#d946ef"
          />
        </svg>
      </div>

      {/* Compact numeric readout right underneath */}
      <div className="mt-2 inline-flex items-center gap-2.5 font-mono text-xs font-bold tabular-nums text-slate-800 sm:text-sm">
        <span>
          Page <span className="text-indigo-700">{currentPage}</span> of {totalPages}
        </span>
        <span className="text-slate-300" aria-hidden="true">·</span>
        <span className="text-violet-700">{Math.round(clamped)}%</span>
      </div>
    </div>
  );
}
