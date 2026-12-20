import React, { useEffect, useRef } from 'react';
import { ShieldCheck, FileUp, X } from 'lucide-react';
import { DocumentLayoutMode } from '../types/ranker';

interface PermissionModalProps {
  open: boolean;
  fileSummary?: string | null;
  documentMode: DocumentLayoutMode;
  isAppendMode?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function PermissionModal({
  open,
  fileSummary,
  documentMode,
  isAppendMode = false,
  onConfirm,
  onCancel,
}: PermissionModalProps) {
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    confirmBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="permission-dialog-title"
      onClick={onCancel}
    >
      <div
        className="surface-card relative max-h-[90dvh] w-full overflow-y-auto rounded-t-[28px] rounded-b-none px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-slate-100 sm:max-w-md sm:rounded-[26px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-violet-200/30 sm:hidden" />
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close dialog"
          className="btn-transition absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-xl text-violet-300/65 hover:bg-white/10 hover:text-white sm:right-4 sm:top-4 sm:h-8 sm:w-8 sm:rounded-lg"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/18 text-emerald-300">
          <ShieldCheck className="h-5 w-5" />
        </div>

        <h2
          id="permission-dialog-title"
          className="font-display text-xl font-semibold tracking-tight text-white"
        >
          {isAppendMode ? 'Append PDF & Auto-Scan' : 'Ready for Automatic Scan'}
        </h2>

        <p className="mt-2.5 text-sm leading-relaxed text-violet-100/75">
          {fileSummary ? (
            <>
              Selected:{' '}
              <span className="font-semibold text-white">{fileSummary}</span>.{' '}
            </>
          ) : null}
          PDF pages render locally inside your browser as a{' '}
          <strong className="text-white">
            {documentMode === 'tabulation'
              ? 'Tabulation Sheet (multiple rows per page)'
              : 'Report Card Booklet (1 student per page)'}
          </strong>{' '}
          and are analyzed via the app&apos;s server-side Gemini Vision endpoint.
        </p>

        <div className="mt-4 space-y-2 rounded-2xl border border-violet-300/15 bg-black/25 p-3.5 text-xs text-violet-100/80">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 font-mono font-semibold text-violet-300">1.</span>
            <span>Extracts Old Roll No., Student Name, and Marks Obtained as strict JSON.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="mt-0.5 font-mono font-semibold text-violet-300">2.</span>
            <span>Ranks strictly by Marks Obtained descending.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="mt-0.5 font-mono font-semibold text-violet-300">3.</span>
            <span>Exports crisp white-paper PDFs with bold red flagged names.</span>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="btn-transition min-h-[44px] whitespace-nowrap rounded-xl border border-violet-300/20 bg-white/6 px-4 py-2.5 text-sm font-medium text-violet-100 hover:bg-white/12 sm:min-h-0 sm:rounded-lg sm:py-2"
          >
            Cancel
          </button>

          <button
            ref={confirmBtnRef}
            type="button"
            onClick={onConfirm}
            className="btn-transition inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-violet-500 hover:to-fuchsia-500 sm:min-h-0 sm:rounded-lg sm:py-2"
          >
            <FileUp className="h-4 w-4" />
            {fileSummary ? 'Start Full Auto-Scan' : 'Choose PDF & Scan'}
          </button>
        </div>
      </div>
    </div>
  );
}
