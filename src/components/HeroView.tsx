import React from 'react';
import {
  ArrowRight,
  FolderOpen,
  ShieldCheck,
  TableProperties,
  BookOpenText,
} from 'lucide-react';
import { SquircleUploadZone } from './SquircleUploadZone';
import { BentoMetricsStrip } from './BentoMetricsStrip';
import { DocumentLayoutMode } from '../types/ranker';

interface HeroViewProps {
  documentMode: DocumentLayoutMode;
  onChangeDocumentMode: (mode: DocumentLayoutMode) => void;
  onRequestAttachPdf: () => void;
  onDropPdf: (files: File[]) => void;
  onRequestResumeJson: () => void;
  isLoadingPdf: boolean;
  totalPages: number;
  rankedCount: number;
  flaggedCount: number;
  topScore: number | null;
}

/**
 * Dark obsidian-violet bento landing dashboard:
 * - Editorial Fraunces serif headline + concise subtitle
 * - 4-tile bento summary strip (Pages Scanned, Students Ranked, Flagged Names, Top Score)
 * - Clean Tabulation Sheet vs Report Card Booklet segmented control
 * - Sleek dark frosted squircle dropzone with glowing violet/magenta hover ring
 */
export function HeroView({
  documentMode,
  onChangeDocumentMode,
  onRequestAttachPdf,
  onDropPdf,
  onRequestResumeJson,
  isLoadingPdf,
  totalPages,
  rankedCount,
  flaggedCount,
  topScore,
}: HeroViewProps) {
  return (
    <main className="no-print safe-pb-dock mx-auto flex w-full max-w-[1400px] flex-1 flex-col justify-center px-4 pt-5 sm:px-6 lg:pt-8">
      <div className="mx-auto w-full max-w-5xl">
      {/* Editorial Display Title */}
      <header className="mb-7 text-center sm:mb-8">
        <div className="surface-capsule mx-auto inline-flex items-center justify-center rounded-full px-6 py-2.5 sm:px-8 sm:py-3">
          <h1 className="font-display text-balance text-2xl font-semibold tracking-tight text-white sm:text-3xl md:text-[34px]">
            Holistic Report Card Ranker
          </h1>
        </div>
        <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-violet-100/75">
          Automatic handwriting extraction for West Bengal government school marksheets and report cards. Sorted strictly by marks obtained, with uncertain names flagged in bold red.
        </p>
      </header>

      {/* Bento Summary Metrics Strip */}
      <div className="mb-5">
        <BentoMetricsStrip
          pagesScanned={totalPages}
          studentsRanked={rankedCount}
          flaggedNames={flaggedCount}
          topScore={topScore}
        />
      </div>

      {/* Main Bento Action Card: Layout Mode Switch + Squircle Dropzone */}
      <section className="space-y-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
          <div
            className="surface-bento grid grid-cols-2 items-center gap-1 rounded-2xl p-1 sm:inline-flex lg:hidden"
            role="group"
            aria-label="Choose PDF layout type"
          >
            <button
              type="button"
              onClick={() => onChangeDocumentMode('tabulation')}
              className={`btn-transition inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold sm:min-h-0 sm:px-3.5 sm:text-sm ${
                documentMode === 'tabulation'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_16px_rgba(168,85,247,0.4)]'
                  : 'text-violet-100/75 hover:bg-white/8 hover:text-white'
              }`}
            >
              <TableProperties className="h-4 w-4 shrink-0" />
              Tabulation Sheet
            </button>
            <button
              type="button"
              onClick={() => onChangeDocumentMode('booklet')}
              className={`btn-transition inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold sm:min-h-0 sm:px-3.5 sm:text-sm ${
                documentMode === 'booklet'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_16px_rgba(168,85,247,0.4)]'
                  : 'text-violet-100/75 hover:bg-white/8 hover:text-white'
              }`}
            >
              <BookOpenText className="h-4 w-4 shrink-0" />
              Report Booklet
            </button>
          </div>

          <button
            type="button"
            onClick={onRequestResumeJson}
            className="btn-transition obsidian-pill inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold text-violet-100 hover:border-violet-300/45 hover:text-white sm:min-h-0"
          >
            <FolderOpen className="h-3.5 w-3.5 text-violet-300" />
            Resume Session (.json)
          </button>
        </div>

        {/* Sleek Dark Frosted Squircle Dropzone */}
        <SquircleUploadZone
          documentMode={documentMode}
          onActivate={onRequestAttachPdf}
          onDropPdf={onDropPdf}
          isLoading={isLoadingPdf}
        />
      </section>

      {/* Compact workflow & privacy footer strip */}
      <div className="mt-6 flex flex-col items-center justify-between gap-3 text-xs text-violet-200/75 sm:flex-row">
        <div
          className="inline-flex flex-wrap items-center justify-center gap-2 font-medium"
          aria-label="Workflow steps"
        >
          <span>
            <span className="font-mono font-semibold tabular-nums text-violet-300">1.</span>{' '}
            Attach PDF
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-violet-300/60" aria-hidden="true" />
          <span>
            <span className="font-mono font-semibold tabular-nums text-violet-300">2.</span>{' '}
            Auto-Extract &amp; Rank
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-violet-300/60" aria-hidden="true" />
          <span>
            <span className="font-mono font-semibold tabular-nums text-violet-300">3.</span>{' '}
            Export Clean PDF
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 text-center text-violet-200/70">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
          <span>Server-side Gemini Vision · Local session backups</span>
        </div>
      </div>
      </div>
    </main>
  );
}
