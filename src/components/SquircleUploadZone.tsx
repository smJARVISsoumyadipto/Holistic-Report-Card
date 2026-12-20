import React, { useState } from 'react';
import { FileUp, Sparkles } from 'lucide-react';
import { DocumentLayoutMode } from '../types/ranker';

interface SquircleUploadZoneProps {
  documentMode: DocumentLayoutMode;
  onActivate: () => void;
  onDropPdf: (files: File[]) => void;
  isLoading?: boolean;
}

/**
 * Dark frosted squircle/bento PDF dropzone with glowing violet/magenta
 * accent ring on hover & drag-over, replacing the rigid hexagon shape.
 */
export function SquircleUploadZone({
  documentMode,
  onActivate,
  onDropPdf,
  isLoading = false,
}: SquircleUploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    if (files.length > 0) {
      onDropPdf(files);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isLoading) onActivate();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Input PDF — Attach scanned report PDF for automatic extraction"
      aria-disabled={isLoading}
      data-drag-over={isDragOver ? 'true' : 'false'}
      onClick={() => {
        if (!isLoading) onActivate();
      }}
      onKeyDown={handleKeyDown}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="squircle-dropzone group relative flex w-full cursor-pointer flex-col items-center justify-center rounded-[30px] px-6 py-11 text-center focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-400/40 sm:px-10 sm:py-14"
    >
      {/* Subtle inner dashed perimeter */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-3.5 rounded-[22px] border border-dashed transition-colors duration-200 ${
          isDragOver
            ? 'border-fuchsia-300/75'
            : 'border-violet-300/20 group-hover:border-violet-300/45'
        }`}
      />

      <div
        className={`relative z-10 mb-5 flex h-16 w-16 items-center justify-center rounded-[20px] border transition-all duration-200 ${
          isDragOver
            ? 'border-fuchsia-300/80 bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-[0_0_28px_rgba(217,70,239,0.5)]'
            : 'border-violet-300/30 bg-violet-500/18 text-violet-100 group-hover:border-violet-300/60 group-hover:bg-gradient-to-br group-hover:from-violet-600 group-hover:to-fuchsia-600 group-hover:text-white group-hover:shadow-[0_0_24px_rgba(168,85,247,0.45)]'
        }`}
      >
        {isLoading ? (
          <Sparkles className="h-7 w-7 animate-pulse" />
        ) : (
          <FileUp className="h-7 w-7" strokeWidth={1.85} />
        )}
      </div>

      <h2 className="font-display relative z-10 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
        {isLoading
          ? 'Preparing PDF…'
          : isDragOver
            ? 'Release to Start Scan'
            : 'Attach Report PDF'}
      </h2>

      <p className="relative z-10 mt-2 max-w-md text-sm text-violet-100/75">
        {documentMode === 'tabulation'
          ? 'Drop or browse a scanned Tabulation Sheet (multiple students per page).'
          : 'Drop or browse a scanned Report Card Booklet (1 student per page).'}
      </p>

      <div className="relative z-10 mt-5 inline-flex items-center gap-2 rounded-full border border-violet-300/30 bg-violet-500/20 px-4 py-1.5 text-xs font-semibold text-violet-100 transition-colors group-hover:border-violet-200/60 group-hover:bg-violet-500/35">
        <span>Click to browse</span>
        <span className="text-violet-300/60" aria-hidden="true">·</span>
        <span>PDF only</span>
        <span className="text-violet-300/60" aria-hidden="true">·</span>
        <span>Unbounded pages</span>
      </div>
    </div>
  );
}
