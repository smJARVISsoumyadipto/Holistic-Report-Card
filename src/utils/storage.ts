import { PersistedSession, SchoolHeaderConfig, SessionDefaults, StudentEntry } from '../types/ranker';

export const STORAGE_KEY = 'hpr_ranker_session_v2';
const LEGACY_STORAGE_KEY = 'hpr_ranker_session_v1';
export const SESSION_SCHEMA_VERSION = 2;

export const DEFAULT_SESSION_DEFAULTS: SessionDefaults = {
  className: '',
  section: '',
  autoUppercase: true,
  rankingMode: 'competition',
  documentMode: 'tabulation',
  useTieBreaker: false,
};

export const DEFAULT_HEADER_CONFIG: SchoolHeaderConfig = {
  schoolName: '',
  academicSession: String(new Date().getFullYear()),
  classLabel: '',
  examTitle: 'Holistic Progress Report — Merit Rank List',
  districtLine: 'West Bengal Government School Record',
};

export function createEmptySession(): PersistedSession {
  return {
    version: SESSION_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    totalPages: 0,
    sources: [],
    entries: {},
    pageRotations: {},
    defaults: { ...DEFAULT_SESSION_DEFAULTS },
    headerConfig: { ...DEFAULT_HEADER_CONFIG },
    activePage: 1,
  };
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export function saveSessionToStorage(session: PersistedSession): SaveResult {
  try {
    const payload: PersistedSession = {
      ...session,
      version: SESSION_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.code === 22);
    return {
      ok: false,
      error: isQuota
        ? 'Browser storage is full. Please export a .json session backup to avoid losing changes.'
        : 'Unable to save to browser storage. Export a .json backup to preserve your work.',
    };
  }
}

export function loadSessionFromStorage(): PersistedSession | null {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizeSession(parsed);
  } catch {
    return null;
  }
}

export function clearSessionStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

function normalizeEntry(key: string, raw: unknown): StudentEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const numericKey = Number(key);
  const pageNumber =
    typeof r.pageNumber === 'number' && r.pageNumber > 0
      ? r.pageNumber
      : Number.isInteger(numericKey) && numericKey > 0
        ? numericKey
        : 1;

  const id =
    typeof r.id === 'string' && r.id.trim()
      ? r.id.trim()
      : Number.isInteger(numericKey) && numericKey > 0
        ? `p${numericKey}`
        : key;

  const marksRaw = r.marksObtained;
  const marks =
    typeof marksRaw === 'number' && Number.isFinite(marksRaw)
      ? marksRaw
      : typeof marksRaw === 'string' && marksRaw.trim() !== '' && Number.isFinite(Number(marksRaw))
        ? Number(marksRaw)
        : null;

  const tbRaw = r.tieBreakerScore;
  const tieBreakerScore =
    typeof tbRaw === 'number' && Number.isFinite(tbRaw) ? tbRaw : null;

  const overrideRaw = r.manualRankOverride;
  const manualRankOverride =
    typeof overrideRaw === 'number' && Number.isInteger(overrideRaw) && overrideRaw > 0
      ? overrideRaw
      : null;

  const state = r.state === 'saved' || r.state === 'skipped' ? r.state : 'pending';
  const rotation = typeof r.rotation === 'number' ? ((r.rotation % 360) + 360) % 360 : 0;

  return {
    id,
    pageNumber,
    rowOnPage: typeof r.rowOnPage === 'number' && r.rowOnPage > 0 ? r.rowOnPage : undefined,
    sourceId: typeof r.sourceId === 'string' ? r.sourceId : undefined,
    sourcePageNumber:
      typeof r.sourcePageNumber === 'number' ? r.sourcePageNumber : undefined,
    sourceFileName: typeof r.sourceFileName === 'string' ? r.sourceFileName : undefined,
    name: typeof r.name === 'string' ? r.name : '',
    className: typeof r.className === 'string' ? r.className : '',
    section: typeof r.section === 'string' ? r.section : '',
    oldRoll: typeof r.oldRoll === 'string' ? r.oldRoll : '',
    marksObtained: marks,
    tieBreakerScore,
    statusNote: typeof r.statusNote === 'string' ? r.statusNote : '',
    state,
    needsNameReview: Boolean(r.needsNameReview),
    ocrSuggested: Boolean(r.ocrSuggested),
    ocrConfidence: typeof r.ocrConfidence === 'number' ? r.ocrConfidence : null,
    rotation,
    manualRankOverride,
    manualRankLocked: Boolean(r.manualRankLocked && manualRankOverride !== null),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
  };
}

