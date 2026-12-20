import { DocumentLayoutMode, GeminiExtractedStudent } from '../types/ranker';
import { pdfEngine } from './pdfEngine';

const GEMINI_SETTINGS_KEY = 'hpr_ranker_gemini_settings_v2';
const LEGACY_GEMINI_SETTINGS_KEY = 'hpr_ranker_gemini_settings_v1';
export const DEFAULT_GEMINI_MODEL = 'gemini-helium';

export const SUGGESTED_GEMINI_MODELS = [
  { id: 'gemini-helium', label: 'gemini-helium (Recommended)' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (Lightest)' },
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash' },
] as const;

const ALLOWED_MODEL_IDS = new Set<string>(SUGGESTED_GEMINI_MODELS.map((m) => m.id));

export interface GeminiSettings {
  model: string;
}

export function loadGeminiSettings(): GeminiSettings {
  try {
    // Clean up any legacy browser-stored API key entry
    if (localStorage.getItem(LEGACY_GEMINI_SETTINGS_KEY) !== null) {
      localStorage.removeItem(LEGACY_GEMINI_SETTINGS_KEY);
    }
    const raw = localStorage.getItem(GEMINI_SETTINGS_KEY);
    if (!raw) return { model: DEFAULT_GEMINI_MODEL };
    const parsed = JSON.parse(raw) as Partial<GeminiSettings>;
    const candidate = typeof parsed.model === 'string' ? parsed.model.trim() : '';
    return {
      model: ALLOWED_MODEL_IDS.has(candidate) ? candidate : DEFAULT_GEMINI_MODEL,
    };
  } catch {
    return { model: DEFAULT_GEMINI_MODEL };
  }
}

export function saveGeminiSettings(settings: GeminiSettings): void {
  try {
    const candidate = settings.model.trim();
    localStorage.setItem(
      GEMINI_SETTINGS_KEY,
      JSON.stringify({
        model: ALLOWED_MODEL_IDS.has(candidate) ? candidate : DEFAULT_GEMINI_MODEL,
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

async function renderPageToJpegBase64(
  globalPageNumber: number,
  rotation: number,
): Promise<{ base64: string; mimeType: string }> {
  const canvas = await pdfEngine.renderPageForOcr(globalPageNumber, rotation, 1900);
  if (!canvas) {
    throw new Error(`Could not render page ${globalPageNumber} from PDF.`);
  }
  try {
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const base64 = dataUrl.split(',')[1];
    if (!base64) {
      throw new Error(`Failed to encode page ${globalPageNumber} as JPEG.`);
    }
    return { base64, mimeType: 'image/jpeg' };
  } finally {
    // Release offscreen canvas memory immediately
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function extractStudentsFromPageWithGemini(options: {
  pageNumber: number;
  rotation: number;
  mode: DocumentLayoutMode;
  model: string;
  signal?: AbortSignal;
}): Promise<GeminiExtractedStudent[]> {
  const { pageNumber, rotation, mode, model, signal } = options;
  const candidateModel = model.trim();
  const safeModel = ALLOWED_MODEL_IDS.has(candidateModel)
    ? candidateModel
    : DEFAULT_GEMINI_MODEL;

  const { base64, mimeType } = await renderPageToJpegBase64(pageNumber, rotation);

  const response = await fetch('/api/gemini/extract', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      imageBase64: base64,
      mimeType,
      mode,
      model: safeModel,
    }),
    signal,
  });

  if (!response.ok) {
    let apiMsg = `HTTP ${response.status}`;
    try {
      const errBody = (await response.json()) as { error?: string };
      if (typeof errBody?.error === 'string' && errBody.error.trim()) {
        apiMsg = errBody.error.trim();
      }
    } catch {
      // Keep HTTP status message
    }
    throw new Error(apiMsg);
  }

  const data = (await response.json()) as {
    students?: GeminiExtractedStudent[];
  };

  if (!Array.isArray(data?.students)) {
    return [];
  }

  return data.students.map((s) => ({
    oldRoll: typeof s.oldRoll === 'string' ? s.oldRoll : '',
    name: typeof s.name === 'string' ? s.name : '',
    marks: typeof s.marks === 'number' && Number.isFinite(s.marks) ? s.marks : null,
    nameUncertain: Boolean(s.nameUncertain),
  }));
}
