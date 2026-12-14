"use strict";

/**
 * Capa de base de datos local (SQLite).
 * Se utiliza el módulo nativo `node:sqlite` incluido en el runtime, por lo que
 * la aplicación portable no requiere dependencias externas.
 * Todas las consultas son parametrizadas (protección frente a inyección SQL).
 */

const path = require("path");
const fsSync = require("fs");

let sqlite;
try {
  sqlite = require("node:sqlite");
} catch (e) {
  sqlite = null;
}

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA temp_store = MEMORY;

CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_ref TEXT, evidence_ref TEXT, analyst TEXT, notes TEXT, created_at TEXT
);

CREATE TABLE IF NOT EXISTS analyses (
  id TEXT PRIMARY KEY,
  case_id INTEGER,
  started_at TEXT, finished_at TEXT,
  state TEXT,
  mode TEXT,
  options_json TEXT,
  app_version TEXT, engine_version TEXT,
  system_json TEXT,
  stats_json TEXT,
  integrity_hash TEXT
);

CREATE TABLE IF NOT EXISTS locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  analysis_id TEXT, path TEXT, kind TEXT
);

CREATE TABLE IF NOT EXISTS exclusions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  analysis_id TEXT, path TEXT
);

CREATE TABLE IF NOT EXISTS files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  analysis_id TEXT NOT NULL,
  path TEXT NOT NULL,
  directory TEXT,
  name TEXT,
  extension TEXT,
  size INTEGER,
  declared_type TEXT,
  detected_format TEXT,
  detected_kind TEXT,
  mime TEXT,
  container TEXT,
  signature_hex TEXT,
  signature_offset INTEGER,
  validation TEXT,
  validation_detail TEXT,
  reason TEXT,
  mismatch INTEGER DEFAULT 0,
  no_extension INTEGER DEFAULT 0,
  hidden INTEGER,
  system INTEGER,
  read_only INTEGER,
  archive INTEGER,
  attrs_available INTEGER DEFAULT 0,
  ctime TEXT, mtime TEXT, atime TEXT,
  sha256 TEXT, sha1 TEXT, md5 TEXT, hashed_at TEXT,
  origin TEXT,
  width INTEGER, height INTEGER, duration REAL,
  metadata_json TEXT,
  scanned_at TEXT,
  ads_count INTEGER DEFAULT 0,
  ads_bytes INTEGER DEFAULT 0,
  ads_checked INTEGER DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_files_unique ON files(analysis_id, path);
CREATE INDEX IF NOT EXISTS idx_files_sha ON files(sha256);
CREATE INDEX IF NOT EXISTS idx_files_name ON files(name);
CREATE INDEX IF NOT EXISTS idx_files_ext ON files(extension);
CREATE INDEX IF NOT EXISTS idx_files_kind ON files(analysis_id, detected_kind);
CREATE INDEX IF NOT EXISTS idx_files_mtime ON files(mtime);
CREATE INDEX IF NOT EXISTS idx_files_origin ON files(origin);

/* Flujos alternativos de datos (ADS) observados en NTFS. */
CREATE TABLE IF NOT EXISTS ads_streams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  analysis_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  stream_name TEXT NOT NULL,
  size INTEGER,
  detected_format TEXT,
  detected_kind TEXT,
  mime TEXT,
  signature_hex TEXT,
  sha256 TEXT,
  zone_id TEXT,
  zone_url TEXT,
  text_preview TEXT,
  observed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_ads_analysis ON ads_streams(analysis_id);
CREATE INDEX IF NOT EXISTS idx_ads_path ON ads_streams(analysis_id, file_path);

CREATE TABLE IF NOT EXISTS errors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  analysis_id TEXT, path TEXT, type TEXT, message TEXT, at TEXT
);
CREATE INDEX IF NOT EXISTS idx_errors_analysis ON errors(analysis_id);

CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  analysis_id TEXT, at TEXT, event TEXT, detail TEXT
);
CREATE INDEX IF NOT EXISTS idx_logs_analysis ON logs(analysis_id);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  analysis_id TEXT, format TEXT, path TEXT, sha256 TEXT, created_at TEXT
);

CREATE TABLE IF NOT EXISTS configurations (
  key TEXT PRIMARY KEY, value TEXT
);

