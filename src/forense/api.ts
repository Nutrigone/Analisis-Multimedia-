/**
 * Puente con el motor forense local (Electron).
 * En el navegador de previsualización no existe motor: se activa el MODO
 * DEMOSTRACIÓN, que usa datos ficticios claramente identificados como tales.
 */

export type Options = {
  mode: "RAPIDO" | "COMPLETO";
  signatures: boolean;
  images: boolean;
  videos: boolean;
  hidden: boolean;
  noExtension: boolean;
  mismatch: boolean;
  metadata: boolean;
  sha256: boolean;
  md5: boolean;
  sha1: boolean;
  duplicates: boolean;
  caches: boolean;
  thumbnails: boolean;
  ads: boolean;
  readOnly: boolean;
  offline: boolean;
  logs: boolean;
  audit: boolean;
  threads: number;
  maxFileHashSize: number;
  exclusions: string[];
  keyword: string;
};

export const DEFAULT_OPTIONS: Options = {
  mode: "COMPLETO",
  signatures: true,
  images: true,
  videos: true,
  hidden: true,
  noExtension: true,
  mismatch: true,
  metadata: true,
  sha256: true,
  md5: false,
  sha1: false,
  duplicates: true,
  caches: true,
  thumbnails: true,
  ads: false,
  readOnly: true,
  offline: true,
  logs: true,
  audit: true,
  threads: 0,
  maxFileHashSize: 0,
  exclusions: [],
  keyword: "",
};

export type Stats = {
  directories: number;
  filesSeen: number;
  filesProcessed: number;
  filesAnalyzed: number;
  images: number;
  videos: number;
  audio: number;
  others: number;
  mismatch: number;
  noExtension: number;
  hidden: number;
  caches: number;
  thumbnails: number;
  duplicates: number;
  errors: number;
  bytes: number;
  startedAt: string | null;
  finishedAt: string | null;
};

export type Status = {
  state: "INACTIVO" | "EJECUTANDO" | "PAUSADO" | "CANCELADO" | "FINALIZADO" | "ERROR";
  analysisId: string | null;
  stats: Stats;
  currentPath: string;
  options: Options;
};

export type FileRow = {
  id: number;
  path: string;
  name: string;
  extension: string;
  size: number;
  detected_format: string;
  detected_kind: string;
  mime: string | null;
  validation: string;
  mismatch: number;
  no_extension: number;
  hidden: number | null;
  origin: string;
  mtime: string | null;
  ctime: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
  sha256: string | null;
};

export type Query = {
  analysisId: string | null;
  kind?: string;
  format?: string;
  origin?: string;
  validation?: string;
  onlyMismatch?: boolean;
  onlyNoExtension?: boolean;
  onlyHidden?: boolean;
  minSize?: number | undefined;
  maxSize?: number | undefined;
  from?: string | undefined;
  to?: string | undefined;
  text?: string;
  sort?: string;
  desc?: boolean;
  limit?: number;
  offset?: number;
};

export type AppInfo = {
  appName: string;
  appVersion: string;
  engineVersion: string;
  notImplemented: string[];
  dataDir: string;
  sqlite?: boolean;
  system?: {
    platform: string;
    hostname: string;
    arch: string;
    release: string;
    cpus: number;
  };
};

export type StartParams = {
  caseRef: string;
  evidenceRef: string;
  analyst: string;
  notes: string;
  locations: { path: string; kind: string }[];
  options: Options;
};

export type FileDetail = FileRow & {
  directory: string;
  container: string;
  signature_hex: string | null;
  signature_offset: number | null;
  validation_detail: string | null;
  reason: string | null;
  atime: string | null;
  attrs_available: number | boolean | null;
  system: number | boolean | null;
  read_only: number | boolean | null;
  sha1: string | null;
  md5: string | null;
  hashed_at: string | null;
  metadata_json: string | null;
  duplicates: { id: number; path: string }[];
  ads: {
    stream_name: string;
    size: number;
    detected_format: string | null;
    detected_kind: string | null;
    mime: string | null;
    signature_hex: string | null;
    sha256: string | null;
    zone_id: string | null;
    zone_url: string | null;
    text_preview: string | null;
  }[];
};