export function normalizeSession(raw: unknown): PersistedSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const entriesRaw = data.entries;
  const normalizedEntries: Record<string, StudentEntry> = {};

  let maxPage = typeof data.totalPages === 'number' && data.totalPages >= 0 ? data.totalPages : 0;

  if (entriesRaw && typeof entriesRaw === 'object') {
    for (const [k, v] of Object.entries(entriesRaw as Record<string, unknown>)) {
      const entry = normalizeEntry(k, v);
      if (entry) {
        normalizedEntries[entry.id] = entry;
        if (entry.pageNumber > maxPage) maxPage = entry.pageNumber;
      }
    }
  }

  const pageRotations: Record<number, number> = {};
  if (data.pageRotations && typeof data.pageRotations === 'object') {
    for (const [k, v] of Object.entries(data.pageRotations as Record<string, unknown>)) {
      const pk = Number(k);
      if (Number.isInteger(pk) && pk > 0 && typeof v === 'number') {
        pageRotations[pk] = ((v % 360) + 360) % 360;
      }
    }
  }

  const defaultsRaw = (data.defaults && typeof data.defaults === 'object'
    ? data.defaults
    : {}) as Record<string, unknown>;

  const headerRaw = (data.headerConfig && typeof data.headerConfig === 'object'
    ? data.headerConfig
    : {}) as Record<string, unknown>;

  const sources = Array.isArray(data.sources)
    ? data.sources
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s, idx) => ({
          id: typeof s.id === 'string' ? s.id : `src_${idx + 1}`,
          fileName: typeof s.fileName === 'string' ? s.fileName : 'Uploaded PDF',
          pageCount: typeof s.pageCount === 'number' ? s.pageCount : 0,
          startPage: typeof s.startPage === 'number' ? s.startPage : 1,
          sizeBytes: typeof s.sizeBytes === 'number' ? s.sizeBytes : 0,
          loadedAt: typeof s.loadedAt === 'string' ? s.loadedAt : new Date().toISOString(),
        }))
    : [];

  const activePageRaw = typeof data.activePage === 'number' ? data.activePage : 1;
  const activePage = maxPage > 0 ? Math.min(Math.max(1, Math.floor(activePageRaw)), maxPage) : 1;

  return {
    version: SESSION_SCHEMA_VERSION,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    totalPages: maxPage,
    sources,
    entries: normalizedEntries,
    pageRotations,
    defaults: {
      className: typeof defaultsRaw.className === 'string' ? defaultsRaw.className : '',
      section: typeof defaultsRaw.section === 'string' ? defaultsRaw.section : '',
      autoUppercase:
        typeof defaultsRaw.autoUppercase === 'boolean' ? defaultsRaw.autoUppercase : true,
      rankingMode: defaultsRaw.rankingMode === 'dense' ? 'dense' : 'competition',
      documentMode: defaultsRaw.documentMode === 'booklet' ? 'booklet' : 'tabulation',
      useTieBreaker: Boolean(defaultsRaw.useTieBreaker),
    },
    headerConfig: {
      schoolName: typeof headerRaw.schoolName === 'string' ? headerRaw.schoolName : '',
      academicSession:
        typeof headerRaw.academicSession === 'string'
          ? headerRaw.academicSession
          : DEFAULT_HEADER_CONFIG.academicSession,
      classLabel: typeof headerRaw.classLabel === 'string' ? headerRaw.classLabel : '',
      examTitle:
        typeof headerRaw.examTitle === 'string'
          ? headerRaw.examTitle
          : DEFAULT_HEADER_CONFIG.examTitle,
      districtLine:
        typeof headerRaw.districtLine === 'string'
          ? headerRaw.districtLine
          : DEFAULT_HEADER_CONFIG.districtLine,
    },
    activePage,
  };
}

export function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Chrome/.test(ua);
  return isIosDevice && isSafari;
}

export function downloadSessionJson(session: PersistedSession): void {
  const blob = new Blob([JSON.stringify(session, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const clsSlug = (session.headerConfig.classLabel || session.defaults.className || 'class')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const a = document.createElement('a');
  a.href = url;
  a.download = `hpr-ranker-session-${clsSlug || 'class'}-${stamp}.json`;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

export async function parseSessionJsonFile(file: File): Promise<PersistedSession> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const normalized = normalizeSession(parsed);
  if (!normalized) {
    throw new Error('The selected JSON file is not a valid session backup.');
  }
  return normalized;
}