CREATE TABLE IF NOT EXISTS profiles (
  name TEXT PRIMARY KEY, options_json TEXT, created_at TEXT
);
`;

class Database {
  constructor(file) {
    if (!sqlite) throw new Error("SQLite no disponible en este runtime (se requiere node:sqlite).");
    fsSync.mkdirSync(path.dirname(file), { recursive: true });
    this.file = file;
    this.db = new sqlite.DatabaseSync(file);
    this.db.exec(SCHEMA);
    this._migrate();
    this._insertFile = this.db.prepare(`
      INSERT OR REPLACE INTO files (analysis_id,path,directory,name,extension,size,declared_type,detected_format,
        detected_kind,mime,container,signature_hex,signature_offset,validation,validation_detail,reason,mismatch,
        no_extension,hidden,system,read_only,archive,attrs_available,ctime,mtime,atime,sha256,sha1,md5,hashed_at,
        origin,width,height,duration,metadata_json,scanned_at,ads_count,ads_bytes,ads_checked)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    this._insertError = this.db.prepare(
      `INSERT INTO errors (analysis_id,path,type,message,at) VALUES (?,?,?,?,?)`,
    );
    this._insertLog = this.db.prepare(
      `INSERT INTO logs (analysis_id,at,event,detail) VALUES (?,?,?,?)`,
    );
    this._insertAds = this.db.prepare(`
      INSERT INTO ads_streams (analysis_id,file_path,stream_name,size,detected_format,detected_kind,mime,signature_hex,sha256,zone_id,zone_url,text_preview,observed_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  }

  /** Añade columnas nuevas a bases de datos creadas por versiones anteriores. */
  _migrate() {
    try {
      const cols = new Set(
        this.db
          .prepare(`PRAGMA table_info(files)`)
          .all()
          .map((c) => c.name),
      );
      const add = [
        ["ads_count", "INTEGER DEFAULT 0"],
        ["ads_bytes", "INTEGER DEFAULT 0"],
        ["ads_checked", "INTEGER DEFAULT 0"],
      ];
      for (const [name, decl] of add) {
        if (!cols.has(name)) this.db.exec(`ALTER TABLE files ADD COLUMN ${name} ${decl}`);
      }
    } catch {
      /* noop */
    }
  }

  exec(sql) {
    this.db.exec(sql);
  }
  run(sql, ...params) {
    return this.db.prepare(sql).run(...params);
  }
  all(sql, ...params) {
    return this.db.prepare(sql).all(...params);
  }
  get(sql, ...params) {
    return this.db.prepare(sql).get(...params);
  }

  transaction(fn) {
    this.db.exec("BEGIN");
    try {
      const r = fn();
      this.db.exec("COMMIT");
      return r;
    } catch (e) {
      try {
        this.db.exec("ROLLBACK");
      } catch {
        /* noop */
      }
      throw e;
    }
  }

  insertFilesBatch(rows) {
    if (!rows.length) return;
    this.transaction(() => {
      for (const r of rows) {
        this._insertFile.run(
          r.analysisId,
          r.path,
          r.directory,
          r.name,
          r.extension,
          r.size,
          r.declaredType,
          r.detectedFormat,
          r.detectedKind,
          r.mime,
          r.container,
          r.signatureHex,
          r.signatureOffset,
          r.validation,
          r.validationDetail,
          r.reason,
          r.mismatch ? 1 : 0,
          r.noExtension ? 1 : 0,
          r.hidden === null ? null : r.hidden ? 1 : 0,
          r.system === null ? null : r.system ? 1 : 0,
          r.readOnly === null ? null : r.readOnly ? 1 : 0,
          r.archive === null ? null : r.archive ? 1 : 0,
          r.attrsAvailable ? 1 : 0,
          r.ctime,
          r.mtime,
          r.atime,
          r.sha256,
          r.sha1,
          r.md5,
          r.hashedAt,
          r.origin,
          r.width ?? null,
          r.height ?? null,
          r.duration ?? null,
          r.metadataJson,
          r.scannedAt,
          r.adsCount ?? 0,
          r.adsBytes ?? 0,
          r.adsChecked ? 1 : 0,
        );
      }
    });
  }

  insertAdsBatch(rows) {
    if (!rows.length) return;
    this.transaction(() => {
      for (const r of rows) {
        this._insertAds.run(
          r.analysisId,
          r.filePath,
          r.streamName,
          r.size ?? 0,
          r.detectedFormat ?? null,
          r.detectedKind ?? null,
          r.mime ?? null,
          r.signatureHex ?? null,
          r.sha256 ?? null,
          r.zoneId ?? null,
          r.zoneUrl ?? null,
          r.textPreview ?? null,
          r.observedAt,
        );
      }
    });
  }

  insertErrorsBatch(rows) {
    if (!rows.length) return;
    this.transaction(() => {
      for (const r of rows) this._insertError.run(r.analysisId, r.path, r.type, r.message, r.at);
    });
  }

  log(analysisId, event, detail) {
    this._insertLog.run(
      analysisId,
      new Date().toISOString(),
      event,
      detail == null ? null : String(detail),
    );
  }

  close() {
    try {
      this.db.close();
    } catch {
      /* noop */
    }
  }
}

module.exports = { Database, sqliteAvailable: !!sqlite };
