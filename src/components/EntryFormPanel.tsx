import React, { useEffect, useRef, useState } from 'react';
import {
  Save,
  ArrowRightCircle,
  Eraser,
  Undo2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Table2,
} from 'lucide-react';
import { StudentEntry } from '../types/ranker';
import { parseNullableNumber } from '../utils/ranking';

interface EntryFormPanelProps {
  activePage: number;
  totalPages: number;
  entry: StudentEntry;
  autoUppercase: boolean;
  onToggleAutoUppercase: (next: boolean) => void;
  useTieBreaker: boolean;
  onToggleUseTieBreaker: (next: boolean) => void;
  canUndo: boolean;
  onSaveEntry: (
    patch: {
      name: string;
      className: string;
      section: string;
      oldRoll: string;
      marksObtained: number | null;
      tieBreakerScore: number | null;
      statusNote: string;
      needsNameReview: boolean;
    },
    advanceAfterSave: boolean,
  ) => void;
  onClearPage: () => void;
  onUndo: () => void;
  onViewResults: () => void;
  savedCount: number;
  storageError: string | null;
}

const QUICK_NOTES = ['AB', 'ML', 'Medical', 'Verify total'] as const;

export function EntryFormPanel({
  activePage,
  totalPages,
  entry,
  autoUppercase,
  onToggleAutoUppercase,
  useTieBreaker,
  onToggleUseTieBreaker,
  canUndo,
  onSaveEntry,
  onClearPage,
  onUndo,
  onViewResults,
  savedCount,
  storageError,
}: EntryFormPanelProps) {
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(entry.name);
  const [className, setClassName] = useState(entry.className);
  const [section, setSection] = useState(entry.section);
  const [oldRoll, setOldRoll] = useState(entry.oldRoll);
  const [marksRaw, setMarksRaw] = useState(
    entry.marksObtained !== null ? String(entry.marksObtained) : '',
  );
  const [tieBreakerRaw, setTieBreakerRaw] = useState(
    entry.tieBreakerScore !== null ? String(entry.tieBreakerScore) : '',
  );
  const [statusNote, setStatusNote] = useState(entry.statusNote);
  const [needsNameReview, setNeedsNameReview] = useState(entry.needsNameReview);
  const [showAdvanced, setShowAdvanced] = useState(useTieBreaker || entry.tieBreakerScore !== null);
  const [formHint, setFormHint] = useState<string | null>(null);

  useEffect(() => {
    setName(entry.name);
    setClassName(entry.className);
    setSection(entry.section);
    setOldRoll(entry.oldRoll);
    setMarksRaw(entry.marksObtained !== null ? String(entry.marksObtained) : '');
    setTieBreakerRaw(entry.tieBreakerScore !== null ? String(entry.tieBreakerScore) : '');
    setStatusNote(entry.statusNote);
    setNeedsNameReview(entry.needsNameReview);
    setFormHint(null);
  }, [
    activePage,
    entry.name,
    entry.className,
    entry.section,
    entry.oldRoll,
    entry.marksObtained,
    entry.tieBreakerScore,
    entry.statusNote,
    entry.needsNameReview,
  ]);

  const buildPayload = () => {
    const cleanedName = autoUppercase ? name.trim().toUpperCase() : name.trim();
    const parsedMarks = parseNullableNumber(marksRaw);
    const parsedTieBreaker = parseNullableNumber(tieBreakerRaw);
    const autoFlag =
      needsNameReview ||
      !cleanedName ||
      /unreadable|unclear|illegible|\.\.\./i.test(cleanedName);
    return {
      name: cleanedName,
      className: autoUppercase ? className.trim().toUpperCase() : className.trim(),
      section: autoUppercase ? section.trim().toUpperCase() : section.trim(),
      oldRoll: oldRoll.trim(),
      marksObtained: parsedMarks,
      tieBreakerScore: parsedTieBreaker,
      statusNote: statusNote.trim(),
      needsNameReview: autoFlag,
    };
  };

  const handleSave = (advance: boolean) => {
    if (marksRaw.trim() !== '' && parseNullableNumber(marksRaw) === null) {
      setFormHint('Please enter a valid number for Marks Obtained.');
      return;
    }
    setFormHint(null);
    onSaveEntry(buildPayload(), advance);
    if (advance) {
      window.setTimeout(() => nameInputRef.current?.focus(), 40);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSave(true);
  };

  const appendQuickNote = (tag: string) => {
    const existing = statusNote.trim();
    if (!existing) {
      setStatusNote(tag);
      return;
    }
    const parts = existing.split(/\s*,\s*/);
    if (parts.some((p) => p.toLowerCase() === tag.toLowerCase())) {
      setStatusNote(parts.filter((p) => p.toLowerCase() !== tag.toLowerCase()).join(', '));
    } else {
      setStatusNote(`${existing}, ${tag}`);
    }
  };

  const isFlaggedName = needsNameReview || !name.trim();

  return (
    <section
      aria-label="Student Entry Form"
      className="surface-card flex flex-col rounded-[24px] p-5 text-slate-100 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-violet-300/15 pb-4">
        <div>
          <div className="text-xs font-medium text-violet-200/75">
            Page{' '}
            <span className="font-mono font-semibold tabular-nums text-white">
              {activePage}
            </span>{' '}
            of{' '}
            <span className="font-mono font-semibold tabular-nums text-white">
              {totalPages}
            </span>
          </div>
          <h2 className="font-display mt-1 text-xl font-semibold tracking-tight text-white">
            Student Marks &amp; Details
          </h2>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-violet-300/20 bg-white/6 px-2.5 py-1.5 text-xs font-medium text-violet-100 select-none hover:bg-white/10">
          <input
            type="checkbox"
            checked={autoUppercase}
            onChange={(e) => onToggleAutoUppercase(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-violet-300/40 bg-black/30 text-violet-500"
          />
          Auto-Uppercase
        </label>
      </div>

      {storageError && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/15 p-3 text-xs text-amber-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <span>{storageError}</span>
        </div>
      )}

      {formHint && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/15 p-3 text-xs font-medium text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formHint}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 flex flex-1 flex-col space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="entry-name" className="text-sm font-semibold text-violet-100">
              Student Name
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-red-300 select-none">
              <input
                type="checkbox"
                checked={needsNameReview}
                onChange={(e) => setNeedsNameReview(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-red-300/40 bg-black/30 text-red-500"
              />
              Needs Name Check (Red)
            </label>
          </div>
          <input
            ref={nameInputRef}
            id="entry-name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => {
              const v = e.target.value;
              setName(autoUppercase ? v.toUpperCase() : v);
              if (
                needsNameReview &&
                v.trim().length >= 3 &&
                !/unreadable|unclear|illegible/i.test(v)
              ) {
                setNeedsNameReview(false);
              }
            }}
            placeholder="e.g. BANASHREE MONDAL or [UNREADABLE]"
            className={`w-full rounded-xl border px-3.5 py-3 text-base transition-colors focus:outline-none focus:ring-2 ${
              isFlaggedName && name.trim()
                ? 'border-red-400/55 bg-red-500/15 font-bold text-red-300 placeholder:font-normal placeholder:text-violet-300/40 focus:border-red-400 focus:ring-red-500/25'
                : 'border-violet-300/22 bg-black/30 font-semibold text-white placeholder:font-normal placeholder:text-violet-300/40 focus:border-violet-400 focus:ring-violet-500/25'
            }`}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="entry-class" className="mb-1.5 block text-sm font-semibold text-violet-100">
              Class
            </label>
            <input
              id="entry-class"
              type="text"
              autoComplete="off"
              value={className}
              onChange={(e) =>
                setClassName(autoUppercase ? e.target.value.toUpperCase() : e.target.value)
              }
              placeholder="e.g. V"
              className="w-full rounded-xl border border-violet-300/22 bg-black/30 px-3.5 py-2.5 text-base font-semibold text-white placeholder:font-normal placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="entry-section" className="mb-1.5 block text-sm font-semibold text-violet-100">
              Section
            </label>
            <input
              id="entry-section"
              type="text"
              autoComplete="off"
              value={section}
              onChange={(e) =>
                setSection(autoUppercase ? e.target.value.toUpperCase() : e.target.value)
              }
              placeholder="e.g. A"
              className="w-full rounded-xl border border-violet-300/22 bg-black/30 px-3.5 py-2.5 text-base font-semibold text-white placeholder:font-normal placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="entry-roll" className="mb-1.5 block text-sm font-semibold text-violet-100">
              Old Roll No.
            </label>
            <input
              id="entry-roll"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={oldRoll}
              onChange={(e) => setOldRoll(e.target.value)}
              placeholder="e.g. 14"
              className="w-full rounded-xl border border-violet-300/22 bg-black/30 px-3.5 py-2.5 font-mono text-base font-semibold tabular-nums text-white placeholder:font-sans placeholder:font-normal placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none sm:text-sm"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-violet-400/28 bg-violet-500/12 p-4">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="entry-marks" className="text-sm font-bold text-white">
              Marks Obtained
            </label>
            <span className="text-[11px] font-medium text-violet-200/75">
              Strict ranking value
            </span>
          </div>
          <input
            id="entry-marks"
            type="number"
            step="any"
            inputMode="decimal"
            autoComplete="off"
            value={marksRaw}
            onChange={(e) => setMarksRaw(e.target.value)}
            placeholder="e.g. 432"
            className="w-full rounded-xl border border-violet-300/30 bg-black/35 px-4 py-3 font-mono text-2xl font-bold tabular-nums text-emerald-300 placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
          />

          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((s) => !s)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-200 hover:text-white"
            >
              {showAdvanced ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              Optional Tie-Breaker Score
            </button>

            {showAdvanced && (
              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="entry-tiebreaker"
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={tieBreakerRaw}
                  onChange={(e) => setTieBreakerRaw(e.target.value)}
                  placeholder="Optional score"
                  className="w-full flex-1 rounded-lg border border-violet-300/22 bg-black/30 px-3 py-2 font-mono text-base font-semibold tabular-nums text-white placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none sm:text-sm"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs font-medium text-violet-100/80 select-none">
                  <input
                    type="checkbox"
                    checked={useTieBreaker}
                    onChange={(e) => onToggleUseTieBreaker(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-violet-300/40 bg-black/30 text-violet-500"
                  />
                  Apply in rank
                </label>
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="entry-notes" className="text-sm font-semibold text-violet-100">
              Status / Notes
            </label>
            <div className="flex flex-wrap items-center gap-1">
              {QUICK_NOTES.map((tag) => {
                const active = statusNote
                  .toLowerCase()
                  .split(/\s*,\s*/)
                  .includes(tag.toLowerCase());
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => appendQuickNote(tag)}
                    className={`btn-transition whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                      active
                        ? 'border-amber-400/50 bg-amber-500/25 text-amber-200'
                        : 'border-violet-300/20 bg-white/6 text-violet-200/80 hover:border-amber-300/40 hover:bg-amber-500/15 hover:text-amber-200'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
          <input
            id="entry-notes"
            type="text"
            autoComplete="off"
            value={statusNote}
            onChange={(e) => setStatusNote(e.target.value)}
            placeholder="Optional (e.g. AB, ML, Medical, Verify total)"
            className="w-full rounded-xl border border-violet-300/22 bg-black/30 px-3.5 py-2.5 text-base text-white placeholder:text-violet-300/40 focus:border-violet-400 focus:outline-none sm:text-sm"
          />
        </div>

        <div className="mt-auto space-y-2.5 pt-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
            <button
              type="submit"
              className="btn-transition inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:from-violet-500 hover:to-fuchsia-500"
            >
              <ArrowRightCircle className="h-4 w-4" />
              Save &amp; Next
              <kbd className="ml-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
                Enter
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => handleSave(false)}
              className="btn-transition inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-violet-300/22 bg-white/8 px-4 py-3 text-sm font-semibold text-white hover:bg-white/14"
            >
              <Save className="h-4 w-4 text-violet-200" />
              Save Only
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-violet-300/15 pt-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className="btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-violet-300/20 bg-white/6 px-3 py-1.5 text-xs font-semibold text-violet-100 hover:bg-white/12 disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={onClearPage}
                className="btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-violet-300/20 bg-white/6 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-200"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>

            <button
              type="button"
              onClick={onViewResults}
              className="btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-400/35 bg-emerald-500/18 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/28"
            >
              <Table2 className="h-3.5 w-3.5" />
              Ranked Table ({savedCount})
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
