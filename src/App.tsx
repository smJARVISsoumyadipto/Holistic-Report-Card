/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Settings,
  TableProperties,
  BookOpenText,
} from 'lucide-react';
import {
  AppView,
  DocumentLayoutMode,
  PageFilter,
  PdfSourceMeta,
  PersistedSession,
  RankingMode,
  ScanProgressState,
  SchoolHeaderConfig,
  StudentEntry,
  UndoSnapshot,
} from './types/ranker';
import {
  clearSessionStorage,
  createEmptySession,
  downloadSessionJson,
  loadSessionFromStorage,
  parseSessionJsonFile,
  saveSessionToStorage,
} from './utils/storage';
import { computeRankedRows, createEmptyEntry } from './utils/ranking';
import { pdfEngine } from './utils/pdfEngine';
import {
  extractStudentsFromPageWithGemini,
  GeminiSettings,
  loadGeminiSettings,
  saveGeminiSettings,
} from './utils/geminiVision';
import { exportCleanRankedPdf, exportRankedCsv, exportRankedXlsx } from './utils/exports';
import { LiveDateClock } from './components/LiveDateClock';
import { CreditBubbleEasterEgg } from './components/CreditBubbleEasterEgg';
import { FloatingDock } from './components/FloatingDock';
import { HeroView } from './components/HeroView';
import { PermissionModal } from './components/PermissionModal';
import { ApiKeyModal } from './components/ApiKeyModal';
import { ScanningOverlayView } from './components/ScanningOverlayView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { PdfViewerPanel } from './components/PdfViewerPanel';
import { EntryFormPanel } from './components/EntryFormPanel';
import { RankedTableView } from './components/RankedTableView';
import { PrintReportSheet } from './components/PrintReportSheet';

const INITIAL_SCAN_PROGRESS: ScanProgressState = {
  active: false,
  currentPage: 0,
  totalPages: 0,
  extractedCount: 0,
  statusMessage: '',
  warnings: [],
};

