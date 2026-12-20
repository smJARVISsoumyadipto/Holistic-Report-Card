export type RankingMode = 'competition' | 'dense';

export type PageFilter = 'all' | 'pending' | 'completed' | 'skipped';

export type EntryState = 'pending' | 'saved' | 'skipped';

export type AppView = 'hero' | 'scanning' | 'results' | 'workspace';

export type DocumentLayoutMode = 'tabulation' | 'booklet';

export type RegionPreset = 'full' | 'header' | 'marks';

export interface PdfSourceMeta {
  id: string;
  fileName: string;
  pageCount: number;
  startPage: number; // 1-indexed global page number
  sizeBytes: number;
  loadedAt: string;
}

export interface StudentEntry {
  /** Unique row ID (supports multiple students per page for Tabulation Sheets) */
  id: string;
  /** Global 1-indexed page number across all attached PDFs */
  pageNumber: number;
  /** Optional 1-indexed row index within a tabulation sheet page */
  rowOnPage?: number;
  /** Source PDF metadata reference */
  sourceId?: string;
  sourcePageNumber?: number;
  sourceFileName?: string;
  /** Core student details */
  name: string;
  className: string;
  section: string;
  oldRoll: string;
  marksObtained: number | null;
  tieBreakerScore: number | null;
  statusNote: string;
  /** Workflow states */
  state: EntryState;
  needsNameReview: boolean;
  ocrSuggested?: boolean;
  ocrConfidence?: number | null;
  /** Per-page rotation in degrees (0, 90, 180, 270) */
  rotation: number;
  /** Manual rank override lock (admin adjustment) */
  manualRankOverride: number | null;
  manualRankLocked: boolean;
  updatedAt: string;
}

export interface RankedStudentRow extends StudentEntry {
  computedRank: number | null;
  effectiveRank: number | null;
  isTied: boolean;
  hasUncertainName: boolean;
  displayName: string;
}

export interface SchoolHeaderConfig {
  schoolName: string;
  academicSession: string;
  classLabel: string;
  examTitle: string;
  districtLine: string;
}

export interface SessionDefaults {
  className: string;
  section: string;
  autoUppercase: boolean;
  rankingMode: RankingMode;
  documentMode: DocumentLayoutMode;
  useTieBreaker: boolean;
}

export interface PersistedSession {
  version: number;
  updatedAt: string;
  totalPages: number;
  sources: PdfSourceMeta[];
  /** Keyed by unique StudentEntry.id to support both 1:1 booklets and multi-row tabulation sheets */
  entries: Record<string, StudentEntry>;
  /** Optional per-page rotation cache (1-indexed page -> degrees) */
  pageRotations: Record<number, number>;
  defaults: SessionDefaults;
  headerConfig: SchoolHeaderConfig;
  activePage: number;
}

export interface UndoSnapshot {
  entryId: string;
  pageNumber: number;
  previousEntry: StudentEntry | null;
  timestamp: number;
}

export interface GeminiExtractedStudent {
  oldRoll: string;
  name: string;
  marks: number | null;
  nameUncertain: boolean;
}

export interface GeminiApiSettings {
  apiKey: string;
  model: string;
}

export interface ScanProgressState {
  active: boolean;
  currentPage: number;
  totalPages: number;
  extractedCount: number;
  statusMessage: string;
  warnings: string[];
}
