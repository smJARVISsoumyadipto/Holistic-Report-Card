import React, { useEffect, useRef, useState } from 'react';
import {
  ScanLine,
  Table2,
  FolderArchive,
  FileDown,
  FileSpreadsheet,
  FileText,
  Printer,
  Upload,
  Download,
  RotateCcw,
  Inspect,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AppView } from '../types/ranker';
import { isIosSafari } from '../utils/storage';

interface FloatingDockProps {
  activeView: AppView;
  rankedCount: number;
  hasPdfLoaded: boolean;
  activeModel?: string;
  onGoScan: () => void;
  onGoTable: () => void;
  onGoInspect: () => void;
  onExportPdf: () => void;
  onExportXlsx: () => void;
  onExportCsv: () => void;
  onPrintA4: () => void;
  onDownloadBackup: () => void;
  onImportBackup: () => void;
  onRequestReset: () => void;
  onOpenApiKeySettings: () => void;
}

/**
 * Distinct navigation surfaces for Phone vs PC:
 * - Mobile (< 768px): Full-width fixed bottom navigation bar styled with
 *   env(safe-area-inset-bottom) + full-width bottom sheets for Exports & Settings.
 * - Desktop (>= 768px): Centered floating glass pill dock tailored for mouse/keyboard.
 */
