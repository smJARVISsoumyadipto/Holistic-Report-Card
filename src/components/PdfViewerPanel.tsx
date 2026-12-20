import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  SkipForward,
  ScanText,
  FilePlus2,
  Square,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Ban,
} from 'lucide-react';
import { PageFilter, RegionPreset, StudentEntry } from '../types/ranker';
import { pdfEngine } from '../utils/pdfEngine';

interface PdfViewerPanelProps {
  totalPages: number;
  activePage: number;
  activeEntry: StudentEntry;
  pageFilter: PageFilter;
  onChangeFilter: (filter: PageFilter) => void;
  filteredPages: number[];
  onNavigatePage: (page: number) => void;
  onRotatePage: (delta: number) => void;
  onToggleSkipPage: () => void;
  onAppendPdf: () => void;
  hasPdfLoadedForPage: boolean;
  onScanCurrentPage: () => void;
  onStartBatchScan: () => void;
  onStopBatchScan: () => void;
  isScanningPage: boolean;
  batchScanState: { active: boolean; current: number; total: number; message: string };
  counts: { all: number; pending: number; completed: number; skipped: number };
}

export function PdfViewerPanel({
  totalPages,
  activePage,
  activeEntry,
  pageFilter,
  onChangeFilter,
  filteredPages,
  onNavigatePage,
  onRotatePage,
  onToggleSkipPage,
  onAppendPdf,
  hasPdfLoadedForPage,
  onScanCurrentPage,
  onStartBatchScan,
  onStopBatchScan,
  isScanningPage,
  batchScanState,
  counts,
}: PdfViewerPanelProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [fitWidthMode, setFitWidthMode] = useState<boolean>(true);
  const [regionPreset, setRegionPreset] = useState<RegionPreset>('full');
  const [jumpInput, setJumpInput] = useState<string>(String(activePage));
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    setJumpInput(String(activePage));
  }, [activePage]);

  const computeFitWidthScale = useCallback(async (pageNum: number, rotation: number) => {
    const container = viewportRef.current;
    const resolved = pdfEngine.resolvePage(pageNum);
    if (!container || !resolved) return 1;
    try {
      const page = await resolved.doc.getPage(resolved.localPageNumber);
      const totalRot = (page.rotate + rotation) % 360;
      const vp = page.getViewport({ scale: 1, rotation: totalRot });
      page.cleanup();
      const availWidth = Math.max(container.clientWidth - 40, 260);
      const scale = availWidth / vp.width;
      return Math.min(Math.max(scale, 0.4), 2.4);
    } catch {
      return 1;
    }
  }, []);

  // Lazy single-page render on activePage, rotation, or zoom change
  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;

    if (!canvas || !hasPdfLoadedForPage || totalPages === 0) {
      setIsRendering(false);
      setRenderError(null);
      return;
    }

    const runRender = async () => {
      setIsRendering(true);
      setRenderError(null);
      try {
        let targetScale = zoomScale;
        if (fitWidthMode) {
          targetScale = await computeFitWidthScale(activePage, activeEntry.rotation);
          if (cancelled) return;
          setZoomScale(Number(targetScale.toFixed(2)));
        }

        const result = await pdfEngine.renderPageToCanvas(
          activePage,
          canvas,
          targetScale,
          activeEntry.rotation,
        );
        if (cancelled) return;
        if (result) {
          setNaturalSize({ w: result.naturalWidth, h: result.naturalHeight });
          // Scroll to preset region smoothly
          const vp = viewportRef.current;
          if (vp) {
            if (regionPreset === 'header') {
              vp.scrollTo({ top: 0, behavior: 'auto' });
            } else if (regionPreset === 'marks') {
              vp.scrollTo({ top: Math.max(0, vp.scrollHeight * 0.56), behavior: 'auto' });
            } else {
              vp.scrollTo({ top: 0, behavior: 'auto' });
            }
          }
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Unable to render this PDF page.';
        setRenderError(msg);
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    };

    runRender();

    return () => {
      cancelled = true;
      pdfEngine.cancelActiveRender();
    };
  }, [
    activePage,
    activeEntry.rotation,
    zoomScale,
    fitWidthMode,
    hasPdfLoadedForPage,
    totalPages,
    regionPreset,
    computeFitWidthScale,
  ]);

  // Refit width on container resize if fitWidthMode is active
  useEffect(() => {
    if (!fitWidthMode || !hasPdfLoadedForPage) return;
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let timer: number | undefined;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        const s = await computeFitWidthScale(activePage, activeEntry.rotation);
        setZoomScale((prev) => (Math.abs(prev - s) > 0.04 ? Number(s.toFixed(2)) : prev));
      }, 120);
    });
    ro.observe(el);
    return () => {
      window.clearTimeout(timer);
      ro.disconnect();
    };
  }, [fitWidthMode, hasPdfLoadedForPage, activePage, activeEntry.rotation, computeFitWidthScale]);

  const currentIdx = filteredPages.indexOf(activePage);
  const canPrev =
    currentIdx > 0 || (currentIdx === -1 && filteredPages.some((p) => p < activePage));
  const canNext =
    (currentIdx !== -1 && currentIdx < filteredPages.length - 1) ||
    (currentIdx === -1 && filteredPages.some((p) => p > activePage));

  const goPrev = () => {
    if (currentIdx > 0) {
      onNavigatePage(filteredPages[currentIdx - 1]);
    } else {
      const earlier = filteredPages.filter((p) => p < activePage);
      if (earlier.length > 0) onNavigatePage(earlier[earlier.length - 1]);
      else if (activePage > 1) onNavigatePage(activePage - 1);
    }
  };

  const goNext = () => {
    if (currentIdx !== -1 && currentIdx < filteredPages.length - 1) {
      onNavigatePage(filteredPages[currentIdx + 1]);
    } else {
      const later = filteredPages.filter((p) => p > activePage);
      if (later.length > 0) onNavigatePage(later[0]);
      else if (activePage < totalPages) onNavigatePage(activePage + 1);
    }
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(jumpInput);
    if (Number.isInteger(target) && target >= 1 && target <= totalPages) {
      onNavigatePage(target);
    } else {
      setJumpInput(String(activePage));
    }
  };

  const applyPreset = (preset: RegionPreset) => {
    setRegionPreset(preset);
    if (preset === 'full') {
      setFitWidthMode(true);
    } else {
      setFitWidthMode(false);
      setZoomScale(preset === 'header' ? 1.45 : 1.5);
    }
  };

  const statusMeta = (() => {
    if (activeEntry.state === 'skipped') {
      return {
        label: 'Skipped',
        className: 'border-amber-400/35 bg-amber-500/18 text-amber-200',
        Icon: Ban,
      };
    }
    if (activeEntry.state === 'saved' && activeEntry.needsNameReview) {
      return {
        label: 'Needs Name Check',
        className: 'border-red-400/35 bg-red-500/18 text-red-300',
        Icon: AlertCircle,
      };
    }
    if (activeEntry.state === 'saved') {
      return {
        label: 'Saved',
        className: 'border-emerald-400/35 bg-emerald-500/18 text-emerald-200',
        Icon: CheckCircle2,
      };
    }
    return {
      label: 'Pending',
      className: 'border-violet-300/25 bg-white/8 text-violet-200',
      Icon: Clock,
    };
  })();

  const StatusIcon = statusMeta.Icon;

  return (
    <section
      aria-label="Scanned PDF Page Viewer"
      className="surface-card flex flex-col overflow-hidden rounded-[24px] lg:sticky lg:top-20 lg:h-[calc(100dvh-11rem)]"
    >
      {/* Top toolbar: Filter toggle + page status */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-300/15 bg-black/25 px-3.5 py-2.5">
        <div
          className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-violet-300/15 bg-black/30 p-0.5"
          role="tablist"
          aria-label="Filter pages by status"
        >
          {(
            [
              { id: 'all', label: 'All', count: counts.all },
              { id: 'pending', label: 'Pending', count: counts.pending },
              { id: 'completed', label: 'Saved', count: counts.completed },
              { id: 'skipped', label: 'Skipped', count: counts.skipped },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={pageFilter === tab.id}
              onClick={() => onChangeFilter(tab.id)}
              className={`btn-transition inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                pageFilter === tab.id
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-violet-200/75 hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono text-[11px] tabular-nums opacity-80">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${statusMeta.className}`}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          {statusMeta.label}
        </span>
      </div>

      {/* Navigation & Page Manipulation Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-300/15 bg-black/15 px-3.5 py-2">
        {/* Prev / Jump / Next */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goPrev}
            disabled={!canPrev && activePage <= 1}
            aria-label="Previous page"
            className="btn-transition inline-flex h-8 w-8 items-center justify-center rounded-lg border border-violet-300/20 bg-white/8 text-violet-100 hover:bg-white/14 disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <form onSubmit={handleJumpSubmit} className="flex items-center gap-1.5">
            <label htmlFor="jump-page-input" className="sr-only">
              Jump to page number
            </label>
            <input
              id="jump-page-input"
              type="number"
              min={1}
              max={Math.max(1, totalPages)}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              onBlur={handleJumpSubmit}
              className="h-8 w-14 rounded-lg border border-violet-300/25 bg-black/35 px-2 text-center font-mono text-base font-semibold tabular-nums text-white focus:border-violet-400 focus:outline-none sm:text-xs"
            />
            <span className="font-mono text-xs tabular-nums text-violet-200/70">
              / {totalPages || 0}
            </span>
          </form>

          <button
            type="button"
            onClick={goNext}
            disabled={!canNext && activePage >= totalPages}
            aria-label="Next page"
            className="btn-transition inline-flex h-8 w-8 items-center justify-center rounded-lg border border-violet-300/20 bg-white/8 text-violet-100 hover:bg-white/14 disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Rotate & Zoom */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onRotatePage(-90)}
            title="Rotate 90° counter-clockwise"
            aria-label="Rotate counter-clockwise"
            className="btn-transition inline-flex h-8 w-8 items-center justify-center rounded-lg border border-violet-300/20 bg-white/8 text-violet-100 hover:bg-white/14"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onRotatePage(90)}
            title="Rotate 90° clockwise"
            aria-label="Rotate clockwise"
            className="btn-transition inline-flex h-8 w-8 items-center justify-center rounded-lg border border-violet-300/20 bg-white/8 text-violet-100 hover:bg-white/14"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-4 w-px bg-violet-300/20" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              setFitWidthMode(false);
              setZoomScale((s) => Math.max(0.4, Number((s - 0.15).toFixed(2))));
            }}
            title="Zoom out"
            aria-label="Zoom out"
            className="btn-transition inline-flex h-8 w-8 items-center justify-center rounded-lg border border-violet-300/20 bg-white/8 text-violet-100 hover:bg-white/14"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-11 text-center font-mono text-[11px] font-medium tabular-nums text-violet-100">
            {Math.round(zoomScale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => {
              setFitWidthMode(false);
              setZoomScale((s) => Math.min(2.6, Number((s + 0.15).toFixed(2))));
            }}
            title="Zoom in"
            aria-label="Zoom in"
            className="btn-transition inline-flex h-8 w-8 items-center justify-center rounded-lg border border-violet-300/20 bg-white/8 text-violet-100 hover:bg-white/14"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyPreset('full')}
            title="Fit width"
            aria-label="Fit width"
            className={`btn-transition inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-xs font-medium ${
              fitWidthMode
                ? 'border-violet-400/50 bg-violet-500/30 text-white'
                : 'border-violet-300/20 bg-white/8 text-violet-100 hover:bg-white/14'
            }`}
          >
            <Maximize2 className="h-3 w-3" />
            Fit
          </button>
        </div>
      </div>

      {/* Quick Region Presets + Skip + Scan */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-300/15 bg-black/20 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[11px] font-medium text-violet-200/70">Focus:</span>
          {(
            [
              { id: 'full', label: 'Full Page' },
              { id: 'header', label: 'Name / Roll' },
              { id: 'marks', label: 'Marks Area' },
            ] as const
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`btn-transition whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-semibold ${
                regionPreset === preset.id
                  ? 'border-violet-400/50 bg-violet-500/30 text-white'
                  : 'border-violet-300/20 bg-white/6 text-violet-200/80 hover:bg-white/12 hover:text-white'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onScanCurrentPage}
            disabled={!hasPdfLoadedForPage || isScanningPage || batchScanState.active}
            className="btn-transition inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-violet-400/40 bg-violet-500/22 px-2.5 py-1 text-[11px] font-semibold text-violet-100 hover:bg-violet-500/35 disabled:opacity-40"
          >
            {isScanningPage ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <ScanText className="h-3 w-3" />
            )}
            Re-Scan Page
          </button>

          <button
            type="button"
            onClick={onToggleSkipPage}
            className={`btn-transition inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
              activeEntry.state === 'skipped'
                ? 'border-amber-400/50 bg-amber-500/28 text-amber-100'
                : 'border-violet-300/20 bg-white/6 text-violet-200 hover:border-amber-400/40 hover:bg-amber-500/18 hover:text-amber-100'
            }`}
          >
            <SkipForward className="h-3 w-3" />
            {activeEntry.state === 'skipped' ? 'Unskip Page' : 'Skip / Blank'}
          </button>
        </div>
      </div>

      {/* Main Scrollable Canvas Viewport */}
      <div
        ref={viewportRef}
        className="slim-scroll pdf-touch-viewport relative flex-1 overflow-auto bg-black/35 p-4 sm:p-5"
      >
        {!hasPdfLoadedForPage ? (
          <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-violet-300/25 bg-black/25 p-6 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-violet-300/25 bg-violet-500/15 text-violet-200">
              <FilePlus2 className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-white">
              {totalPages > 0 ? 'Original PDF File Not Attached' : 'No PDF Pages Loaded Yet'}
            </h3>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-violet-200/70">
              {totalPages > 0
                ? 'Your saved entries are safe. Re-attach the scanned PDF to view pages side-by-side.'
                : 'Attach a scanned PDF to inspect pages and verify extracted marks.'}
            </p>
            <button
              type="button"
              onClick={onAppendPdf}
              className="btn-transition mt-4 inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white hover:from-violet-500 hover:to-fuchsia-500"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Attach / Append PDF
            </button>
          </div>
        ) : (
          <div className="relative flex min-h-full items-start justify-center">
            <div className="relative rounded-md bg-white shadow-xl ring-1 ring-white/30">
              <canvas ref={canvasRef} className="block rounded-md" />
              {isRendering && (
                <div className="absolute inset-0 flex items-center justify-center rounded-md bg-white/65 backdrop-blur-[1px]">
                  <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-sm">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-700" />
                    Rendering page {activePage}…
                  </div>
                </div>
              )}
              {renderError && (
                <div className="absolute inset-0 flex items-center justify-center rounded-md bg-white/95 p-6 text-center">
                  <div>
                    <AlertCircle className="mx-auto mb-2 h-6 w-6 text-red-600" />
                    <p className="text-sm font-semibold text-slate-900">
                      Could not render page {activePage}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">{renderError}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Subtle footer metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-violet-300/15 bg-black/25 px-3.5 py-1.5 text-[11px] text-violet-200/70">
        <span className="truncate">
          {activeEntry.sourceFileName ? activeEntry.sourceFileName : 'Active Session'}
          {activeEntry.sourcePageNumber ? ` · PDF p.${activeEntry.sourcePageNumber}` : ''}
          {naturalSize ? ` · ${Math.round(naturalSize.w)}×${Math.round(naturalSize.h)} pt` : ''}
        </span>
        <span className="shrink-0 font-mono tabular-nums">
          Rotation {activeEntry.rotation}°
        </span>
      </div>
    </section>
  );
}
