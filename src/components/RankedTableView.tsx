import React, { useMemo, useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  Lock,
  Unlock,
  AlertCircle,
  ExternalLink,
  Plus,
  Settings2,
  Check,
  X,
} from 'lucide-react';
import {
  RankedStudentRow,
  RankingMode,
  SchoolHeaderConfig,
  StudentEntry,
} from '../types/ranker';
import {
  formatClassSection,
  formatMarks,
  formatPageRef,
  parseNullableNumber,
} from '../utils/ranking';
import { exportCleanRankedPdf, exportRankedCsv, exportRankedXlsx } from '../utils/exports';
import { isIosSafari } from '../utils/storage';
import { BentoMetricsStrip } from './BentoMetricsStrip';

type TableFilter = 'all' | 'review' | 'ties' | 'notes' | 'locked';

interface RankedTableViewProps {
  rows: RankedStudentRow[];
  totalPages: number;
  rankingMode: RankingMode;
  onChangeRankingMode: (mode: RankingMode) => void;
  useTieBreaker: boolean;
  onChangeUseTieBreaker: (use: boolean) => void;
  headerConfig: SchoolHeaderConfig;
  onUpdateHeaderConfig: (next: Partial<SchoolHeaderConfig>) => void;
  onInlineUpdate: (entryId: string, patch: Partial<StudentEntry>) => void;
  onJumpToPage: (pageNumber: number) => void;
  onAddManualRow: () => void;
  onNotify: (msg: string) => void;
}

