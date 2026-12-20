import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

type DocumentLayoutMode = 'tabulation' | 'booklet';

interface ExtractedStudent {
  oldRoll: string;
  name: string;
  marks: number | null;
  nameUncertain: boolean;
}

const DEFAULT_MODEL = 'gemini-helium';
const ALLOWED_MODELS = new Set<string>([
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
]);
const ALLOWED_MIME_TYPES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_IMAGE_BASE64_LENGTH = 12_000_000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Server Gemini API key is not configured. Please check GEMINI_API_KEY in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildExtractionPrompt(mode: DocumentLayoutMode): string {
  if (mode === 'tabulation') {
    return [
      'You are reading a scanned Indian / West Bengal government school Tabulation Sheet / Marksheet table containing MULTIPLE student rows on a single page.',
      'Extract EVERY student row visible on this page.',
      'Return ONLY a strict JSON array with objects matching this exact shape:',
      '[{"oldRoll": "string", "name": "string", "marks": number | null, "nameUncertain": boolean}]',
      'Rules:',
      '- "oldRoll": The student\'s roll number as a string (or "" if missing/unreadable).',
      '- "name": The student\'s full name exactly as written (uppercase preferred). If handwritten text is partially illegible, return whatever letters you can read confidently.',
      '- "marks": The student\'s final/total/grand total marks obtained as a number (use 0 only if explicitly written as 0; use null if blank/absent/unreadable). Never calculate or rank students yourself.',
      '- "nameUncertain": Set to true if ANY part of the handwritten name is unclear, smudged, cut off, doubtful, or blank. Otherwise false.',
      '- Skip summary/footer rows, totals rows, blank rows, and column headers.',
      '- Do NOT include markdown code fences, prose, or extra keys. Return strictly the JSON array.',
    ].join('\n');
  }

  return [
    'You are reading a scanned Indian / West Bengal government school Holistic Progress Report Card (1 page = 1 student).',
    'Extract the single student\'s Roll Number, Name, and final Total / Grand Total Marks Obtained.',
    'Return ONLY a strict JSON array with 1 object (or [] if this page is a blank sheet, cover page, or back page with no student record) matching this exact shape:',
    '[{"oldRoll": "string", "name": "string", "marks": number | null, "nameUncertain": boolean}]',
    'Rules:',
    '- "oldRoll": The student\'s roll number as a string (or "" if missing/unreadable).',
    '- "name": The student\'s full name as written. If handwritten text is partially illegible, return whatever letters you can read confidently.',
    '- "marks": The student\'s final/total/grand total marks obtained as a number (use null if blank/absent/unreadable). Never invent marks.',
    '- "nameUncertain": Set to true if ANY part of the handwritten name is unclear, smudged, cut off, doubtful, or blank. Otherwise false.',
    '- Do NOT include markdown code fences, prose, or extra keys. Return strictly the JSON array.',
  ].join('\n');
}

function parseExtractedStudents(text: string): ExtractedStudent[] {
  let cleaned = text.trim();
  if (!cleaned) return [];

  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    cleaned = cleaned.slice(firstBracket, lastBracket + 1);
  }

  const parsed = JSON.parse(cleaned);
  const arr = Array.isArray(parsed) ? parsed : [parsed];

  const results: ExtractedStudent[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
    const rawRoll =
      typeof obj.oldRoll === 'string'
        ? obj.oldRoll.trim()
        : typeof obj.oldRoll === 'number' && Number.isFinite(obj.oldRoll)
          ? String(obj.oldRoll)
          : '';

    const rawMarks = obj.marks;
    let marks: number | null = null;
    if (typeof rawMarks === 'number' && Number.isFinite(rawMarks)) {
      marks = rawMarks;
    } else if (typeof rawMarks === 'string' && rawMarks.trim() !== '') {
      const parsedNum = Number(rawMarks.trim().replace(/,/g, ''));
      if (Number.isFinite(parsedNum)) marks = parsedNum;
    }

    const explicitUncertain = Boolean(obj.nameUncertain);
    const nameUncertain =
      explicitUncertain ||
      !rawName ||
      rawName.length < 2 ||
      /\?|\[unreadable|\[unclear|\.\.\./i.test(rawName);

    if (!rawName && !rawRoll && marks === null) continue;

    results.push({
      oldRoll: rawRoll,
      name: rawName,
      marks,
      nameUncertain,
    });
  }

  return results;
}

function getHttpStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (typeof rec.status === 'number' && rec.status >= 400 && rec.status < 600) {
      return rec.status;
    }
    if (typeof rec.statusCode === 'number' && rec.statusCode >= 400 && rec.statusCode < 600) {
      return rec.statusCode;
    }
  }
  const msg = err instanceof Error ? err.message : '';
  if (/API_KEY_INVALID|PERMISSION_DENIED|not configured/i.test(msg)) return 403;
  if (/NOT_FOUND/i.test(msg)) return 404;
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) return 429;
  return 502;
}

async function callGeminiExtraction(options: {
  imageBase64: string;
  mimeType: string;
  mode: DocumentLayoutMode;
  model: string;
}): Promise<ExtractedStudent[]> {
  const ai = getGeminiClient();
  const prompt = buildExtractionPrompt(options.mode);
  const maxAttempts = 3;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: options.model,
        input: [
          {
            type: 'image',
            mime_type: options.mimeType,
            data: options.imageBase64,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        system_instruction:
          'You transcribe handwritten student names, roll numbers, and marks from scanned Indian school documents accurately into strict JSON.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
        store: false,
      });

      const outputText = (interaction.output_text ?? '').trim();
      if (!outputText) return [];
      return parseExtractedStudents(outputText);
    } catch (err) {
      lastError = err;
      const status = getHttpStatus(err);
      const isRetryable = status === 429 || status >= 500;
      if (!isRetryable || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to extract student rows from image.');
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/gemini/extract', async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'image/jpeg';
      const mode: DocumentLayoutMode =
        body.mode === 'booklet' ? 'booklet' : body.mode === 'tabulation' ? 'tabulation' : 'tabulation';
      const requestedModel = typeof body.model === 'string' ? body.model.trim() : DEFAULT_MODEL;
      const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : DEFAULT_MODEL;

      if (!imageBase64 || imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
        res.status(400).json({ error: 'Invalid or oversized page image payload.' });
        return;
      }
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported image MIME type.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const students = await callGeminiExtraction({
        imageBase64,
        mimeType,
        mode,
        model,
      });

      res.json({ students, model });
    } catch (err) {
      const status = getHttpStatus(err);
      const rawMessage = err instanceof Error ? err.message : 'Extraction failed.';
      let userMessage = rawMessage;
      if (status === 400 || status === 403) {
        userMessage =
          'The server Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.';
      } else if (status === 404) {
        userMessage =
          'The selected Gemini model was not found. Please pick another model in Scan Settings.';
      } else if (status === 429) {
        userMessage =
          'Gemini API rate limit or quota reached. Please wait a moment and try again.';
      }
      res.status(status).json({ error: userMessage });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