export default function App() {
  const [session, setSession] = useState<PersistedSession>(() => {
    const loaded = loadSessionFromStorage();
    return loaded ?? createEmptySession();
  });

  const [geminiSettings, setGeminiSettings] = useState<GeminiSettings>(() =>
    loadGeminiSettings(),
  );

  const [view, setView] = useState<AppView>('hero');
  const [pageFilter, setPageFilter] = useState<PageFilter>('all');
  const [loadedSourceVersion, setLoadedSourceVersion] = useState(0);
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);

  // Modals
  const [apiKeyModal, setApiKeyModal] = useState<{ open: boolean; notice: string | null }>({
    open: false,
    notice: null,
  });
  const [permissionModal, setPermissionModal] = useState<{
    open: boolean;
    pendingFiles: File[] | null;
    isAppend: boolean;
  }>({ open: false, pendingFiles: null, isAppend: false });
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Full-Auto Gemini scanning state
  const [scanProgress, setScanProgress] = useState<ScanProgressState>(INITIAL_SCAN_PROGRESS);
  const [isScanningSinglePage, setIsScanningSinglePage] = useState(false);
  const scanAbortRef = useRef<AbortController | null>(null);
  const scanCancelRequestedRef = useRef(false);

  const deferredScanFilesRef = useRef<{ files: File[]; isAppend: boolean } | null>(null);

  // Hidden file inputs
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const nextPickIsAppendRef = useRef(false);

  const notify = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3800);
  }, []);

  useEffect(() => {
    const res = saveSessionToStorage(session);
    if (!res.ok && res.error) {
      setStorageError(res.error);
    } else if (storageError) {
      setStorageError(null);
    }
  }, [session, storageError]);

  useEffect(() => {
    return () => {
      pdfEngine.cancelActiveRender();
      scanAbortRef.current?.abort();
    };
  }, []);

  const totalPages = session.totalPages;
  const activePage = Math.min(Math.max(1, session.activePage), Math.max(1, totalPages || 1));

  const counts = useMemo(() => {
    let pending = 0;
    let completed = 0;
    let skipped = 0;
    const allEntries = Object.values(session.entries);
    for (let p = 1; p <= totalPages; p += 1) {
      const pageEntries = allEntries.filter((e) => e.pageNumber === p);
      if (pageEntries.length === 0 || pageEntries.every((e) => e.state === 'pending')) {
        pending += 1;
      } else if (pageEntries.some((e) => e.state === 'saved')) {
        completed += 1;
      } else if (pageEntries.every((e) => e.state === 'skipped')) {
        skipped += 1;
      }
    }
    return { all: totalPages, pending, completed, skipped };
  }, [session.entries, totalPages]);

  const filteredPages = useMemo(() => {
    const allEntries = Object.values(session.entries);
    const list: number[] = [];
    for (let p = 1; p <= totalPages; p += 1) {
      const pageEntries = allEntries.filter((e) => e.pageNumber === p);
      const st =
        pageEntries.length === 0
          ? 'pending'
          : pageEntries.some((e) => e.state === 'saved')
            ? 'saved'
            : pageEntries.every((e) => e.state === 'skipped')
              ? 'skipped'
              : 'pending';
      if (pageFilter === 'all') list.push(p);
      else if (pageFilter === 'pending' && st === 'pending') list.push(p);
      else if (pageFilter === 'completed' && st === 'saved') list.push(p);
      else if (pageFilter === 'skipped' && st === 'skipped') list.push(p);
    }
    return list;
  }, [session.entries, totalPages, pageFilter]);

  const activeEntry: StudentEntry = useMemo(() => {
    const matching = Object.values(session.entries)
      .filter((e) => e.pageNumber === activePage)
      .sort((a, b) => (a.rowOnPage ?? 0) - (b.rowOnPage ?? 0));
    if (matching.length > 0) return matching[0];
    const base = createEmptyEntry(activePage, {
      className: session.defaults.className,
      section: session.defaults.section,
    });
    return {
      ...base,
      rotation: session.pageRotations[activePage] ?? 0,
    };
  }, [
    session.entries,
    session.pageRotations,
    activePage,
    session.defaults.className,
    session.defaults.section,
  ]);

  const rankedRows = useMemo(() => {
    const savedOrFilled = Object.values(session.entries).filter(
      (e) =>
        e.state === 'saved' ||
        (e.state !== 'skipped' && (e.name.trim().length > 0 || e.marksObtained !== null)),
    );
    return computeRankedRows(
      savedOrFilled,
      session.defaults.rankingMode,
      session.defaults.useTieBreaker,
    );
  }, [session.entries, session.defaults.rankingMode, session.defaults.useTieBreaker]);

  const flaggedCount = useMemo(
    () => rankedRows.filter((r) => r.hasUncertainName).length,
    [rankedRows],
  );

  const topScore = useMemo(() => {
    const scored = rankedRows.filter(
      (r) => r.marksObtained !== null && Number.isFinite(r.marksObtained),
    );
    if (scored.length === 0) return null;
    return Math.max(...scored.map((r) => r.marksObtained ?? -Infinity));
  }, [rankedRows]);

  const hasPdfLoadedForActivePage = useMemo(() => {
    void loadedSourceVersion;
    return pdfEngine.hasLoadedPage(activePage);
  }, [activePage, loadedSourceVersion]);

  const hasAnyPdfLoaded = useMemo(() => {
    void loadedSourceVersion;
    return pdfEngine.hasAnySource();
  }, [loadedSourceVersion]);

  const hasExistingSession = totalPages > 0 || Object.keys(session.entries).length > 0;

  const runFullAutoExtraction = useCallback(
    async (
      files: File[],
      isAppend: boolean,
      overrideSettings?: GeminiSettings,
    ) => {
      const settings = overrideSettings ?? geminiSettings;

      if (files.length === 0) return;
      setIsLoadingPdf(true);

      const newSources: PdfSourceMeta[] = [];
      let totalPagesAfter = 0;
      let startPageForScan = 1;
      let endPageForScan = 0;

      try {
        if (!isAppend) {
          await pdfEngine.resetAll();
        }

        let cursorStart = isAppend ? session.totalPages + 1 : 1;
        startPageForScan = cursorStart;

        for (const file of files) {
          const meta = await pdfEngine.addPdfFile(file, cursorStart);
          newSources.push(meta);
          cursorStart += meta.pageCount;
        }

        endPageForScan = cursorStart - 1;
        totalPagesAfter = isAppend ? Math.max(session.totalPages, endPageForScan) : endPageForScan;
        setLoadedSourceVersion((v) => v + 1);

        setSession((prev) => ({
          ...prev,
          totalPages: totalPagesAfter,
          sources: isAppend ? [...prev.sources, ...newSources] : newSources,
          entries: isAppend ? { ...prev.entries } : {},
          pageRotations: isAppend ? { ...prev.pageRotations } : {},
          activePage: startPageForScan,
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to read the selected PDF file.';
        notify(`PDF load error: ${msg}`, 'error');
        setIsLoadingPdf(false);
        return;
      }

      setIsLoadingPdf(false);
      setView('scanning');
      scanCancelRequestedRef.current = false;

      const pagesToScan: number[] = [];
      for (let p = startPageForScan; p <= endPageForScan; p += 1) {
        pagesToScan.push(p);
      }

      setScanProgress({
        active: true,
        currentPage: 1,
        totalPages: pagesToScan.length,
        extractedCount: 0,
        statusMessage: 'Preparing pages for Gemini Vision handwriting recognition…',
        warnings: [],
      });

      const docMode = session.defaults.documentMode;
      const autoUppercase = session.defaults.autoUppercase;
      const defaultCls = session.defaults.className;
      const defaultSec = session.defaults.section;

      let totalExtracted = 0;
      const warnings: string[] = [];
      let fatalError: string | null = null;

      for (let idx = 0; idx < pagesToScan.length; idx += 1) {
        if (scanCancelRequestedRef.current) break;

        const pageNum = pagesToScan[idx];
        const sourceMeta = newSources.find(
          (s) => pageNum >= s.startPage && pageNum <= s.startPage + s.pageCount - 1,
        );
        const rotation = session.pageRotations[pageNum] ?? 0;

        setScanProgress({
          active: true,
          currentPage: idx + 1,
          totalPages: pagesToScan.length,
          extractedCount: totalExtracted,
          statusMessage:
            docMode === 'tabulation'
              ? `Reading tabulation sheet rows on page ${pageNum}…`
              : `Reading student card on page ${pageNum}…`,
          warnings: [...warnings],
        });

        const controller = new AbortController();
        scanAbortRef.current = controller;

        try {
          const rows = await extractStudentsFromPageWithGemini({
            pageNumber: pageNum,
            rotation,
            mode: docMode,
            model: settings.model,
            signal: controller.signal,
          });

          if (scanCancelRequestedRef.current) break;

          if (rows.length === 0) {
            warnings.push(`Page ${pageNum}: no student rows detected (blank or cover sheet).`);
          } else {
            totalExtracted += rows.length;
            setSession((prev) => {
              const nextEntries = { ...prev.entries };
              rows.forEach((student, rIdx) => {
                const rowOnPage = docMode === 'tabulation' ? rIdx + 1 : undefined;
                const id = docMode === 'tabulation' ? `p${pageNum}_r${rIdx + 1}` : `p${pageNum}`;
                const cleanName = autoUppercase
                  ? student.name.trim().toUpperCase()
                  : student.name.trim();
                const isBlankOrUncertain =
                  student.nameUncertain || !cleanName || cleanName.length < 2;

                nextEntries[id] = {
                  id,
                  pageNumber: pageNum,
                  rowOnPage,
                  sourceId: sourceMeta?.id,
                  sourcePageNumber: sourceMeta ? pageNum - sourceMeta.startPage + 1 : pageNum,
                  sourceFileName: sourceMeta?.fileName,
                  name: cleanName,
                  className: defaultCls,
                  section: defaultSec,
                  oldRoll: student.oldRoll,
                  marksObtained: student.marks,
                  tieBreakerScore: null,
                  statusNote:
                    student.marks === null
                      ? 'Verify marks'
                      : isBlankOrUncertain
                        ? 'Verify name'
                        : '',
                  state: 'saved',
                  needsNameReview: isBlankOrUncertain,
                  ocrSuggested: true,
                  ocrConfidence: null,
                  rotation,
                  manualRankOverride: null,
                  manualRankLocked: false,
                  updatedAt: new Date().toISOString(),
                };
              });
              return { ...prev, entries: nextEntries };
            });
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') break;
          const msg = err instanceof Error ? err.message : `Failed to scan page ${pageNum}.`;
          if (/key rejected|not found/i.test(msg)) {
            fatalError = msg;
            break;
          }
          warnings.push(`Page ${pageNum}: ${msg}`);
        } finally {
          if (scanAbortRef.current === controller) scanAbortRef.current = null;
        }
      }

      setScanProgress(INITIAL_SCAN_PROGRESS);

      if (fatalError) {
        notify(fatalError, 'error');
        setView(totalExtracted > 0 ? 'results' : 'hero');
        return;
      }

      setView('results');
      if (scanCancelRequestedRef.current) {
        notify(`Scan stopped. Ranked ${totalExtracted} extracted student${totalExtracted === 1 ? '' : 's'}.`);
      } else if (totalExtracted === 0) {
        notify('No student rows could be extracted. Check your PDF layout mode or scan quality.', 'error');
      } else {
        notify(
          `Extracted and ranked ${totalExtracted} student${totalExtracted === 1 ? '' : 's'} strictly by Marks Obtained descending.`,
        );
      }
    },
    [geminiSettings, notify, session.defaults, session.pageRotations, session.totalPages],
  );

  const handleCancelScan = useCallback(() => {
    scanCancelRequestedRef.current = true;
    scanAbortRef.current?.abort();
  }, []);

  const openAttachPdfPermission = (isAppend = false) => {
    setPermissionModal({ open: true, pendingFiles: null, isAppend });
  };

  const handleDropPdf = (files: File[]) => {
    if (files.length === 0) return;
    setPermissionModal({ open: true, pendingFiles: files, isAppend: false });
  };

  const handleConfirmPermission = () => {
    const { pendingFiles, isAppend } = permissionModal;
    setPermissionModal({ open: false, pendingFiles: null, isAppend: false });
    if (pendingFiles && pendingFiles.length > 0) {
      void runFullAutoExtraction(pendingFiles, isAppend);
      return;
    }
    nextPickIsAppendRef.current = isAppend;
    pdfInputRef.current?.click();
  };

  const handlePdfInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    e.target.value = '';
    if (files.length === 0) return;
    void runFullAutoExtraction(files, nextPickIsAppendRef.current);
  };

  const handleSaveApiKey = (next: GeminiSettings) => {
    saveGeminiSettings(next);
    setGeminiSettings(next);
    notify(`Scan model updated to ${next.model}.`);
    const deferred = deferredScanFilesRef.current;
    deferredScanFilesRef.current = null;
    if (deferred) {
      void runFullAutoExtraction(deferred.files, deferred.isAppend, next);
    }
  };

  const handleJsonInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const restored = await parseSessionJsonFile(file);
      await pdfEngine.resetAll();
      setLoadedSourceVersion((v) => v + 1);
      setUndoStack([]);
      setSession(restored);
      setView('results');
      notify(`Session restored (${Object.keys(restored.entries).length} saved rows).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON backup file.';
      notify(msg, 'error');
    }
  };

  const handleNavigatePage = useCallback((pageNum: number) => {
    setSession((prev) => ({
      ...prev,
      activePage: Math.min(Math.max(1, pageNum), Math.max(1, prev.totalPages)),
    }));
  }, []);

  const handleRotatePage = useCallback(
    (delta: number) => {
      setSession((prev) => {
        const currentRot = prev.pageRotations[activePage] ?? activeEntry.rotation ?? 0;
        const nextRot = ((currentRot + delta) % 360 + 360) % 360;
        const nextEntries = { ...prev.entries };
        for (const [k, v] of Object.entries(nextEntries)) {
          if (v.pageNumber === activePage) {
            nextEntries[k] = { ...v, rotation: nextRot };
          }
        }
        return {
          ...prev,
          pageRotations: { ...prev.pageRotations, [activePage]: nextRot },
          entries: nextEntries,
        };
      });
    },
    [activePage, activeEntry.rotation],
  );

  const handleToggleSkipPage = useCallback(() => {
    setSession((prev) => {
      const id = activeEntry.id;
      const existing = prev.entries[id] ?? activeEntry;
      setUndoStack((stack) => [
        ...stack.slice(-24),
        {
          entryId: id,
          pageNumber: activePage,
          previousEntry: { ...existing },
          timestamp: Date.now(),
        },
      ]);
      const nextState = existing.state === 'skipped' ? 'pending' : 'skipped';
      return {
        ...prev,
        entries: {
          ...prev.entries,
          [id]: { ...existing, state: nextState, updatedAt: new Date().toISOString() },
        },
      };
    });
  }, [activeEntry, activePage]);

  const handleSaveEntry = useCallback(
    (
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
    ) => {
      setSession((prev) => {
        const id = activeEntry.id;
        const existing = prev.entries[id] ?? activeEntry;
        setUndoStack((stack) => [
          ...stack.slice(-24),
          {
            entryId: id,
            pageNumber: activePage,
            previousEntry: { ...existing },
            timestamp: Date.now(),
          },
        ]);

        const updatedEntry: StudentEntry = {
          ...existing,
          ...patch,
          state: 'saved',
          ocrSuggested: false,
          updatedAt: new Date().toISOString(),
        };

        let nextPage = activePage;
        if (advanceAfterSave && prev.totalPages > 0 && activePage < prev.totalPages) {
          nextPage = activePage + 1;
        }

        return {
          ...prev,
          activePage: nextPage,
          defaults: {
            ...prev.defaults,
            className: patch.className || prev.defaults.className,
            section: patch.section || prev.defaults.section,
          },
          entries: {
            ...prev.entries,
            [id]: updatedEntry,
          },
        };
      });

      notify(`Saved page ${activePage}.`);
    },
    [activeEntry, activePage, notify],
  );

  const handleClearPage = useCallback(() => {
    setSession((prev) => {
      const id = activeEntry.id;
      const existing = prev.entries[id];
      if (!existing) return prev;
      setUndoStack((stack) => [
        ...stack.slice(-24),
        {
          entryId: id,
          pageNumber: activePage,
          previousEntry: { ...existing },
          timestamp: Date.now(),
        },
      ]);
      return {
        ...prev,
        entries: {
          ...prev.entries,
          [id]: {
            ...createEmptyEntry(activePage, {
              className: prev.defaults.className,
              section: prev.defaults.section,
            }),
            id,
            rotation: prev.pageRotations[activePage] ?? 0,
          },
        },
      };
    });
    notify(`Cleared entry on page ${activePage}.`);
  }, [activeEntry.id, activePage, notify]);

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const last = stack[stack.length - 1];
      setSession((prev) => {
        const nextEntries = { ...prev.entries };
        if (last.previousEntry) {
          nextEntries[last.entryId] = last.previousEntry;
        } else {
          delete nextEntries[last.entryId];
        }
        return {
          ...prev,
          activePage: last.pageNumber,
          entries: nextEntries,
        };
      });
      notify(`Reverted last change on page ${last.pageNumber}.`);
      return stack.slice(0, -1);
    });
  }, [notify]);

  const handleInlineUpdate = useCallback((entryId: string, patch: Partial<StudentEntry>) => {
    setSession((prev) => {
      const existing = prev.entries[entryId];
      if (!existing) return prev;
      return {
        ...prev,
        entries: {
          ...prev.entries,
          [entryId]: {
            ...existing,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const handleAddManualRow = useCallback(() => {
    setSession((prev) => {
      const id = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const pageRef = Math.max(1, prev.totalPages || 1);
      const newEntry: StudentEntry = {
        ...createEmptyEntry(
          pageRef,
          { className: prev.defaults.className, section: prev.defaults.section },
          { id },
        ),
        state: 'saved',
        needsNameReview: true,
      };
      return {
        ...prev,
        entries: {
          ...prev.entries,
          [id]: newEntry,
        },
      };
    });
    notify('Added blank row to the ranked table.');
  }, [notify]);

  const handleRescanCurrentPage = useCallback(async () => {
    if (!pdfEngine.hasLoadedPage(activePage)) {
      notify('Attach the PDF file first to scan this page.', 'error');
      return;
    }

    setIsScanningSinglePage(true);
    try {
      const rotation = session.pageRotations[activePage] ?? activeEntry.rotation ?? 0;
      const rows = await extractStudentsFromPageWithGemini({
        pageNumber: activePage,
        rotation,
        mode: session.defaults.documentMode,
        model: geminiSettings.model,
      });

      setSession((prev) => {
        const nextEntries = { ...prev.entries };
        for (const [k, v] of Object.entries(nextEntries)) {
          if (v.pageNumber === activePage && !k.startsWith('manual_')) {
            delete nextEntries[k];
          }
        }
        rows.forEach((student, rIdx) => {
          const isTab = prev.defaults.documentMode === 'tabulation';
          const id = isTab ? `p${activePage}_r${rIdx + 1}` : `p${activePage}`;
          const cleanName = prev.defaults.autoUppercase
            ? student.name.trim().toUpperCase()
            : student.name.trim();
          const flagged = student.nameUncertain || !cleanName || cleanName.length < 2;
          nextEntries[id] = {
            id,
            pageNumber: activePage,
            rowOnPage: isTab ? rIdx + 1 : undefined,
            name: cleanName,
            className: prev.defaults.className,
            section: prev.defaults.section,
            oldRoll: student.oldRoll,
            marksObtained: student.marks,
            tieBreakerScore: null,
            statusNote: student.marks === null ? 'Verify marks' : flagged ? 'Verify name' : '',
            state: 'saved',
            needsNameReview: flagged,
            ocrSuggested: true,
            ocrConfidence: null,
            rotation,
            manualRankOverride: null,
            manualRankLocked: false,
            updatedAt: new Date().toISOString(),
          };
        });
        return { ...prev, entries: nextEntries };
      });

      notify(`Re-scanned page ${activePage} (${rows.length} student row${rows.length === 1 ? '' : 's'}).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Scan failed.';
      notify(msg, 'error');
    } finally {
      setIsScanningSinglePage(false);
    }
  }, [activeEntry.rotation, activePage, geminiSettings, notify, session.defaults, session.pageRotations]);

  const handleConfirmReset = async () => {
    scanCancelRequestedRef.current = true;
    scanAbortRef.current?.abort();
    await pdfEngine.resetAll();
    clearSessionStorage();
    setLoadedSourceVersion((v) => v + 1);
    setUndoStack([]);
    setSession(createEmptySession());
    setShowResetConfirm(false);
    setView('hero');
    notify('Session reset cleanly.');
  };

  const updateDefaults = (patch: Partial<PersistedSession['defaults']>) => {
    setSession((prev) => ({
      ...prev,
      defaults: { ...prev.defaults, ...patch },
    }));
  };

  const updateHeaderConfig = (patch: Partial<SchoolHeaderConfig>) => {
    setSession((prev) => ({
      ...prev,
      headerConfig: { ...prev.headerConfig, ...patch },
    }));
  };

  // Dock export triggers
  const triggerExportPdf = () => {
    if (rankedRows.length === 0) {
      notify('Scan or add at least one student before exporting.', 'error');
      return;
    }
    exportCleanRankedPdf(rankedRows, session.headerConfig, session.defaults.rankingMode);
    notify('Clean Ranked PDF (white paper, bold-red flags) downloaded.');
  };

  const triggerExportXlsx = () => {
    if (rankedRows.length === 0) {
      notify('Scan or add at least one student before exporting.', 'error');
      return;
    }
    exportRankedXlsx(rankedRows, session.headerConfig, session.defaults.rankingMode);
    notify('Excel (.xlsx) workbook downloaded.');
  };

  const triggerExportCsv = () => {
    if (rankedRows.length === 0) {
      notify('Scan or add at least one student before exporting.', 'error');
      return;
    }
    exportRankedCsv(rankedRows, session.headerConfig);
    notify('CSV (UTF-8 BOM) downloaded.');
  };

  const triggerPrintA4 = () => {
    if (rankedRows.length === 0) {
      notify('Scan or add at least one student before printing.', 'error');
      return;
    }
    window.print();
  };

  const permissionFileSummary = permissionModal.pendingFiles
    ? permissionModal.pendingFiles.length === 1
      ? permissionModal.pendingFiles[0].name
      : `${permissionModal.pendingFiles.length} PDF files`
    : null;

  return (
    <div className="flex min-h-[100dvh] flex-col text-slate-100">
      {/* Hidden native inputs */}
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={handlePdfInputChange}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleJsonInputChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Persistent distinct Phone vs Desktop top header */}
      <header className="no-print safe-top-bar sticky top-0 z-30 w-full pb-2">
        {/* Mobile & Tablet (< 1024px): clean non-overlapping 2-row compact bar */}
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-2 lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <LiveDateClock />
            <button
              type="button"
              onClick={() => setApiKeyModal({ open: true, notice: null })}
              aria-label="Scan Model Settings"
              className="btn-transition obsidian-pill inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-violet-100 hover:border-violet-300/45 hover:text-white sm:px-3.5 sm:py-2"
            >
              <Settings className="h-4 w-4 text-violet-300" />
              <span className="hidden sm:inline">Model</span>
            </button>
          </div>
          <div className="flex items-center justify-end">
            <CreditBubbleEasterEgg />
          </div>
        </div>

        {/* Desktop / PC (>= 1024px): clean single-row 3-zone header */}
        <div className="mx-auto hidden w-full max-w-[1400px] grid-cols-[1fr_auto_1fr] items-center gap-4 lg:grid">
          {/* Left: Live Date & Clock */}
          <div className="flex items-center justify-start">
            <LiveDateClock />
          </div>

          {/* Center: Mode Switcher on Hero, clickable Brand Title on Results / Workspace */}
          <div className="flex items-center justify-center">
            {view === 'hero' ? (
              <div
                className="obsidian-pill inline-flex items-center gap-1 rounded-full p-1"
                role="group"
                aria-label="Choose PDF layout type"
              >
                <button
                  type="button"
                  onClick={() => updateDefaults({ documentMode: 'tabulation' })}
                  className={`btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    session.defaults.documentMode === 'tabulation'
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_14px_rgba(168,85,247,0.45)]'
                      : 'text-violet-100/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <TableProperties className="h-3.5 w-3.5" />
                  Tabulation Sheet
                </button>
                <button
                  type="button"
                  onClick={() => updateDefaults({ documentMode: 'booklet' })}
                  className={`btn-transition inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    session.defaults.documentMode === 'booklet'
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_14px_rgba(168,85,247,0.45)]'
                      : 'text-violet-100/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <BookOpenText className="h-3.5 w-3.5" />
                  Report Card Booklet
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setView('hero')}
                className="btn-transition obsidian-pill inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 font-display text-sm font-semibold tracking-tight text-white hover:border-violet-300/45"
              >
                Holistic Report Card Ranker
              </button>
            )}
          </div>

          {/* Right: Credit Bubble Easter Egg + Model Settings */}
          <div className="flex items-center justify-end gap-2">
            <CreditBubbleEasterEgg />
            <button
              type="button"
              onClick={() => setApiKeyModal({ open: true, notice: null })}
              aria-label="Scan Model Settings"
              className="btn-transition obsidian-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold text-violet-100 hover:border-violet-300/45 hover:text-white"
            >
              <Settings className="h-3.5 w-3.5 text-violet-300" />
              <span>Model</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Views */}
      {view === 'hero' && (
        <HeroView
          documentMode={session.defaults.documentMode}
          onChangeDocumentMode={(mode: DocumentLayoutMode) =>
            updateDefaults({ documentMode: mode })
          }
          onRequestAttachPdf={() => openAttachPdfPermission(false)}
          onDropPdf={handleDropPdf}
          onRequestResumeJson={() => jsonInputRef.current?.click()}
          isLoadingPdf={isLoadingPdf}
          totalPages={totalPages}
          rankedCount={rankedRows.length}
          flaggedCount={flaggedCount}
          topScore={topScore}
        />
      )}

      {view === 'scanning' && (
        <ScanningOverlayView
          progress={scanProgress}
          documentMode={session.defaults.documentMode}
          modelName={geminiSettings.model}
          onCancel={handleCancelScan}
        />
      )}

      {view === 'results' && (
        <main className="no-print flex-1">
          <RankedTableView
            rows={rankedRows}
            totalPages={totalPages}
            rankingMode={session.defaults.rankingMode}
            onChangeRankingMode={(mode: RankingMode) => updateDefaults({ rankingMode: mode })}
            useTieBreaker={session.defaults.useTieBreaker}
            onChangeUseTieBreaker={(use) => updateDefaults({ useTieBreaker: use })}
            headerConfig={session.headerConfig}
            onUpdateHeaderConfig={updateHeaderConfig}
            onInlineUpdate={handleInlineUpdate}
            onJumpToPage={(pageNum) => {
              handleNavigatePage(pageNum);
              setView('workspace');
            }}
            onAddManualRow={handleAddManualRow}
            onNotify={(msg) => notify(msg)}
          />
        </main>
      )}

      {view === 'workspace' && (
        <main className="no-print safe-pb-dock mx-auto grid w-full max-w-[1400px] flex-1 grid-cols-1 gap-5 px-4 pt-4 sm:px-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(380px,0.75fr)] lg:items-start">
          <PdfViewerPanel
            totalPages={totalPages}
            activePage={activePage}
            activeEntry={activeEntry}
            pageFilter={pageFilter}
            onChangeFilter={setPageFilter}
            filteredPages={filteredPages}
            onNavigatePage={handleNavigatePage}
            onRotatePage={handleRotatePage}
            onToggleSkipPage={handleToggleSkipPage}
            onAppendPdf={() => openAttachPdfPermission(hasExistingSession && hasAnyPdfLoaded)}
            hasPdfLoadedForPage={hasPdfLoadedForActivePage}
            onScanCurrentPage={() => void handleRescanCurrentPage()}
            onStartBatchScan={() => {
              notify('Switch to Scan in the bottom dock to run a full PDF auto-scan.');
            }}
            onStopBatchScan={() => undefined}
            isScanningPage={isScanningSinglePage}
            batchScanState={{ active: false, current: 0, total: 0, message: '' }}
            counts={counts}
          />

          <EntryFormPanel
            activePage={activePage}
            totalPages={totalPages}
            entry={activeEntry}
            autoUppercase={session.defaults.autoUppercase}
            onToggleAutoUppercase={(next) => updateDefaults({ autoUppercase: next })}
            useTieBreaker={session.defaults.useTieBreaker}
            onToggleUseTieBreaker={(next) => updateDefaults({ useTieBreaker: next })}
            canUndo={undoStack.length > 0}
            onSaveEntry={handleSaveEntry}
            onClearPage={handleClearPage}
            onUndo={handleUndo}
            onViewResults={() => setView('results')}
            savedCount={rankedRows.length}
            storageError={storageError}
          />
        </main>
      )}

      {/* Distinct Phone bottom dock vs Desktop floating glass dock */}
      <FloatingDock
        activeView={view}
        rankedCount={rankedRows.length}
        hasPdfLoaded={hasAnyPdfLoaded || totalPages > 0}
        activeModel={geminiSettings.model}
        onGoScan={() => setView('hero')}
        onGoTable={() => setView('results')}
        onGoInspect={() => setView('workspace')}
        onExportPdf={triggerExportPdf}
        onExportXlsx={triggerExportXlsx}
        onExportCsv={triggerExportCsv}
        onPrintA4={triggerPrintA4}
        onDownloadBackup={() => {
          downloadSessionJson(session);
          notify('Session backup (.json) downloaded.');
        }}
        onImportBackup={() => jsonInputRef.current?.click()}
        onRequestReset={() => setShowResetConfirm(true)}
        onOpenApiKeySettings={() => setApiKeyModal({ open: true, notice: null })}
      />

      {/* Print-ready A4 white-paper report sheet */}
      <PrintReportSheet
        rows={rankedRows}
        header={session.headerConfig}
        rankingMode={session.defaults.rankingMode}
      />

      {/* Scan Model Settings Modal */}
      <ApiKeyModal
        open={apiKeyModal.open}
        settings={geminiSettings}
        promptNotice={apiKeyModal.notice}
        onSave={handleSaveApiKey}
        onClose={() => setApiKeyModal({ open: false, notice: null })}
      />

      {/* Permission / Confirmation Modal */}
      <PermissionModal
        open={permissionModal.open}
        fileSummary={permissionFileSummary}
        documentMode={session.defaults.documentMode}
        isAppendMode={permissionModal.isAppend}
        onConfirm={handleConfirmPermission}
        onCancel={() => setPermissionModal({ open: false, pendingFiles: null, isAppend: false })}
      />

      {/* Reset Session Confirmation */}
      <ConfirmDialog
        open={showResetConfirm}
        title="Reset Current Session?"
        description="This clears all extracted student rows and loaded PDF pages from this browser. Your preferred scan model setting remains saved."
        confirmLabel="Reset Session"
        tone="danger"
        onConfirm={() => void handleConfirmReset()}
        onCancel={() => setShowResetConfirm(false)}
      />

      {/* Loading overlay */}
      {isLoadingPdf && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs">
          <div className="surface-card inline-flex items-center gap-3 rounded-2xl px-5 py-3.5 text-sm font-semibold text-white">
            <Loader2 className="h-4 w-4 animate-spin text-violet-300" />
            Opening PDF locally in browser…
          </div>
        </div>
      )}

      {/* Non-intrusive toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+5rem))] right-4 z-50 flex max-w-sm items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur-md sm:right-5 ${
            toast.tone === 'error'
              ? 'border-red-400/40 bg-red-950/90 text-red-100'
              : 'border-violet-300/30 bg-[#181222]/95 text-white'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