export function RankedTableView({
  rows,
  totalPages,
  rankingMode,
  onChangeRankingMode,
  useTieBreaker,
  onChangeUseTieBreaker,
  headerConfig,
  onUpdateHeaderConfig,
  onInlineUpdate,
  onJumpToPage,
  onAddManualRow,
  onNotify,
}: RankedTableViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [tableFilter, setTableFilter] = useState<TableFilter>('all');
  const [showHeaderEditor, setShowHeaderEditor] = useState(false);

  const [editingRankId, setEditingRankId] = useState<string | null>(null);
  const [rankDraft, setRankDraft] = useState('');

  const reviewCount = useMemo(() => rows.filter((r) => r.hasUncertainName).length, [rows]);
  const tieCount = useMemo(() => rows.filter((r) => r.isTied).length, [rows]);
  const notesCount = useMemo(() => rows.filter((r) => r.statusNote.trim().length > 0).length, [rows]);
  const lockedCount = useMemo(
    () => rows.filter((r) => r.manualRankLocked && r.manualRankOverride !== null).length,
    [rows],
  );
  const scoredRows = useMemo(
    () => rows.filter((r) => r.marksObtained !== null && Number.isFinite(r.marksObtained)),
    [rows],
  );
  const topMarks = useMemo(() => {
    if (scoredRows.length === 0) return null;
    return Math.max(...scoredRows.map((r) => r.marksObtained ?? -Infinity));
  }, [scoredRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (tableFilter === 'review' && !row.hasUncertainName) return false;
      if (tableFilter === 'ties' && !row.isTied) return false;
      if (tableFilter === 'notes' && !row.statusNote.trim()) return false;
      if (tableFilter === 'locked' && !row.manualRankLocked) return false;
      if (!q) return true;
      return (
        row.displayName.toLowerCase().includes(q) ||
        row.oldRoll.toLowerCase().includes(q) ||
        formatClassSection(row).toLowerCase().includes(q) ||
        row.statusNote.toLowerCase().includes(q) ||
        formatPageRef(row).toLowerCase().includes(q) ||
        String(row.pageNumber) === q ||
        (row.effectiveRank !== null && String(row.effectiveRank) === q)
      );
    });
  }, [rows, searchQuery, tableFilter]);

  const handleExportPdf = () => {
    if (rows.length === 0) {
      onNotify('Add or scan at least one student row before exporting.');
      return;
    }
    exportCleanRankedPdf(rows, headerConfig, rankingMode);
    onNotify('Clean Ranked PDF (white paper, bold-red flags) downloaded.');
  };

  const handleExportXlsx = () => {
    if (rows.length === 0) {
      onNotify('Add or scan at least one student row before exporting.');
      return;
    }
    exportRankedXlsx(rows, headerConfig, rankingMode);
    onNotify('Excel (.xlsx) file downloaded.');
  };

  const handleExportCsv = () => {
    if (rows.length === 0) {
      onNotify('Add or scan at least one student row before exporting.');
      return;
    }
    exportRankedCsv(rows, headerConfig);
    onNotify('CSV file (UTF-8 BOM) downloaded.');
  };

  const handlePrint = () => {
    if (rows.length === 0) {
      onNotify('Add or scan at least one student row before printing.');
      return;
    }
    window.print();
  };

  const openRankEditor = (row: RankedStudentRow) => {
    setEditingRankId(row.id);
    setRankDraft(row.effectiveRank !== null ? String(row.effectiveRank) : '');
  };

  const commitRankOverride = (entryId: string) => {
    const parsed = Number(rankDraft.trim());
    if (rankDraft.trim() === '') {
      onInlineUpdate(entryId, { manualRankLocked: false, manualRankOverride: null });
    } else if (Number.isInteger(parsed) && parsed > 0) {
      onInlineUpdate(entryId, { manualRankLocked: true, manualRankOverride: parsed });
    }
    setEditingRankId(null);
  };

  const iosSafari = isIosSafari();

  return (
    <div className="no-print safe-pb-dock mx-auto w-full max-w-[1400px] space-y-5 px-4 pt-4 sm:px-6">
      {/* Compact Bento Summary Strip */}
      <BentoMetricsStrip
        pagesScanned={totalPages}
        studentsRanked={scoredRows.length}
        flaggedNames={reviewCount}
        topScore={topMarks}
      />

      {iosSafari && rows.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-500/14 px-4 py-2.5 text-xs text-amber-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <span>
            iOS Safari may clear local browser storage after inactivity. Use{' '}
            <strong className="font-semibold text-white">Backups → Save Session Backup</strong>{' '}
            in the bottom dock to keep a safe <span className="font-mono">.json</span> copy.
          </span>
        </div>
      )}

      {/* Export & Controls Bento Card */}
      <section className="surface-card rounded-[24px] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-white">
              Ranked Merit Table
            </h2>
            <p className="mt-1 text-xs text-violet-100/75 sm:text-sm">
              Strictly sorted by <span className="font-semibold text-white">Marks Obtained</span> descending. PDF &amp; Print export on crisp white paper.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={handleExportPdf}
              className="btn-transition col-span-3 inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 sm:min-h-0"
            >
              <FileDown className="h-4 w-4" />
              Download Ranked PDF
            </button>
            <button
              type="button"
              onClick={handleExportXlsx}
              className="btn-transition inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-violet-300/20 bg-white/8 px-3 py-2.5 text-xs font-semibold text-violet-50 hover:bg-white/14 sm:min-h-0 sm:px-3.5 sm:text-sm"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
              Excel
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="btn-transition inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-violet-300/20 bg-white/8 px-3 py-2.5 text-xs font-semibold text-violet-50 hover:bg-white/14 sm:min-h-0 sm:px-3.5 sm:text-sm"
            >
              <FileText className="h-4 w-4 text-violet-300" />
              CSV
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="btn-transition inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-violet-300/20 bg-white/8 px-3 py-2.5 text-xs font-semibold text-violet-50 hover:bg-white/14 sm:min-h-0 sm:px-3.5 sm:text-sm"
            >
              <Printer className="h-4 w-4 text-violet-300" />
              Print
            </button>
          </div>
        </div>

        {/* Ranking Mode & School Header Settings */}
        <div className="mt-4 flex flex-col gap-3 border-t border-violet-300/15 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <div className="grid grid-cols-2 items-center gap-1 rounded-xl border border-violet-300/15 bg-black/25 p-1 sm:inline-flex">
              <button
                type="button"
                onClick={() => onChangeRankingMode('competition')}
                className={`btn-transition min-h-[40px] whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold sm:min-h-0 sm:px-3 ${
                  rankingMode === 'competition'
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-violet-200/75 hover:text-white'
                }`}
              >
                Competition (1,2,2,4)
              </button>
              <button
                type="button"
                onClick={() => onChangeRankingMode('dense')}
                className={`btn-transition min-h-[40px] whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold sm:min-h-0 sm:px-3 ${
                  rankingMode === 'dense'
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-violet-200/75 hover:text-white'
                }`}
              >
                Dense (1,2,3)
              </button>
            </div>

            <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-medium text-violet-100/80 select-none sm:min-h-0">
              <input
                type="checkbox"
                checked={useTieBreaker}
                onChange={(e) => onChangeUseTieBreaker(e.target.checked)}
                className="h-4 w-4 rounded border-violet-300/35 bg-black/30 text-violet-500 sm:h-3.5 sm:w-3.5"
              />
              Use optional tie-breaker score
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => setShowHeaderEditor((v) => !v)}
              className={`btn-transition inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold sm:min-h-0 sm:rounded-lg ${
                showHeaderEditor
                  ? 'border-violet-400/50 bg-violet-500/25 text-white'
                  : 'border-violet-300/20 bg-white/6 text-violet-100 hover:bg-white/12'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              Report Header
            </button>
            <button
              type="button"
              onClick={onAddManualRow}
              className="btn-transition inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-violet-300/20 bg-white/6 px-3 py-1.5 text-xs font-semibold text-violet-100 hover:bg-white/12 sm:min-h-0 sm:rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Row
            </button>
          </div>
        </div>

        {/* Collapsible Export Header Form */}
        {showHeaderEditor && (
          <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-violet-300/18 bg-black/25 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-200/85">
                School Name
              </label>
              <input
                type="text"
                value={headerConfig.schoolName}
                onChange={(e) => onUpdateHeaderConfig({ schoolName: e.target.value })}
                placeholder="e.g. Example High School (H.S.)"
                className="w-full rounded-lg border border-violet-300/20 bg-white/8 px-3 py-2 text-base text-white placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none sm:text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-200/85">
                Report / Exam Title
              </label>
              <input
                type="text"
                value={headerConfig.examTitle}
                onChange={(e) => onUpdateHeaderConfig({ examTitle: e.target.value })}
                placeholder="Holistic Progress Report — Merit List"
                className="w-full rounded-lg border border-violet-300/20 bg-white/8 px-3 py-2 text-base text-white placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none sm:text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-200/85">
                Class / Section Label
              </label>
              <input
                type="text"
                value={headerConfig.classLabel}
                onChange={(e) => onUpdateHeaderConfig({ classLabel: e.target.value })}
                placeholder="e.g. Class V — All Sections"
                className="w-full rounded-lg border border-violet-300/20 bg-white/8 px-3 py-2 text-base text-white placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none sm:text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-200/85">
                Academic Session
              </label>
              <input
                type="text"
                value={headerConfig.academicSession}
                onChange={(e) => onUpdateHeaderConfig({ academicSession: e.target.value })}
                placeholder="e.g. 2026"
                className="w-full rounded-lg border border-violet-300/20 bg-white/8 px-3 py-2 font-mono text-base tabular-nums text-white placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none sm:text-xs"
              />
            </div>
          </div>
        )}
      </section>

      {/* Filter & Search Bar + Dark Obsidian Ranked Data Table */}
      <section className="surface-card overflow-hidden rounded-[24px]">
        <div className="flex flex-col gap-3 border-b border-violet-300/15 bg-black/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/55" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, roll, status, rank…"
              className="w-full rounded-xl border border-violet-300/20 bg-white/8 py-2 pl-9 pr-3 text-base text-white placeholder:text-violet-200/45 focus:border-violet-400 focus:bg-white/12 focus:outline-none sm:text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-violet-300/15 bg-black/25 p-1">
            {(
              [
                { id: 'all', label: 'All', count: rows.length },
                { id: 'review', label: 'Verify Name', count: reviewCount },
                { id: 'ties', label: 'Ties', count: tieCount },
                { id: 'notes', label: 'AB / Notes', count: notesCount },
                { id: 'locked', label: 'Manual Rank', count: lockedCount },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTableFilter(f.id)}
                className={`btn-transition inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  tableFilter === f.id
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-violet-200/75 hover:text-white'
                }`}
              >
                <span>{f.label}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-80">
                  {f.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* ================================================================ */}
        {/* MOBILE (< 768px): Compact Stacked Student Cards (no cramped cols) */}
        {/* ================================================================ */}
        <div className="divide-y divide-violet-300/12 md:hidden">
          {filteredRows.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm font-semibold text-white">
                {rows.length === 0
                  ? 'No student entries recorded yet.'
                  : 'No rows match the current search or filter.'}
              </p>
              <p className="mt-1 text-xs text-violet-200/65">
                {rows.length === 0
                  ? 'Tap Scan in the bottom dock to upload a PDF, or tap "Add Row" above.'
                  : 'Clear the search box or switch back to "All".'}
              </p>
            </div>
          ) : (
            filteredRows.map((row) => (
              <article
                key={`card-${row.id}`}
                className={`space-y-3 p-4 ${row.hasUncertainName ? 'bg-red-500/12' : ''}`}
              >
                {/* Row 1: Rank + Name + Flag Toggle */}
                <div className="flex items-start gap-2.5">
                  {editingRankId === row.id ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        value={rankDraft}
                        onChange={(e) => setRankDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRankOverride(row.id);
                          if (e.key === 'Escape') setEditingRankId(null);
                        }}
                        autoFocus
                        className="h-11 w-14 rounded-xl border border-violet-400 bg-black/50 px-2 text-center font-mono text-base font-bold tabular-nums text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitRankOverride(row.id)}
                        aria-label="Save rank override"
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openRankEditor(row)}
                      title="Tap to override or lock rank"
                      className={`inline-flex h-11 min-w-[44px] shrink-0 flex-col items-center justify-center rounded-xl border px-2 font-mono tabular-nums ${
                        row.manualRankLocked
                          ? 'border-amber-400/45 bg-amber-500/15 text-amber-300'
                          : 'border-violet-300/25 bg-black/30 text-white'
                      }`}
                    >
                      <span className="text-[9px] font-sans font-semibold uppercase tracking-wide opacity-65">
                        Rank
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-sm font-bold leading-none">
                        {row.manualRankLocked && <Lock className="h-2.5 w-2.5" />}
                        {row.effectiveRank !== null ? row.effectiveRank : '—'}
                      </span>
                    </button>
                  )}

                  <div className="min-w-0 flex-1">
                    <label className="sr-only" htmlFor={`m-name-${row.id}`}>
                      Student name for {formatPageRef(row)}
                    </label>
                    <input
                      id={`m-name-${row.id}`}
                      type="text"
                      value={row.name}
                      placeholder="[UNREADABLE / MISSING NAME]"
                      onChange={(e) =>
                        onInlineUpdate(row.id, {
                          name: e.target.value,
                          needsNameReview:
                            e.target.value.trim().length < 2 ||
                            /unreadable|unclear|illegible|\.\.\./i.test(e.target.value),
                        })
                      }
                      className={`min-h-[44px] w-full rounded-xl border border-violet-300/15 bg-black/25 px-3 py-2 text-base focus:border-violet-400 focus:outline-none ${
                        row.hasUncertainName
                          ? 'border-red-400/45 font-bold text-red-400 placeholder:font-bold placeholder:text-red-400'
                          : 'font-semibold text-white placeholder:text-violet-300/40'
                      }`}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onInlineUpdate(row.id, {
                        needsNameReview: !row.needsNameReview,
                      })
                    }
                    aria-label="Toggle name review flag"
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                      row.hasUncertainName
                        ? 'border-red-400/45 bg-red-500/20 text-red-300'
                        : 'border-violet-300/18 bg-white/6 text-violet-300/55 hover:text-white'
                    }`}
                  >
                    <AlertCircle className="h-4 w-4" />
                  </button>
                </div>

                {/* Row 2: Prominent Marks Obtained + Page Ref Jump */}
                <div className="flex items-center justify-between gap-2.5 rounded-xl border border-violet-300/15 bg-black/25 px-3 py-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <label
                      htmlFor={`m-marks-${row.id}`}
                      className="shrink-0 text-[11px] font-semibold text-violet-200/75"
                    >
                      Marks
                    </label>
                    <input
                      id={`m-marks-${row.id}`}
                      type="number"
                      step="any"
                      inputMode="decimal"
                      value={row.marksObtained !== null ? String(row.marksObtained) : ''}
                      placeholder="—"
                      onChange={(e) => {
                        const parsed = parseNullableNumber(e.target.value);
                        onInlineUpdate(row.id, {
                          marksObtained: parsed,
                          state: 'saved',
                        });
                      }}
                      className="min-h-[40px] w-full max-w-[120px] rounded-lg border border-violet-300/20 bg-black/35 px-2.5 py-1.5 font-mono text-base font-bold tabular-nums text-emerald-300 focus:border-violet-400 focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => onJumpToPage(row.pageNumber)}
                    className="btn-transition inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-violet-300/20 bg-violet-500/15 px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-violet-200 hover:bg-violet-500/30 hover:text-white"
                  >
                    <span>{formatPageRef(row)}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Row 3: Old Roll No., Class/Sec, and Status tucked cleanly below */}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label
                      htmlFor={`m-roll-${row.id}`}
                      className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-violet-200/60"
                    >
                      Old Roll
                    </label>
                    <input
                      id={`m-roll-${row.id}`}
                      type="text"
                      value={row.oldRoll}
                      placeholder="—"
                      onChange={(e) =>
                        onInlineUpdate(row.id, { oldRoll: e.target.value })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-violet-300/15 bg-black/25 px-2.5 py-1.5 font-mono text-base tabular-nums text-violet-100 focus:border-violet-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`m-cls-${row.id}`}
                      className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-violet-200/60"
                    >
                      Class
                    </label>
                    <input
                      id={`m-cls-${row.id}`}
                      type="text"
                      value={row.className}
                      placeholder="—"
                      onChange={(e) =>
                        onInlineUpdate(row.id, { className: e.target.value })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-violet-300/15 bg-black/25 px-2.5 py-1.5 text-base text-violet-100 focus:border-violet-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`m-sec-${row.id}`}
                      className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-violet-200/60"
                    >
                      Sec
                    </label>
                    <input
                      id={`m-sec-${row.id}`}
                      type="text"
                      value={row.section}
                      placeholder="—"
                      onChange={(e) =>
                        onInlineUpdate(row.id, { section: e.target.value })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-violet-300/15 bg-black/25 px-2.5 py-1.5 text-base text-violet-100 focus:border-violet-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`m-note-${row.id}`}
                    className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-violet-200/60"
                  >
                    <span>Status / Notes</span>
                    {row.isTied && (
                      <span className="font-mono font-bold text-amber-300">TIE</span>
                    )}
                  </label>
                  <input
                    id={`m-note-${row.id}`}
                    type="text"
                    value={row.statusNote}
                    placeholder="Optional note (AB, ML, Verify…)"
                    onChange={(e) =>
                      onInlineUpdate(row.id, { statusNote: e.target.value })
                    }
                    className={`min-h-[40px] w-full rounded-lg border border-violet-300/15 bg-black/25 px-2.5 py-1.5 text-base focus:border-violet-400 focus:outline-none ${
                      /ab|ml|medical|verify/i.test(row.statusNote)
                        ? 'font-semibold text-amber-300'
                        : 'text-violet-100/85'
                    }`}
                  />
                </div>
              </article>
            ))
          )}
        </div>

        {/* ================================================================ */}
        {/* DESKTOP / TABLET (>= 768px): Full Multi-Column Ranked Table       */}
        {/* ================================================================ */}
        <div className="slim-scroll hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-violet-300/15 bg-white/4 text-xs font-semibold text-violet-200/85">
                <th className="w-20 px-3 py-3 text-right lg:w-24 lg:px-4">New Rank</th>
                <th className="min-w-[180px] px-3 py-3 lg:px-4">Name</th>
                <th className="w-24 px-2 py-3 lg:w-28 lg:px-3">Class / Sec</th>
                <th className="w-24 px-2 py-3 text-right lg:w-28 lg:px-3">Old Roll No.</th>
                <th className="w-28 px-2 py-3 text-right lg:w-32 lg:px-3">Marks Obtained</th>
                <th className="w-36 px-2 py-3 lg:w-44 lg:px-3">Status / Notes</th>
                <th className="w-24 px-3 py-3 text-right lg:w-28 lg:px-4">Page Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-300/10">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center">
                    <p className="text-sm font-semibold text-white">
                      {rows.length === 0
                        ? 'No student entries recorded yet.'
                        : 'No rows match the current search or filter.'}
                    </p>
                    <p className="mt-1 text-xs text-violet-200/65">
                      {rows.length === 0
                        ? 'Switch to Scan in the bottom dock to upload a PDF, or click "Add Row" above.'
                        : 'Try clearing the search box or switching to the "All" filter tab.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className={`transition-colors hover:bg-white/6 ${
                      row.hasUncertainName ? 'bg-red-500/12' : ''
                    }`}
                  >
                    {/* New Rank */}
                    <td className="px-3 py-2 text-right align-middle lg:px-4">
                      {editingRankId === row.id ? (
                        <div className="inline-flex items-center justify-end gap-1">
                          <input
                            type="number"
                            min={1}
                            value={rankDraft}
                            onChange={(e) => setRankDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRankOverride(row.id);
                              if (e.key === 'Escape') setEditingRankId(null);
                            }}
                            autoFocus
                            className="w-12 rounded border border-violet-400 bg-black/50 px-1.5 py-1 text-right font-mono text-xs font-bold tabular-nums text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitRankOverride(row.id)}
                            aria-label="Save rank override"
                            className="rounded p-1 text-emerald-300 hover:bg-emerald-500/20"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRankId(null)}
                            aria-label="Cancel rank override"
                            className="rounded p-1 text-violet-300 hover:bg-white/10"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {row.manualRankLocked && (
                            <button
                              type="button"
                              title={`Manual rank override (auto rank ${row.computedRank ?? '—'}). Click to unlock.`}
                              onClick={() =>
                                onInlineUpdate(row.id, {
                                  manualRankLocked: false,
                                  manualRankOverride: null,
                                })
                              }
                              className="rounded p-0.5 text-amber-300 hover:bg-amber-500/20"
                            >
                              <Lock className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openRankEditor(row)}
                            title="Click to manually override or lock rank"
                            className={`inline-flex min-w-[2.25rem] items-center justify-end gap-1 rounded-md px-1.5 py-0.5 font-mono text-sm font-bold tabular-nums hover:bg-white/12 ${
                              row.manualRankLocked ? 'text-amber-300' : 'text-white'
                            }`}
                          >
                            {row.effectiveRank !== null ? row.effectiveRank : '—'}
                            {!row.manualRankLocked && (
                              <Unlock className="h-3 w-3 text-violet-300/30 opacity-0 transition-opacity hover:opacity-100" />
                            )}
                          </button>
                        </div>
                      )}
                    </td>

                    {/* Name (BOLD RED when uncertain/partial/blank) */}
                    <td className="px-3 py-2 align-middle lg:px-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={row.name}
                          placeholder="[UNREADABLE / MISSING NAME]"
                          onChange={(e) =>
                            onInlineUpdate(row.id, {
                              name: e.target.value,
                              needsNameReview:
                                e.target.value.trim().length < 2 ||
                                /unreadable|unclear|illegible|\.\.\./i.test(e.target.value),
                            })
                          }
                          aria-label={`Student name for ${formatPageRef(row)}`}
                          className={`w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-sm transition-colors hover:border-violet-300/25 hover:bg-white/8 focus:border-violet-400 focus:bg-black/35 focus:outline-none ${
                            row.hasUncertainName
                              ? 'font-bold text-red-400 placeholder:font-bold placeholder:text-red-400'
                              : 'font-semibold text-white'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onInlineUpdate(row.id, {
                              needsNameReview: !row.needsNameReview,
                            })
                          }
                          title={
                            row.needsNameReview
                              ? 'Flagged for name check (click to clear flag)'
                              : 'Mark name as needing review (bold red)'
                          }
                          aria-label="Toggle name review flag"
                          className={`shrink-0 rounded-md p-1 transition-colors ${
                            row.hasUncertainName
                              ? 'text-red-400 hover:bg-red-500/20'
                              : 'text-violet-300/30 hover:bg-white/10 hover:text-violet-200'
                          }`}
                        >
                          <AlertCircle className="h-4 w-4" />
                        </button>
                      </div>
                    </td>

                    {/* Class / Sec */}
                    <td className="px-2 py-2 align-middle lg:px-3">
                      <div className="flex items-center gap-0.5">
                        <input
                          type="text"
                          value={row.className}
                          placeholder="Cls"
                          aria-label={`Class for ${formatPageRef(row)}`}
                          onChange={(e) =>
                            onInlineUpdate(row.id, { className: e.target.value })
                          }
                          className="w-11 rounded-md border border-transparent bg-transparent px-1 py-1 text-xs font-medium text-violet-100 hover:border-violet-300/25 hover:bg-white/8 focus:border-violet-400 focus:bg-black/35 focus:outline-none"
                        />
                        <span className="text-violet-300/35">/</span>
                        <input
                          type="text"
                          value={row.section}
                          placeholder="Sec"
                          aria-label={`Section for ${formatPageRef(row)}`}
                          onChange={(e) =>
                            onInlineUpdate(row.id, { section: e.target.value })
                          }
                          className="w-9 rounded-md border border-transparent bg-transparent px-1 py-1 text-xs font-medium text-violet-100 hover:border-violet-300/25 hover:bg-white/8 focus:border-violet-400 focus:bg-black/35 focus:outline-none"
                        />
                      </div>
                    </td>

                    {/* Old Roll No. */}
                    <td className="px-2 py-2 text-right align-middle lg:px-3">
                      <input
                        type="text"
                        value={row.oldRoll}
                        placeholder="—"
                        aria-label={`Old roll number for ${formatPageRef(row)}`}
                        onChange={(e) =>
                          onInlineUpdate(row.id, { oldRoll: e.target.value })
                        }
                        className="w-16 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-right font-mono text-xs font-medium tabular-nums text-violet-100 hover:border-violet-300/25 hover:bg-white/8 focus:border-violet-400 focus:bg-black/35 focus:outline-none lg:w-20"
                      />
                    </td>

                    {/* Marks Obtained */}
                    <td className="px-2 py-2 text-right align-middle lg:px-3">
                      <input
                        type="number"
                        step="any"
                        value={row.marksObtained !== null ? String(row.marksObtained) : ''}
                        placeholder="—"
                        aria-label={`Marks obtained for ${formatPageRef(row)}`}
                        onChange={(e) => {
                          const parsed = parseNullableNumber(e.target.value);
                          onInlineUpdate(row.id, {
                            marksObtained: parsed,
                            state: 'saved',
                          });
                        }}
                        className="w-20 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-right font-mono text-sm font-bold tabular-nums text-emerald-300 hover:border-violet-300/25 hover:bg-white/8 focus:border-violet-400 focus:bg-black/35 focus:outline-none lg:w-24"
                      />
                    </td>

                    {/* Status / Notes */}
                    <td className="px-2 py-2 align-middle lg:px-3">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={row.statusNote}
                          placeholder={row.isTied ? 'TIE' : '—'}
                          aria-label={`Status or notes for ${formatPageRef(row)}`}
                          onChange={(e) =>
                            onInlineUpdate(row.id, { statusNote: e.target.value })
                          }
                          className={`w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-xs hover:border-violet-300/25 hover:bg-white/8 focus:border-violet-400 focus:bg-black/35 focus:outline-none ${
                            /ab|ml|medical|verify/i.test(row.statusNote)
                              ? 'font-semibold text-amber-300'
                              : 'text-violet-100/80'
                          }`}
                        />
                        {row.isTied && (
                          <span className="shrink-0 font-mono text-[10px] font-bold text-amber-300">
                            TIE
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Page Ref */}
                    <td className="px-3 py-2 text-right align-middle lg:px-4">
                      <button
                        type="button"
                        onClick={() => onJumpToPage(row.pageNumber)}
                        title={`Inspect page ${row.pageNumber} in PDF viewer`}
                        className="btn-transition inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 font-mono text-xs font-semibold tabular-nums text-violet-300 hover:bg-violet-500/20 hover:text-white"
                      >
                        {formatPageRef(row)}
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-violet-300/15 bg-black/20 px-4 py-2.5 text-[11px] text-violet-200/70">
          <span>
            Tap any field to edit inline — ranking updates strictly from{' '}
            <strong className="text-white">Marks Obtained</strong>. Exported PDFs render bold red names on crisp white paper.
          </span>
          <span className="font-mono tabular-nums text-violet-200/60">
            Showing {filteredRows.length} of {rows.length} rows
          </span>
        </div>
      </section>
    </div>
  );
}