export function FloatingDock({
  activeView,
  rankedCount,
  hasPdfLoaded,
  activeModel = 'gemini-helium',
  onGoScan,
  onGoTable,
  onGoInspect,
  onExportPdf,
  onExportXlsx,
  onExportCsv,
  onPrintA4,
  onDownloadBackup,
  onImportBackup,
  onRequestReset,
  onOpenApiKeySettings,
}: FloatingDockProps) {
  const [openMenu, setOpenMenu] = useState<'backups' | 'exports' | 'settings' | null>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const iosSafari = isIosSafari();

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openMenu]);

  const isScanActive = activeView === 'hero' || activeView === 'scanning';

  return (
    <div ref={dockRef} className="no-print">
      {/* ================================================================ */}
      {/* MOBILE (< 768px): Full-width Bottom Sheets for Exports & Settings */}
      {/* ================================================================ */}
      {openMenu === 'exports' && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/65 backdrop-blur-xs md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Export options"
          onClick={() => setOpenMenu(null)}
        >
          <div
            className="surface-card w-full rounded-t-[28px] px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-violet-200/30" />
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">Exports</h3>
                <p className="text-xs text-violet-200/70">Clean white-paper downloads</p>
              </div>
              <button
                type="button"
                onClick={() => setOpenMenu(null)}
                aria-label="Close exports menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-violet-200/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onExportPdf();
                }}
                className="btn-transition flex min-h-[48px] w-full items-center gap-3 rounded-xl bg-emerald-600 px-4 py-3 text-left text-sm font-semibold text-white hover:bg-emerald-500"
              >
                <FileDown className="h-5 w-5 shrink-0" />
                <span>Download Ranked PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onExportXlsx();
                }}
                className="btn-transition flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-violet-300/20 bg-white/6 px-4 py-3 text-left text-sm font-medium text-white hover:bg-white/12"
              >
                <FileSpreadsheet className="h-5 w-5 shrink-0 text-emerald-300" />
                <span>Excel Workbook (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onExportCsv();
                }}
                className="btn-transition flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-violet-300/20 bg-white/6 px-4 py-3 text-left text-sm font-medium text-white hover:bg-white/12"
              >
                <FileText className="h-5 w-5 shrink-0 text-violet-300" />
                <span>CSV (UTF-8 BOM)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onPrintA4();
                }}
                className="btn-transition flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-violet-300/20 bg-white/6 px-4 py-3 text-left text-sm font-medium text-white hover:bg-white/12"
              >
                <Printer className="h-5 w-5 shrink-0 text-violet-300" />
                <span>Print A4 Report</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {openMenu === 'settings' && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/65 backdrop-blur-xs md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Settings and backups"
          onClick={() => setOpenMenu(null)}
        >
          <div
            className="surface-card w-full rounded-t-[28px] px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-violet-200/30" />
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">Settings &amp; Backups</h3>
                <p className="text-xs text-violet-200/70">Model preference and local session data</p>
              </div>
              <button
                type="button"
                onClick={() => setOpenMenu(null)}
                aria-label="Close settings menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-violet-200/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {iosSafari && (
              <div className="mb-3 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3.5 py-2.5 text-xs leading-snug text-amber-100">
                iOS Safari may clear local data after inactivity — export a <span className="font-mono">.json</span> backup regularly.
              </div>
            )}

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenApiKeySettings();
                }}
                className="btn-transition flex min-h-[48px] w-full items-center justify-between rounded-xl border border-violet-300/25 bg-violet-500/18 px-4 py-3 text-left text-sm font-semibold text-white hover:bg-violet-500/28"
              >
                <span className="inline-flex items-center gap-3">
                  <SlidersHorizontal className="h-5 w-5 shrink-0 text-violet-300" />
                  <span>Scan Model</span>
                </span>
                <span className="font-mono text-xs font-medium text-violet-200">
                  {activeModel}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onDownloadBackup();
                }}
                className="btn-transition flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-violet-300/20 bg-white/6 px-4 py-3 text-left text-sm font-medium text-white hover:bg-white/12"
              >
                <Download className="h-5 w-5 shrink-0 text-violet-300" />
                <span>Save Session Backup (.json)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onImportBackup();
                }}
                className="btn-transition flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-violet-300/20 bg-white/6 px-4 py-3 text-left text-sm font-medium text-white hover:bg-white/12"
              >
                <Upload className="h-5 w-5 shrink-0 text-violet-300" />
                <span>Resume Backup (.json)</span>
              </button>

              <div className="my-1.5 h-px bg-violet-300/15" />

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onRequestReset();
                }}
                className="btn-transition flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-left text-sm font-semibold text-red-300 hover:bg-red-500/20"
              >
                <RotateCcw className="h-5 w-5 shrink-0" />
                <span>Reset Current Session</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MOBILE (< 768px): Fixed Full-Width Bottom Navigation Bar          */}
      {/* ================================================================ */}
      <nav
        aria-label="Mobile app navigation"
        className="surface-dock fixed inset-x-0 bottom-0 z-40 border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div
          className={`grid items-stretch ${
            hasPdfLoaded ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onGoScan();
            }}
            className={`btn-transition flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold ${
              isScanActive ? 'text-violet-200' : 'text-violet-200/65 hover:text-white'
            }`}
          >
            <span
              className={`inline-flex h-7 w-12 items-center justify-center rounded-full ${
                isScanActive
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_12px_rgba(168,85,247,0.45)]'
                  : ''
              }`}
            >
              <ScanLine className="h-4 w-4" />
            </span>
            <span>Scan</span>
          </button>

          {hasPdfLoaded && (
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onGoInspect();
              }}
              className={`btn-transition flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold ${
                activeView === 'workspace' ? 'text-violet-200' : 'text-violet-200/65 hover:text-white'
              }`}
            >
              <span
                className={`inline-flex h-7 w-12 items-center justify-center rounded-full ${
                  activeView === 'workspace'
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_12px_rgba(168,85,247,0.45)]'
                    : ''
                }`}
              >
                <Inspect className="h-4 w-4" />
              </span>
              <span>Entry</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onGoTable();
            }}
            className={`btn-transition flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold ${
              activeView === 'results' ? 'text-violet-200' : 'text-violet-200/65 hover:text-white'
            }`}
          >
            <span
              className={`relative inline-flex h-7 w-12 items-center justify-center rounded-full ${
                activeView === 'results'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_12px_rgba(168,85,247,0.45)]'
                  : ''
              }`}
            >
              <Table2 className="h-4 w-4" />
              {rankedCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 min-w-[16px] rounded-full bg-emerald-500 px-1 font-mono text-[9px] font-bold leading-[15px] tabular-nums text-white">
                  {rankedCount > 99 ? '99+' : rankedCount}
                </span>
              )}
            </span>
            <span>Ranked</span>
          </button>

          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'exports' ? null : 'exports'))}
            aria-expanded={openMenu === 'exports'}
            className={`btn-transition flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold ${
              openMenu === 'exports' ? 'text-emerald-200' : 'text-emerald-300/85 hover:text-emerald-200'
            }`}
          >
            <span
              className={`inline-flex h-7 w-12 items-center justify-center rounded-full ${
                openMenu === 'exports' ? 'bg-emerald-500/25' : 'bg-emerald-500/12'
              }`}
            >
              <FileDown className="h-4 w-4" />
            </span>
            <span>Exports</span>
          </button>

          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'settings' ? null : 'settings'))}
            aria-expanded={openMenu === 'settings'}
            className={`btn-transition flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold ${
              openMenu === 'settings' ? 'text-white' : 'text-violet-200/70 hover:text-white'
            }`}
          >
            <span
              className={`inline-flex h-7 w-12 items-center justify-center rounded-full ${
                openMenu === 'settings' ? 'bg-white/15' : ''
              }`}
            >
              <Settings className="h-4 w-4" />
            </span>
            <span>Settings</span>
          </button>
        </div>
      </nav>

      {/* ================================================================ */}
      {/* DESKTOP (>= 768px): Centered Floating Glass Pill Dock             */}
      {/* ================================================================ */}
      <div className="safe-bottom-dock fixed left-1/2 z-40 hidden w-fit max-w-[calc(100vw-2rem)] -translate-x-1/2 md:block">
        {/* Backups popover */}
        {openMenu === 'backups' && (
          <div className="surface-dock absolute bottom-[calc(100%+10px)] right-16 w-60 rounded-2xl p-2 text-xs text-slate-100">
            <div className="px-2.5 py-1.5 text-[11px] font-semibold text-violet-200/75">
              Session Backups (.json)
            </div>
            {iosSafari && (
              <div className="mx-1 mb-1.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-2.5 py-2 text-[11px] leading-snug text-amber-100">
                iOS Safari may clear local data after inactivity — export a .json backup.
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onDownloadBackup();
              }}
              className="btn-transition flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium text-slate-100 hover:bg-violet-500/20"
            >
              <Download className="h-4 w-4 text-violet-300" />
              Save Session Backup
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onImportBackup();
              }}
              className="btn-transition flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium text-slate-100 hover:bg-violet-500/20"
            >
              <Upload className="h-4 w-4 text-violet-300" />
              Resume Backup (.json)
            </button>
            <div className="my-1.5 h-px bg-violet-300/15" />
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onRequestReset();
              }}
              className="btn-transition flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium text-red-300 hover:bg-red-500/20"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Session
            </button>
          </div>
        )}

        {/* Exports popover */}
        {openMenu === 'exports' && (
          <div className="surface-dock absolute bottom-[calc(100%+10px)] right-0 w-60 rounded-2xl p-2 text-xs text-slate-100">
            <div className="px-2.5 py-1.5 text-[11px] font-semibold text-violet-200/75">
              Clean White-Paper Exports
            </div>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onExportPdf();
              }}
              className="btn-transition flex w-full items-center gap-2.5 rounded-xl bg-emerald-500/18 px-2.5 py-2 text-left font-semibold text-emerald-200 hover:bg-emerald-500/30"
            >
              <FileDown className="h-4 w-4 text-emerald-300" />
              Download Ranked PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onExportXlsx();
              }}
              className="btn-transition mt-1 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium text-slate-100 hover:bg-violet-500/20"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
              Excel Workbook (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onExportCsv();
              }}
              className="btn-transition flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium text-slate-100 hover:bg-violet-500/20"
            >
              <FileText className="h-4 w-4 text-violet-300" />
              CSV (UTF-8 BOM)
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onPrintA4();
              }}
              className="btn-transition flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium text-slate-100 hover:bg-violet-500/20"
            >
              <Printer className="h-4 w-4 text-violet-300" />
              Print A4 Report
            </button>
          </div>
        )}

        <nav
          aria-label="Desktop app navigation"
          className="surface-dock flex items-center gap-1 rounded-full p-1.5"
        >
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onGoScan();
            }}
            className={`btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold ${
              isScanActive
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_16px_rgba(168,85,247,0.45)]'
                : 'text-violet-100/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ScanLine className="h-4 w-4" />
            <span>Scan</span>
          </button>

          {hasPdfLoaded && (
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onGoInspect();
              }}
              className={`btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold ${
                activeView === 'workspace'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_16px_rgba(168,85,247,0.45)]'
                  : 'text-violet-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Inspect className="h-4 w-4" />
              <span>Entry</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onGoTable();
            }}
            className={`btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold ${
              activeView === 'results'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_16px_rgba(168,85,247,0.45)]'
                : 'text-violet-100/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Table2 className="h-4 w-4" />
            <span>Ranked</span>
            <span className="font-mono text-[11px] tabular-nums opacity-85">
              ({rankedCount})
            </span>
          </button>

          <span className="mx-0.5 h-5 w-px bg-violet-300/20" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'backups' ? null : 'backups'))}
            aria-expanded={openMenu === 'backups'}
            className={`btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold ${
              openMenu === 'backups'
                ? 'bg-white/15 text-white'
                : 'text-violet-100/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            <FolderArchive className="h-4 w-4" />
            <span>Backups</span>
          </button>

          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'exports' ? null : 'exports'))}
            aria-expanded={openMenu === 'exports'}
            className={`btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold ${
              openMenu === 'exports'
                ? 'bg-emerald-500/30 text-emerald-100'
                : 'bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/28'
            }`}
          >
            <FileDown className="h-4 w-4" />
            <span>Exports</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
