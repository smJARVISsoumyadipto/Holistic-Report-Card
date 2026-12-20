import React, { useState } from 'react';
import { FileUp } from 'lucide-react';

interface HexUploadButtonProps {
  onActivate: () => void;
  onDropPdf: (files: File[]) => void;
  isLoading?: boolean;
}

/**
 * Prominent SVG <polygon> hexagonal dropzone/trigger faithful to the sketch.
 * Layered borders, soft outer ambient shadow, gentle inner specular highlight,
 * hover lift, drag-over active state, and full keyboard accessibility.
 */
export function HexUploadButton({
  onActivate,
  onDropPdf,
  isLoading = false,
}: HexUploadButtonProps) {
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

  // Flat-top regular hexagon centered in 340x300 viewBox
  const outerPoints = '95,12 245,12 326,150 245,288 95,288 14,150';
  const middlePoints = '102,24 238,24 312,150 238,276 102,276 28,150';
  const innerPoints = '110,37 230,37 297,150 230,263 110,263 43,150';

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Input PDF — Attach scanned Holistic Progress Report PDF"
      aria-disabled={isLoading}
      data-drag-over={isDragOver ? 'true' : 'false'}
      onClick={() => {
        if (!isLoading) onActivate();
      }}
      onKeyDown={handleKeyDown}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="hex-trigger group relative mx-auto flex h-[280px] w-[320px] select-none items-center justify-center rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/35 sm:h-[300px] sm:w-[344px]"
    >
      <svg
        viewBox="0 0 340 300"
        className="absolute inset-0 h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="hexOuterGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={isDragOver ? '#4f46e5' : '#cbd5e1'} />
            <stop offset="100%" stopColor={isDragOver ? '#3730a3' : '#94a3b8'} />
          </linearGradient>
          <linearGradient id="hexSurfaceGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={isDragOver ? '#eef2ff' : '#ffffff'} />
            <stop offset="58%" stopColor={isDragOver ? '#e0e7ff' : '#f8fafc'} />
            <stop offset="100%" stopColor={isDragOver ? '#c7d2fe' : '#eef2f6'} />
          </linearGradient>
          <linearGradient id="hexSpecular" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <filter id="hexShadow" x="-18%" y="-18%" width="136%" height="145%">
            <feDropShadow
              dx="0"
              dy="18"
              stdDeviation="18"
              floodColor={isDragOver ? '#3730a3' : '#0f172a'}
              floodOpacity={isDragOver ? '0.24' : '0.13'}
            />
            <feDropShadow
              dx="0"
              dy="4"
              stdDeviation="5"
              floodColor="#0f172a"
              floodOpacity="0.06"
            />
          </filter>
        </defs>

        {/* Outer halo ring polygon */}
        <polygon
          points={outerPoints}
          fill={isDragOver ? 'rgba(79, 70, 229, 0.12)' : 'rgba(255, 255, 255, 0.8)'}
          stroke="url(#hexOuterGrad)"
          strokeWidth={isDragOver ? '2.5' : '1.4'}
          strokeLinejoin="round"
          filter="url(#hexShadow)"
          className="transition-all duration-200"
        />

        {/* Primary elevated hexagon surface */}
        <polygon
          points={middlePoints}
          fill="url(#hexSurfaceGrad)"
          stroke={isDragOver ? '#4f46e5' : '#e2e8f0'}
          strokeWidth="1.2"
          strokeLinejoin="round"
          className="transition-all duration-200"
        />

        {/* Gentle dashed inner dropzone border */}
        <polygon
          points={innerPoints}
          fill="url(#hexSpecular)"
          stroke={isDragOver ? '#4338ca' : '#cbd5e1'}
          strokeWidth="1.25"
          strokeDasharray={isDragOver ? '6 4' : '5 5'}
          strokeLinejoin="round"
          className="transition-colors duration-200 group-hover:stroke-indigo-400"
        />
      </svg>

      {/* Centered content inside the hexagon */}
      <div className="relative z-10 flex flex-col items-center px-8 text-center">
        <div
          className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border transition-all duration-200 ${
            isDragOver
              ? 'border-indigo-400 bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
              : 'border-indigo-100 bg-indigo-50 text-indigo-700 group-hover:border-indigo-200 group-hover:bg-indigo-600 group-hover:text-white group-hover:shadow-md group-hover:shadow-indigo-500/20'
          }`}
        >
          <FileUp className="h-7 w-7" strokeWidth={1.9} />
        </div>

        <span className="text-xl font-bold tracking-tight text-slate-900 sm:text-[22px]">
          {isLoading ? 'Loading PDF…' : isDragOver ? 'Drop PDF Here' : 'Input PDF'}
        </span>

        <span className="mt-1 text-sm font-medium text-indigo-700">
          Attach PDF
        </span>

        <span className="mt-2.5 text-xs leading-relaxed text-slate-500">
          {isDragOver
            ? 'Release to confirm local processing'
            : 'Click or drop scanned report cards'}
        </span>
      </div>
    </div>
  );
}
