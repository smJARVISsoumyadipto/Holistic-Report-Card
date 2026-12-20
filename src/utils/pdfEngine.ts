import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PdfSourceMeta } from '../types/ranker';

// Same-origin bundled worker (compatible with GitHub Pages, macOS, Windows, iOS, Android)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// iOS Safari silently blanks canvases exceeding ~16.7M pixels; cap well beneath safely
const MAX_CANVAS_PIXELS = 12_000_000;

interface LoadedPdfSource {
  meta: PdfSourceMeta;
  doc: PDFDocumentProxy;
}

function clampCanvasScale(baseW: number, baseH: number, desiredScale: number): number {
  const safeW = Math.max(1, baseW);
  const safeH = Math.max(1, baseH);
  const projected = safeW * desiredScale * (safeH * desiredScale);
  if (projected <= MAX_CANVAS_PIXELS) return desiredScale;
  return desiredScale * Math.sqrt(MAX_CANVAS_PIXELS / projected);
}

/**
 * Unbounded multi-PDF lazy document manager with cross-platform iOS/Android
 * worker resilience and canvas-size safety limits.
 */
class PdfEngine {
  private sources: LoadedPdfSource[] = [];
  private activeRenderTask: RenderTask | null = null;
  private renderToken = 0;

  async addPdfFile(file: File, existingStartPage?: number): Promise<PdfSourceMeta> {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    let doc: PDFDocumentProxy;
    try {
      const loadingTask = pdfjsLib.getDocument({
        data: bytes.slice(0),
        useSystemFonts: true,
      });
      doc = await loadingTask.promise;
    } catch (workerErr) {
      // Graceful fallback if a mobile browser blocks same-origin module workers
      const msg = workerErr instanceof Error ? workerErr.message : '';
      const isWorkerFailure = /worker|script|network|cors|module|load/i.test(msg);
      if (!isWorkerFailure) throw workerErr;
      try {
        pdfjsLib.GlobalWorkerOptions.workerSrc = '';
        const fallbackTask = pdfjsLib.getDocument({
          data: bytes.slice(0),
          useSystemFonts: true,
          useWorkerFetch: false,
        });
        doc = await fallbackTask.promise;
      } finally {
        // Restore same-origin worker pointer for future attempts
        pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      }
    }

    const currentMaxEnd = this.sources.reduce(
      (max, s) => Math.max(max, s.meta.startPage + s.meta.pageCount - 1),
      0,
    );
    const startPage = existingStartPage ?? currentMaxEnd + 1;

    const meta: PdfSourceMeta = {
      id: `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      fileName: file.name,
      pageCount: doc.numPages,
      startPage,
      sizeBytes: file.size,
      loadedAt: new Date().toISOString(),
    };

    this.sources.push({ meta, doc });
    return meta;
  }

  getTotalLoadedPages(): number {
    return this.sources.reduce((sum, s) => sum + s.meta.pageCount, 0);
  }

  getSourcesMeta(): PdfSourceMeta[] {
    return this.sources.map((s) => s.meta);
  }

  hasLoadedPage(globalPageNumber: number): boolean {
    return this.resolvePage(globalPageNumber) !== null;
  }

  hasAnySource(): boolean {
    return this.sources.length > 0;
  }

  resolvePage(
    globalPageNumber: number,
  ): { doc: PDFDocumentProxy; localPageNumber: number; meta: PdfSourceMeta } | null {
    for (const source of this.sources) {
      const start = source.meta.startPage;
      const end = start + source.meta.pageCount - 1;
      if (globalPageNumber >= start && globalPageNumber <= end) {
        return {
          doc: source.doc,
          localPageNumber: globalPageNumber - start + 1,
          meta: source.meta,
        };
      }
    }
    return null;
  }

  cancelActiveRender(): void {
    this.renderToken += 1;
    if (this.activeRenderTask) {
      try {
        this.activeRenderTask.cancel();
      } catch {
        // Already completed or cancelled
      }
      this.activeRenderTask = null;
    }
  }

  async renderPageToCanvas(
    globalPageNumber: number,
    canvas: HTMLCanvasElement,
    scale: number,
    rotation: number,
  ): Promise<{ width: number; height: number; naturalWidth: number; naturalHeight: number } | null> {
    this.cancelActiveRender();
    const myToken = this.renderToken;

    const resolved = this.resolvePage(globalPageNumber);
    if (!resolved) return null;

    const page = await resolved.doc.getPage(resolved.localPageNumber);
    if (myToken !== this.renderToken) {
      page.cleanup();
      return null;
    }

    const totalRotation = (page.rotate + rotation) % 360;
    const baseViewport = page.getViewport({ scale: 1, rotation: totalRotation });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const effectiveScale = clampCanvasScale(
      baseViewport.width,
      baseViewport.height,
      scale * dpr,
    );
    const viewport = page.getViewport({ scale: effectiveScale, rotation: totalRotation });

    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    canvas.style.width = `${Math.floor((baseViewport.width * scale))}px`;
    canvas.style.height = `${Math.floor((baseViewport.height * scale))}px`;

    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      page.cleanup();
      return null;
    }

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    const renderTask = page.render({
      canvas,
      canvasContext: context,
      viewport,
    });
    this.activeRenderTask = renderTask;

    try {
      await renderTask.promise;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'RenderingCancelledException') {
        return null;
      }
      throw err;
    } finally {
      if (this.activeRenderTask === renderTask) {
        this.activeRenderTask = null;
      }
      page.cleanup();
    }

    if (myToken !== this.renderToken) return null;

    return {
      width: Math.floor(baseViewport.width * scale),
      height: Math.floor(baseViewport.height * scale),
      naturalWidth: baseViewport.width,
      naturalHeight: baseViewport.height,
    };
  }

  /**
   * Renders a temporary offscreen canvas specifically sized for Gemini Vision OCR
   * with iOS Safari pixel-area clamping, then releases memory immediately.
   */
  async renderPageForOcr(
    globalPageNumber: number,
    rotation: number,
    targetWidth = 1800,
  ): Promise<HTMLCanvasElement | null> {
    const resolved = this.resolvePage(globalPageNumber);
    if (!resolved) return null;

    const page = await resolved.doc.getPage(resolved.localPageNumber);
    const totalRotation = (page.rotate + rotation) % 360;
    const baseViewport = page.getViewport({ scale: 1, rotation: totalRotation });
    const rawScale = Math.min(Math.max(targetWidth / baseViewport.width, 1.35), 2.5);
    const safeScale = clampCanvasScale(baseViewport.width, baseViewport.height, rawScale);
    const viewport = page.getViewport({ scale: safeScale, rotation: totalRotation });

    const offscreen = document.createElement('canvas');
    offscreen.width = Math.max(1, Math.floor(viewport.width));
    offscreen.height = Math.max(1, Math.floor(viewport.height));

    const ctx = offscreen.getContext('2d', { alpha: false });
    if (!ctx) {
      page.cleanup();
      return null;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, offscreen.width, offscreen.height);

    const task = page.render({ canvas: offscreen, canvasContext: ctx, viewport });
    await task.promise;
    page.cleanup();

    return offscreen;
  }

  async extractTextLayer(globalPageNumber: number): Promise<string> {
    const resolved = this.resolvePage(globalPageNumber);
    if (!resolved) return '';
    try {
      const page = await resolved.doc.getPage(resolved.localPageNumber);
      const content = await page.getTextContent();
      page.cleanup();
      return content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    } catch {
      return '';
    }
  }

  async resetAll(): Promise<void> {
    this.cancelActiveRender();
    const toDestroy = [...this.sources];
    this.sources = [];
    for (const s of toDestroy) {
      try {
        await s.doc.loadingTask?.destroy?.();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

export const pdfEngine = new PdfEngine();
