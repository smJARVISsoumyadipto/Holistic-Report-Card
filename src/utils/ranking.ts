import { RankedStudentRow, RankingMode, StudentEntry } from '../types/ranker';

const UNCERTAIN_PATTERNS = [
  /\[?\s*unreadable/i,
  /\[?\s*unclear/i,
  /\[?\s*illegible/i,
  /\[?\s*unknown/i,
  /\[?\s*verify/i,
  /\?\?+/,
  /\.\.\./,
];

/**
 * Determines whether a student name should be flagged in bold red
 * for teacher verification (blank, partial, explicitly marked unreadable, etc.).
 */
export function isUncertainName(entry: Pick<StudentEntry, 'name' | 'needsNameReview'>): boolean {
  if (entry.needsNameReview) return true;
  const trimmed = entry.name.trim();
  if (!trimmed) return true;
  if (trimmed.length < 2) return true;
  return UNCERTAIN_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function getDisplayName(entry: Pick<StudentEntry, 'name' | 'needsNameReview'>): string {
  const trimmed = entry.name.trim();
  if (!trimmed) return '[UNREADABLE / MISSING NAME]';
  return trimmed;
}

export function formatClassSection(entry: Pick<StudentEntry, 'className' | 'section'>): string {
  const cls = entry.className.trim();
  const sec = entry.section.trim();
  if (cls && sec) return `${cls} / ${sec}`;
  if (cls) return cls;
  if (sec) return sec;
  return '—';
}

export function formatMarks(marks: number | null): string {
  if (marks === null || Number.isNaN(marks)) return '—';
  return Number.isInteger(marks) ? String(marks) : marks.toFixed(2).replace(/\.?0+$/, '');
}

export function parseNullableNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Strict marks-only ranking engine.
 * - Ranks ONLY saved (non-skipped) records that have a numeric `marksObtained`.
 * - Strictly descending by `marksObtained`. Optional `tieBreakerScore` only applies if enabled.
 * - Never sorts or ranks by grades, remarks, divisions, or alphabetical name order.
 * - Supports Competition Ranking (1, 2, 2, 4) and Dense Ranking (1, 2, 2, 3).
 */
export function computeRankedRows(
  entries: StudentEntry[],
  mode: RankingMode,
  useTieBreaker = false,
): RankedStudentRow[] {
  const activeEntries = entries.filter((entry) => entry.state !== 'skipped');

  const scored = activeEntries.filter(
    (entry) => entry.marksObtained !== null && Number.isFinite(entry.marksObtained),
  );
  const unscored = activeEntries.filter(
    (entry) => entry.marksObtained === null || !Number.isFinite(entry.marksObtained),
  );

  // Strict marks descending sort; tie-breaker only if explicitly toggled on;
  // pageNumber preserves scan order for identical scores (never alphabetical!).
  const sortedScored = [...scored].sort((a, b) => {
    const marksDiff = (b.marksObtained ?? -Infinity) - (a.marksObtained ?? -Infinity);
    if (marksDiff !== 0) return marksDiff;
    if (useTieBreaker) {
      const tbA = a.tieBreakerScore ?? -Infinity;
      const tbB = b.tieBreakerScore ?? -Infinity;
      if (tbB !== tbA) return tbB - tbA;
    }
    return a.pageNumber - b.pageNumber || (a.rowOnPage ?? 0) - (b.rowOnPage ?? 0);
  });

  // Count frequencies for tie indication
  const scoreKey = (e: StudentEntry): string =>
    useTieBreaker
      ? `${e.marksObtained ?? 'N'}|${e.tieBreakerScore ?? 'N'}`
      : `${e.marksObtained ?? 'N'}`;

  const frequency = new Map<string, number>();
  for (const e of sortedScored) {
    const key = scoreKey(e);
    frequency.set(key, (frequency.get(key) ?? 0) + 1);
  }

  let currentRank = 0;
  let lastKey: string | null = null;

  const rankedScored: RankedStudentRow[] = sortedScored.map((entry, idx) => {
    const key = scoreKey(entry);
    const isTied = (frequency.get(key) ?? 0) > 1;

    if (idx === 0) {
      currentRank = 1;
    } else if (key !== lastKey) {
      currentRank = mode === 'competition' ? idx + 1 : currentRank + 1;
    }
    lastKey = key;

    const effectiveRank =
      entry.manualRankLocked && entry.manualRankOverride !== null
        ? entry.manualRankOverride
        : currentRank;

    return {
      ...entry,
      computedRank: currentRank,
      effectiveRank,
      isTied,
      hasUncertainName: isUncertainName(entry),
      displayName: getDisplayName(entry),
    };
  });

  // If any row has a manual override lock, sort visually by effectiveRank first (still numeric only)
  // while keeping un-locked ties grouped in scan order.
  const hasAnyLock = rankedScored.some((r) => r.manualRankLocked && r.manualRankOverride !== null);
  const finalScored = hasAnyLock
    ? [...rankedScored].sort((a, b) => {
        const rA = a.effectiveRank ?? Number.MAX_SAFE_INTEGER;
        const rB = b.effectiveRank ?? Number.MAX_SAFE_INTEGER;
        if (rA !== rB) return rA - rB;
        const mDiff = (b.marksObtained ?? -Infinity) - (a.marksObtained ?? -Infinity);
        if (mDiff !== 0) return mDiff;
        return a.pageNumber - b.pageNumber || (a.rowOnPage ?? 0) - (b.rowOnPage ?? 0);
      })
    : rankedScored;

  const rankedUnscored: RankedStudentRow[] = [...unscored]
    .sort((a, b) => a.pageNumber - b.pageNumber || (a.rowOnPage ?? 0) - (b.rowOnPage ?? 0))
    .map((entry) => ({
      ...entry,
      computedRank: null,
      effectiveRank:
        entry.manualRankLocked && entry.manualRankOverride !== null
          ? entry.manualRankOverride
          : null,
      isTied: false,
      hasUncertainName: isUncertainName(entry),
      displayName: getDisplayName(entry),
    }));

  return [...finalScored, ...rankedUnscored];
}

export function formatPageRef(entry: Pick<StudentEntry, 'pageNumber' | 'rowOnPage'>): string {
  if (entry.rowOnPage && entry.rowOnPage > 0) {
    return `P.${entry.pageNumber} · R${entry.rowOnPage}`;
  }
  return `P.${entry.pageNumber}`;
}

export function createEmptyEntry(
  pageNumber: number,
  defaults: Pick<StudentEntry, 'className' | 'section'>,
  meta?: {
    id?: string;
    rowOnPage?: number;
    sourceId?: string;
    sourcePageNumber?: number;
    sourceFileName?: string;
  },
): StudentEntry {
  const id =
    meta?.id ??
    (meta?.rowOnPage ? `p${pageNumber}_r${meta.rowOnPage}` : `p${pageNumber}`);
  return {
    id,
    pageNumber,
    rowOnPage: meta?.rowOnPage,
    sourceId: meta?.sourceId,
    sourcePageNumber: meta?.sourcePageNumber,
    sourceFileName: meta?.sourceFileName,
    name: '',
    className: defaults.className,
    section: defaults.section,
    oldRoll: '',
    marksObtained: null,
    tieBreakerScore: null,
    statusNote: '',
    state: 'pending',
    needsNameReview: false,
    rotation: 0,
    manualRankOverride: null,
    manualRankLocked: false,
    updatedAt: new Date().toISOString(),
  };
}
