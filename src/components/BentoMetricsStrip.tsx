import React from 'react';
import { formatMarks } from '../utils/ranking';

interface BentoMetricsStripProps {
  pagesScanned: number;
  studentsRanked: number;
  flaggedNames: number;
  topScore: number | null;
}

/**
 * Compact 4-tile dark obsidian-violet bento summary strip.
 * Zero decorative dots; pure typographic hierarchy with monospace tabular-nums.
 */
export function BentoMetricsStrip({
  pagesScanned,
  studentsRanked,
  flaggedNames,
  topScore,
}: BentoMetricsStripProps) {
  const tiles = [
    {
      label: 'Pages Scanned',
      value: String(pagesScanned),
      hint: 'PDF sheets ingested',
      accentClass: 'text-white',
    },
    {
      label: 'Students Ranked',
      value: String(studentsRanked),
      hint: 'Marks-only order',
      accentClass: 'text-violet-200',
    },
    {
      label: 'Flagged Names',
      value: String(flaggedNames),
      hint: flaggedNames > 0 ? 'Bold red review needed' : 'All names clear',
      accentClass: flaggedNames > 0 ? 'text-red-400' : 'text-emerald-300',
    },
    {
      label: 'Top Score',
      value: topScore !== null ? formatMarks(topScore) : '—',
      hint: 'Highest marks obtained',
      accentClass: 'text-emerald-300',
    },
  ];

  return (
    <div
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      aria-label="Session summary metrics"
    >
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="surface-bento rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4"
        >
          <div className="text-[11px] font-medium text-violet-200/75">
            {tile.label}
          </div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums tracking-tight sm:text-[26px] ${tile.accentClass}`}
          >
            {tile.value}
          </div>
          <div className="mt-1 text-[11px] text-violet-200/55">
            {tile.hint}
          </div>
        </div>
      ))}
    </div>
  );
}