export type SummaryRow = { f?: string | null; k?: string | null; c: number; s: number };
export type SummaryData = {
  analysis: {
    id: string;
    state: string;
    mode: string;
    stats: Stats;
    options: Options;
    started_at: string | null;
    finished_at: string | null;
    integrity_hash: string | null;
  };
  case: Record<string, string | number | null>;
  locations: { path: string; kind: string }[];
  byFormat: SummaryRow[];
  byOrigin: { o: string; c: number }[];
  byValidation: { v: string; c: number }[];
  duplicates: { sha256: string; c: number }[];
  reports: { id: number; format: string; path: string; sha256: string; created_at: string }[];
};

export type LogRow = { at: string; event: string; detail: string };
export type ErrorRow = { path: string | null; type: string; message: string; at: string };
export type ReportResult = { format: string; path: string; sha256: string; size: number };
export type ReportGenerationResult =
  | { demo: true; canceled: false; results: [] }
  | { demo?: false; canceled: true; results?: never }
  | { demo?: false; canceled: false; outDir: string; results: ReportResult[] };

declare global {
  interface Window {
    forense?: Bridge;
  }
}

export type HistoryRow = {
  id: string;
  started_at: string;
  finished_at: string | null;
  state: string;
  mode: string;
  case_ref: string;
  evidence_ref: string;
  analyst: string;
  stats: Stats;
};

type Bridge = {
  isDesktop: boolean;
  info(): Promise<AppInfo>;
  pickFolder(): Promise<string[]>;
  listDrives(): Promise<{ path: string; kind: string }[]>;
  start(params: StartParams): Promise<{ analysisId: string }>;
  pause(): Promise<Status>;
  resume(): Promise<Status>;
  cancel(): Promise<Status>;
  status(): Promise<Status>;
  resumeAnalysis(id: string): Promise<{ analysisId: string }>;
  queryFiles(q: Query): Promise<{ rows: FileRow[]; total: number; limit: number; offset: number }>;
  fileDetail(id: number): Promise<FileDetail | null>;
  thumbnail(id: number): Promise<string | null>;
  summary(analysisId: string): Promise<SummaryData | null>;
  history(): Promise<HistoryRow[]>;
  logs(analysisId: string): Promise<LogRow[]>;
  errors(analysisId: string): Promise<ErrorRow[]>;
  getSettings(): Promise<Options>;
  saveSettings(v: Options): Promise<Options>;
  generateReports(p: {
    analysisId: string;
    formats: string[];
    outDir?: string;
  }): Promise<ReportGenerationResult>;
  revealPath(p: string): Promise<boolean>;
  openPath(p: string): Promise<{ ok: boolean; message: string }>;
  onProgress(cb: (s: Status) => void): () => void;
};

export const NOT_IMPLEMENTED = [
  "ALTERNATE DATA STREAMS (ADS)",
  "HASHES PERCEPTUALES / SIMILITUD VISUAL",
  "RECUPERACIÓN DE ESPACIO NO ASIGNADO",
  "COMPARACIÓN ENTRE ANÁLISIS",
  "FIRMA DIGITAL DE INFORMES",
  "PAQUETE DE ANÁLISIS",
];

/* --------------------------- MODO DEMOSTRACIÓN --------------------------- */

const FORMATS = ["JPEG", "PNG", "MP4", "AVI", "GIF89a", "WEBP", "MOV", "HEIC", "MKV"];
const ORIGINS = ["ORIGINAL", "CACHE", "MINIATURA", "ARTEFACTO"];
const VALIDATIONS = ["VALIDO", "PARCIALMENTE_VALIDO", "POSIBLEMENTE_CORRUPTO", "NO_VALIDABLE"];

function demoRows(n: number): FileRow[] {
  const out: FileRow[] = [];
  for (let i = 1; i <= n; i++) {
    const f = FORMATS[i % FORMATS.length]!;
    const kind = ["MP4", "AVI", "MOV", "MKV"].includes(f) ? "video" : "image";
    const mismatch = i % 11 === 0;
    const noExt = i % 17 === 0;
    out.push({
      id: i,
      path: `C:\\Usuarios\\demo\\Imágenes\\archivo_${String(i).padStart(4, "0")}${noExt ? "" : "." + (mismatch ? "tmp" : f.toLowerCase().slice(0, 3))}`,
      name: `archivo_${String(i).padStart(4, "0")}${noExt ? "" : "." + (mismatch ? "tmp" : f.toLowerCase().slice(0, 3))}`,
      extension: noExt ? "" : mismatch ? "tmp" : f.toLowerCase().slice(0, 3),
      size: 20000 + i * 9137,
      detected_format: f,
      detected_kind: kind,
      mime: kind === "image" ? "image/" + f.toLowerCase() : "video/" + f.toLowerCase(),
      validation: VALIDATIONS[i % VALIDATIONS.length]!,
      mismatch: mismatch ? 1 : 0,
      no_extension: noExt ? 1 : 0,
      hidden: i % 9 === 0 ? 1 : 0,
      origin: ORIGINS[i % ORIGINS.length]!,
      mtime: new Date(Date.now() - i * 86400000).toISOString(),
      ctime: new Date(Date.now() - i * 96400000).toISOString(),
      width: kind === "image" ? 1920 : 1280,
      height: kind === "image" ? 1080 : 720,
      duration: kind === "video" ? 30 + (i % 120) : null,
      sha256: "demo".padEnd(8, "0") + String(i).padStart(56, "0"),
    });
  }
  return out;
}

