import { createWorker, Worker } from 'tesseract.js';
import { DocumentLayoutMode, GeminiExtractedStudent } from '../types/ranker';
import { pdfEngine } from './pdfEngine';

const GEMINI_SETTINGS_KEY = 'hpr_ranker_gemini_settings_v2';
const LEGACY_GEMINI_SETTINGS_KEY = 'hpr_ranker_gemini_settings_v1';
export const DEFAULT_GEMINI_MODEL = 'local-tesseract-ocr';

export const SUGGESTED_GEMINI_MODELS = [
  { id: 'local-tesseract-ocr', label: 'Local Browser OCR (100% Free, No API Key)' },
] as const;

export interface GeminiSettings {
  model: string;
}

export function loadGeminiSettings(): GeminiSettings {
  try {
    if (localStorage.getItem(LEGACY_GEMINI_SETTINGS_KEY) !== null) {
      localStorage.removeItem(LEGACY_GEMINI_SETTINGS_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return { model: DEFAULT_GEMINI_MODEL };
}

export function saveGeminiSettings(_settings: GeminiSettings): void {
  try {
    localStorage.setItem(
      GEMINI_SETTINGS_KEY,
      JSON.stringify({ model: DEFAULT_GEMINI_MODEL }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

let sharedWorker: Worker | null = null;

async function getOcrWorker(): Promise<Worker> {
  if (!sharedWorker) {
    sharedWorker = await createWorker('eng');
  }
  return sharedWorker;
}

function parseTabulationLine(
  lineText: string,
  confidence: number,
): GeminiExtractedStudent | null {
  const cleaned = lineText.replace(/[|[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 4) return null;

  // Match pattern: [Roll Number] [Student Name (letters/spaces/dots)] ... [Numbers/Marks]
  const match = cleaned.match(/^(\d{1,4})\s+([A-Za-z][A-Za-z\s.'-]{2,}?)\s+(\d[\d\s.]*)$/);
  if (!match) return null;

  const oldRoll = match[1].trim();
  const name = match[2].replace(/\s+/g, ' ').trim();
  const numberTokens = match[3]
    .trim()
    .split(/\s+/)
    .map((n) => parseFloat(n))
    .filter((n) => Number.isFinite(n));

  if (numberTokens.length === 0) return null;

  // In tabulation sheets, Total Marks is typically the largest number or last number in the row
  const marks = Math.max(...numberTokens);

  return {
    oldRoll,
    name,
    marks,
    nameUncertain: confidence < 80 || name.length < 3,
  };
}

function parseReportCardPage(
  fullText: string,
  confidence: number,
): GeminiExtractedStudent[] {
  const lines = fullText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let name = '';
  let oldRoll = '';
  let marks: number | null = null;

  for (const line of lines) {
    if (!name) {
      const nameMatch = line.match(/(?:student'?s?\s*name|name)\s*[:\-]\s*([A-Za-z\s.'-]+)/i);
      if (nameMatch?.[1]) name = nameMatch[1].trim();
    }
    if (!oldRoll) {
      const rollMatch = line.match(/(?:roll\s*(?:no|number)?)\s*[:\-]?\s*(\d{1,4})/i);
      if (rollMatch?.[1]) oldRoll = rollMatch[1].trim();
    }
    const totalMatch = line.match(/(?:grand\s*total|total\s*marks|total)\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
    if (totalMatch?.[1]) {
      const val = parseFloat(totalMatch[1]);
      if (Number.isFinite(val)) marks = val;
    }
  }

  if (!name && !oldRoll && marks === null) return [];

  return [
    {
      oldRoll,
      name,
      marks,
      nameUncertain: confidence < 80 || !name,
    },
  ];
}

export async function extractStudentsFromPageWithGemini(options: {
  pageNumber: number;
  rotation: number;
  mode: DocumentLayoutMode;
  model: string;
  signal?: AbortSignal;
}): Promise<GeminiExtractedStudent[]> {
  const { pageNumber, rotation, mode, signal } = options;

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const canvas = await pdfEngine.renderPageForOcr(pageNumber, rotation, 2000);
  if (!canvas) {
    throw new Error(`Could not render page ${pageNumber} from PDF.`);
  }

  let dataUrl = '';
  try {
    dataUrl = canvas.toDataURL('image/png');
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const worker = await getOcrWorker();
  const result = await worker.recognize(dataUrl);

  if (mode === 'booklet') {
    return parseReportCardPage(result.data.text, result.data.confidence);
  }

  const students: GeminiExtractedStudent[] = [];
  const lines = result.data.lines ?? [];
  for (const line of lines) {
    const parsed = parseTabulationLine(line.text, line.confidence);
    if (parsed) {
      students.push(parsed);
    }
  }

  return students;
}
