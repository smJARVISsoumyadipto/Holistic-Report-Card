import React, { useEffect, useState } from 'react';
import { SlidersHorizontal, X, Check, AlertCircle } from 'lucide-react';
import {
  DEFAULT_GEMINI_MODEL,
  GeminiSettings,
  SUGGESTED_GEMINI_MODELS,
} from '../utils/geminiVision';

interface ApiKeyModalProps {
  open: boolean;
  settings: GeminiSettings;
  onSave: (next: GeminiSettings) => void;
  onClose: () => void;
  promptNotice?: string | null;
}

export function ApiKeyModal({
  open,
  settings,
  onSave,
  onClose,
  promptNotice,
}: ApiKeyModalProps) {
  const [model, setModel] = useState(settings.model || DEFAULT_GEMINI_MODEL);

  useEffect(() => {
    if (!open) return;
    setModel(settings.model || DEFAULT_GEMINI_MODEL);

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, settings.model, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      model: model.trim() || DEFAULT_GEMINI_MODEL,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-settings-modal-title"
      onClick={onClose}
    >
      <div
        className="surface-card relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] rounded-b-none px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-slate-100 sm:max-w-md sm:rounded-[26px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-violet-200/30 sm:hidden" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scan settings"
          className="btn-transition absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-xl text-violet-300/65 hover:bg-white/10 hover:text-white sm:right-4 sm:top-4 sm:h-8 sm:w-8 sm:rounded-lg"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-violet-300/30 bg-violet-500/20 text-violet-200">
          <SlidersHorizontal className="h-5 w-5" />
        </div>

        <h2
          id="scan-settings-modal-title"
          className="font-display text-xl font-semibold tracking-tight text-white"
        >
          Scan Model Settings
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-violet-100/75">
          Handwriting extraction runs on the app server automatically for everyone—no setup required. Choose the Gemini Vision model for scanning below.
        </p>

        {promptNotice && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/15 p-3 text-xs font-medium text-amber-100">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>{promptNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-violet-100">
              Gemini Vision Model
            </div>
            {SUGGESTED_GEMINI_MODELS.map((preset) => {
              const selected = model.trim() === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setModel(preset.id)}
                  className={`btn-transition flex min-h-[48px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left ${
                    selected
                      ? 'border-violet-400/65 bg-violet-500/25 text-white shadow-[0_0_16px_rgba(139,92,246,0.22)]'
                      : 'border-violet-300/20 bg-black/25 text-violet-100/80 hover:border-violet-300/40 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span className="font-mono text-xs font-semibold">{preset.id}</span>
                  <span className="text-[11px] text-violet-200/70">
                    {preset.id === 'gemini-helium'
                      ? 'Recommended'
                      : preset.id === 'gemini-3.5-flash-lite'
                        ? 'Fastest'
                        : 'Standard'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="btn-transition min-h-[44px] rounded-xl border border-violet-300/20 bg-white/6 px-4 py-2 text-xs font-semibold text-violet-100 hover:bg-white/12 sm:min-h-0 sm:rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-transition inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-violet-500 hover:to-fuchsia-500 sm:min-h-0 sm:rounded-lg"
            >
              <Check className="h-3.5 w-3.5" />
              Save Model
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