function demoBridge(): Bridge {
  const all = demoRows(240);
  let status: Status = {
    state: "INACTIVO",
    analysisId: null,
    stats: {
      directories: 0,
      filesSeen: 0,
      filesProcessed: 0,
      filesAnalyzed: 0,
      images: 0,
      videos: 0,
      audio: 0,
      others: 0,
      mismatch: 0,
      noExtension: 0,
      hidden: 0,
      caches: 0,
      thumbnails: 0,
      duplicates: 0,
      errors: 0,
      bytes: 0,
      startedAt: null,
      finishedAt: null,
    },
    currentPath: "",
    options: DEFAULT_OPTIONS,
  };
  const listeners = new Set<(s: Status) => void>();
  let timer: ReturnType<typeof setInterval> | null = null;
  const push = () => listeners.forEach((l) => l({ ...status, stats: { ...status.stats } }));

  const tickStart = () => {
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      if (status.state !== "EJECUTANDO") return;
      const s = status.stats;
      s.directories += 3;
      s.filesSeen = all.length;
      const add = Math.min(12, all.length - s.filesProcessed);
      s.filesProcessed += add;
      s.filesAnalyzed += add;
      s.images += Math.round(add * 0.7);
      s.videos += add - Math.round(add * 0.7);
      s.mismatch += Math.random() < 0.2 ? 1 : 0;
      s.hidden += Math.random() < 0.15 ? 1 : 0;
      s.bytes += add * 220000;
      status.currentPath = all[Math.min(s.filesProcessed, all.length - 1)]?.path ?? "";
      if (s.filesProcessed >= all.length) {
        status.state = "FINALIZADO";
        s.finishedAt = new Date().toISOString();
        s.duplicates = 6;
        status.currentPath = "";
      }
      push();
    }, 300);
  };

  return {
    isDesktop: false,
    async info() {
      return {
        appName: "OpenMedia Forensics",
        appVersion: "1.0.0",
        engineVersion: "1.0.0",
        notImplemented: NOT_IMPLEMENTED,
        dataDir: "(modo demostración)",
        system: {
          platform: "demo",
          hostname: "PREVISUALIZACIÓN",
          arch: "-",
          release: "-",
          cpus: 0,
        },
      };
    },
    async pickFolder() {
      return ["C:\\Usuarios\\demo\\Imágenes"];
    },
    async listDrives() {
      return [
        { path: "C:\\", kind: "UNIDAD" },
        { path: "D:\\", kind: "UNIDAD" },
      ];
    },
    async start(params) {
      status = {
        ...status,
        state: "EJECUTANDO",
        analysisId: "DEMO-" + Date.now(),
        options: { ...DEFAULT_OPTIONS, ...(params?.options || {}) },
        stats: {
          ...status.stats,
          filesAnalyzed: 0,
          filesProcessed: 0,
          filesSeen: 0,
          images: 0,
          videos: 0,
          directories: 0,
          bytes: 0,
          startedAt: new Date().toISOString(),
          finishedAt: null,
        },
      };
      tickStart();
      push();
      return { analysisId: status.analysisId! };
    },
    async pause() {
      if (status.state === "EJECUTANDO") status.state = "PAUSADO";
      push();
      return status;
    },
    async resume() {
      if (status.state === "PAUSADO") status.state = "EJECUTANDO";
      push();
      return status;
    },
    async cancel() {
      status.state = "CANCELADO";
      push();
      return status;
    },
    async status() {
      return status;
    },
    async resumeAnalysis() {
      status.state = "EJECUTANDO";
      tickStart();
      push();
      return { analysisId: status.analysisId || "DEMO" };
    },
    async queryFiles(q) {
      let rows = all.slice(
        0,
        Math.max(status.stats.filesAnalyzed, status.state === "INACTIVO" ? 0 : 0) || all.length,
      );
      if (q.kind && q.kind !== "todos") rows = rows.filter((r) => r.detected_kind === q.kind);
      if (q.format) rows = rows.filter((r) => r.detected_format === q.format);
      if (q.origin && q.origin !== "todos") rows = rows.filter((r) => r.origin === q.origin);
      if (q.validation && q.validation !== "todos")
        rows = rows.filter((r) => r.validation === q.validation);
      if (q.onlyMismatch) rows = rows.filter((r) => r.mismatch);
      if (q.onlyNoExtension) rows = rows.filter((r) => r.no_extension);
      if (q.onlyHidden) rows = rows.filter((r) => r.hidden);
      if (q.text) {
        const t = q.text.toLowerCase();
        rows = rows.filter(
          (r) =>
            r.path.toLowerCase().includes(t) ||
            (r.sha256 || "").includes(t) ||
            r.detected_format.toLowerCase().includes(t),
        );
      }
      const total = rows.length;
      const offset = q.offset || 0;
      const limit = q.limit || 60;
      return { rows: rows.slice(offset, offset + limit), total, limit, offset };
    },
    async fileDetail(id) {
      const r = all.find((x) => x.id === id);

      return r
        ? {
            ...r,
            directory: r.path.split("\\").slice(0, -1).join("\\"),
            container: "DEMOSTRACIÓN",
            signature_hex: null,
            signature_offset: null,
            validation_detail: "Datos de demostración; no proceden de un análisis real.",
            reason: "Registro de demostración generado para previsualizar la interfaz.",
            atime: null,
            attrs_available: null,
            system: null,
            read_only: null,
            sha1: null,
            md5: null,
            hashed_at: null,
            metadata_json: JSON.stringify({
              nota: "Metadatos ficticios de demostración",
              width: r.width,
              height: r.height,
            }),
            duplicates: [],
            ads: [],
          }
        : null;
    },
    async thumbnail() {
      return null;
    },
    async summary(analysisId) {
      return {
        analysis: {
          id: analysisId,
          state: status.state,
          mode: status.options.mode,
          stats: status.stats,
          options: status.options,
          started_at: status.stats.startedAt,
          finished_at: status.stats.finishedAt,
          integrity_hash: "(demostración)",
        },
        case: { case_ref: "DEMO", evidence_ref: "DEMO", analyst: "—" },
        locations: [{ path: "C:\\Usuarios\\demo", kind: "CARPETA" }],
        byFormat: FORMATS.map((f, i) => ({
          f,
          k: i < 5 ? "image" : "video",
          c: 30 - i * 2,
          s: 100000 * (i + 1),
        })),
        byOrigin: ORIGINS.map((o, i) => ({ o, c: 60 - i * 12 })),
        byValidation: VALIDATIONS.map((v, i) => ({ v, c: 50 - i * 8 })),
        duplicates: [],
        reports: [],
      };
    },
    async history() {
      return [];
    },
    async logs() {
      return [
        {
          at: new Date().toISOString(),
          event: "DEMOSTRACIÓN",
          detail: "Registro ficticio de la previsualización.",
        },
      ];
    },
    async errors() {
      return [];
    },
    async getSettings() {
      return DEFAULT_OPTIONS;
    },
    async saveSettings(v) {
      return v;
    },
    async generateReports() {
      return { canceled: false, results: [], demo: true };
    },
    async revealPath() {
      return false;
    },
    async openPath() {
      return {
        ok: false,
        message: "La apertura de archivos solo está disponible en la aplicación de escritorio.",
      };
    },
    onProgress(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

let cached: Bridge | null = null;

export function api(): Bridge {
  if (cached) return cached;
  const w = typeof window !== "undefined" ? window.forense : null;
  cached = w ? (w as Bridge) : demoBridge();
  return cached;
}

export const isDesktop = () => (typeof window !== "undefined" ? !!window.forense : false);

export function formatBytes(n: number | null | undefined) {
  if (!n && n !== 0) return "—";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${u[i]}`;
}

export function formatDate(s: string | null | undefined) {
  if (!s) return "—";
  try {
    return new Date(s).toLocaleString("es-ES");
  } catch {
    return s;
  }
}
