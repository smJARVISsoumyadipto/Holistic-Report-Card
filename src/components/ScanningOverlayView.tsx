import React from 'react';
import { Loader2, Square, AlertCircle } from 'lucide-react';
import { DocumentLayoutMode, ScanProgressState } from '../types/ranker';
import { BookPenProgress } from './BookPenProgress';

interface ScanningOverlayViewProps {
  progress: ScanProgressState;
  documentMode: DocumentLayoutMode;
  modelName: string;
  onCancel: () => void;
}

export function ScanningOverlayView({
  progress,
  documentMode,
  modelName,
  onCancel,
}: ScanningOverlayViewProps) {
  const total = Math.max(1, progress.totalPages);
  const completedSteps = Math.max(0, progress.currentPage - 1);
  const pct = Math.min(100, Math.round(((completedSteps + 0.45) / total) * 100));

  return (
    <div className="no-print safe-pb-dock flex min-h-[100dvh] flex-col items-center justify-center px-4 pt-20">
      <div className="surface-card w-full max-w-lg rounded-[28px] p-6 text-center sm:p-8">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-white">
          Scanning Report Pages…
        </h2>

        <p className="mt-1.5 text-sm text-violet-100/75">
          {progress.statusMessage ||
            `Reading ${
              documentMode === 'tabulation'
                ? 'Tabulation Sheet rows'
                : 'Report Card Booklet page'
            } using Gemini Vision`}
        </p>

        {/* Animated Open-Book & Moving Pen/Nib Progress Indicator on crisp light-tinted stage */}
        <div className="my-5 rounded-2xl border border-violet-200/35 bg-gradient-to-b from-indigo-50 via-white to-violet-50 px-4 py-5 shadow-inner">
          <BookPenProgress
            percent={pct}
            currentPage={progress.currentPage}
            totalPages={progress.totalPages}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-violet-100/80">
          <span className="inline-flex items-center gap-1.5 font-medium text-white">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-300" />
            Extracted:{' '}
            <span className="font-mono font-bold tabular-nums text-violet-200">
              {progress.extractedCount}
            </span>{' '}
            student{progress.extractedCount === 1 ? '' : 's'}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-violet-200/70">
            {modelName}
          </span>
        </div>

        {progress.warnings.length > 0 && (
          <div className="mt-4 max-h-28 overflow-y-auto rounded-xl border border-amber-400/30 bg-amber-500/12 p-3 text-left text-xs text-amber-100">
            {progress.warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-2 py-0.5">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex items-center justify-center">
          <button
            type="button"
            onClick={onCancel}
            className="btn-transition inline-flex items-center gap-2 rounded-xl border border-violet-300/25 bg-white/8 px-4 py-2 text-xs font-semibold text-violet-100 hover:border-red-400/50 hover:bg-red-500/20 hover:text-red-100"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop &amp; Show Extracted Rows
          </button>
        </div>
      </div>
    </div>
  );
}
