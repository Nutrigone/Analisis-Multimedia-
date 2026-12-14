"use strict";

/**
 * Orquestador del análisis: recorrido recursivo, paralelismo controlado,
 * progreso en tiempo real, pausa, reanudación y cancelación.
 * Todas las operaciones son de SOLO LECTURA.
 */

const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const os = require("os");
const crypto = require("crypto");

const { identify } = require("../signatures/index.cjs");
const { hashFile } = require("../hashing/hash.cjs");
const { AttributeProvider } = require("../filesystem/attributes.cjs");
const { AdsProvider, readStreamHeader } = require("../filesystem/ads.cjs");
const { extractMetadata } = require("../metadata/index.cjs");
const { validateStructure } = require("../scanner/validate.cjs");
const { classifyOrigin, buildIdentification, extensionOf } = require("../scanner/classify.cjs");
const { resolveOptions, APP_VERSION, ENGINE_VERSION } = require("../config.cjs");

const HEADER_BYTES = 512;

function nowIso() {
  return new Date().toISOString();
}

function systemInfo() {
  return {
    platform: process.platform,
    release: os.release(),
    arch: process.arch,
    hostname: os.hostname(),
    cpus: os.cpus().length,
    totalMemory: os.totalmem(),
    node: process.versions.node,
    electron: process.versions.electron || null,
  };
}

class Orchestrator {
  /**
   * @param {import('../database/db.cjs').Database} db
   * @param {(event:string, payload:any)=>void} emit
   */
  constructor(db, emit) {
    this.db = db;
    this.emit = emit || (() => {});
    this.state = "INACTIVO"; // INACTIVO|EJECUTANDO|PAUSADO|CANCELADO|FINALIZADO|ERROR
    this.analysisId = null;
    this.cancelRequested = false;
    this.pauseRequested = false;
    this._resumeWaiters = [];
    this.attrs = new AttributeProvider();
    this.ads = new AdsProvider();
    this.stats = this._emptyStats();
    this.options = resolveOptions({});
    this.currentPath = "";
    this._buffer = [];
    this._errBuffer = [];
    this._adsBuffer = [];
    this._lastTick = 0;
  }

  _emptyStats() {
    return {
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
      adsFiles: 0,
      adsStreams: 0,
      errors: 0,
      bytes: 0,
      startedAt: null,
      finishedAt: null,
    };
  }

  /* ------------------------- control ------------------------- */

  pause() {
    if (this.state !== "EJECUTANDO") return this.status();
    this.pauseRequested = true;
    return this.status();
  }

  resume() {
    if (this.state !== "PAUSADO") return this.status();
    this.pauseRequested = false;
    this.state = "EJECUTANDO";
    this._log("REANUDADO", "El analista ha reanudado el análisis.");
    const waiters = this._resumeWaiters;
    this._resumeWaiters = [];
    waiters.forEach((w) => w());
    this._tick(true);
    return this.status();
  }

  cancel() {
    if (this.state !== "EJECUTANDO" && this.state !== "PAUSADO") return this.status();
    this.cancelRequested = true;
    this.pauseRequested = false;
    const waiters = this._resumeWaiters;
    this._resumeWaiters = [];
    waiters.forEach((w) => w());
    return this.status();
  }

  status() {
    return {
      state: this.state,
      analysisId: this.analysisId,
      stats: this.stats,
      currentPath: this.currentPath,
      options: this.options,
    };
  }

  async _gate() {
    if (this.pauseRequested && !this.cancelRequested) {
      if (this.state !== "PAUSADO") {
        this.state = "PAUSADO";
        this._log("PAUSADO", "El analista ha pausado el análisis.");
        this._tick(true);
      }
      await new Promise((r) => this._resumeWaiters.push(r));
    }
  }

  _tick(force) {
    const t = Date.now();
    if (!force && t - this._lastTick < 250) return;
    this._lastTick = t;
    this.emit("progress", this.status());
  }

  _log(event, detail) {
    try {
      if (this.analysisId) this.db.log(this.analysisId, event, detail);
    } catch {
      /* noop */
    }
  }

  /* ------------------------- ejecución ------------------------- */

  /**
   * @param {{caseRef?:string,evidenceRef?:string,analyst?:string,notes?:string,
   *          locations:{path:string,kind?:string}[], options?:object}} params
   */
  async start(params) {
    if (this.state === "EJECUTANDO" || this.state === "PAUSADO")
      throw new Error("Ya hay un análisis en curso.");
    const options = resolveOptions(params.options);
    // A previous failed run may have retained uncommitted batches in memory.
    // They belong to that failed analysis and must never leak into a new one.
    this._buffer = [];
    this._errBuffer = [];
    this._adsBuffer = [];
    const analysisId = crypto.randomUUID();

    this.db.run(
      `INSERT INTO cases (case_ref, evidence_ref, analyst, notes, created_at) VALUES (?,?,?,?,?)`,
      params.caseRef || "",
      params.evidenceRef || "",
      params.analyst || "",
      params.notes || "",
      nowIso(),
    );
    const caseRow = this.db.get(`SELECT id FROM cases ORDER BY id DESC LIMIT 1`);

    this.db.run(
      `INSERT INTO analyses (id,case_id,started_at,state,mode,options_json,app_version,engine_version,system_json,stats_json)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      analysisId,
      caseRow.id,
      nowIso(),
      "EJECUTANDO",
      options.mode,
      JSON.stringify(options),
      APP_VERSION,
      ENGINE_VERSION,
      JSON.stringify(systemInfo()),
      JSON.stringify(this._emptyStats()),
    );
    for (const loc of params.locations) {
      this.db.run(
        `INSERT INTO locations (analysis_id,path,kind) VALUES (?,?,?)`,
        analysisId,
        loc.path,
        loc.kind || "CARPETA",
      );
    }
    for (const ex of options.exclusions || []) {
      this.db.run(`INSERT INTO exclusions (analysis_id,path) VALUES (?,?)`, analysisId, ex);
    }

    this.analysisId = analysisId;
    this.options = options;
    this.stats = this._emptyStats();
    this.stats.startedAt = nowIso();
    this.cancelRequested = false;
    this.pauseRequested = false;
    this.state = "EJECUTANDO";
    this._log(
      "INICIO",
      `Modo ${options.mode}. Ubicaciones: ${params.locations.map((l) => l.path).join(" | ")}. ` +
        `Palabra clave: ${options.keyword ? String(options.keyword) : "(sin filtro; se examina todo)"}`,
    );
    this._tick(true);

    this._run(
      params.locations.map((l) => l.path),
      options,
      new Set(),
    ).catch((e) => this._failRun(e));

    return { analysisId };
  }

  /** Reanuda un análisis interrumpido saltando los archivos ya registrados. */
  async resumeAnalysis(analysisId) {
    if (this.state === "EJECUTANDO" || this.state === "PAUSADO")
      throw new Error("Ya hay un análisis en curso.");
    const row = this.db.get(`SELECT * FROM analyses WHERE id = ?`, analysisId);
    if (!row) throw new Error("Análisis no encontrado.");
    const options = resolveOptions(JSON.parse(row.options_json || "{}"));
    const locations = this.db
      .all(`SELECT path FROM locations WHERE analysis_id = ?`, analysisId)
      .map((r) => r.path);
    const done = new Set(
      this.db.all(`SELECT path FROM files WHERE analysis_id = ?`, analysisId).map((r) => r.path),
    );

    this.analysisId = analysisId;
    this.options = options;
    this.stats = { ...this._emptyStats(), ...JSON.parse(row.stats_json || "{}") };
    this.stats.filesSeen = 0;
    this.stats.filesProcessed = 0;
    this.cancelRequested = false;
    this.pauseRequested = false;
    this.state = "EJECUTANDO";
    this.db.run(`UPDATE analyses SET state = ? WHERE id = ?`, "EJECUTANDO", analysisId);
    this._log("REANUDACION", `Se reanuda el análisis. Archivos ya registrados: ${done.size}.`);
    this._tick(true);

    this._run(locations, options, done).catch((e) => this._failRun(e));
    return { analysisId };
  }

  _failRun(error) {
    const message = error instanceof Error ? error.message : String(error);
    this.cancelRequested = true;
    this.pauseRequested = false;
    const waiters = this._resumeWaiters;
    this._resumeWaiters = [];
    waiters.forEach((resolve) => resolve());

    this.state = "ERROR";
    this.currentPath = "";
    this.stats.finishedAt = nowIso();
    this.stats.errors++;
    this._errBuffer.push({
      analysisId: this.analysisId,
      path: "(análisis)",
      type: "ERROR_EJECUCION",
      message,
      at: this.stats.finishedAt,
    });
    try {
      this._flush(true);
    } catch {
      // Preserve the remaining in-memory batches; the DB may still be unavailable.
    }

    // Persist an explicit failure state. Never reuse FINALIZADO or retain a
    // manifest digest when the run did not complete successfully.
    try {
      this.db.run(
        `UPDATE analyses SET finished_at=?, state=?, stats_json=?, integrity_hash=NULL WHERE id=?`,
        this.stats.finishedAt,
        "ERROR",
        JSON.stringify(this.stats),
        this.analysisId,
      );
    } catch {
      // The database itself may be the source of the failure; keep ERROR in memory.
    }
    this._log("ERROR", message);
    try {
      this.attrs.dispose();
    } catch {
      /* noop */
    }
    try {
      this.ads.dispose();
    } catch {
      /* noop */
    }
    this._tick(true);
    this.emit("finished", this.status());
  }

  async _run(roots, options, alreadyDone) {
    const concurrency =
      options.threads && options.threads > 0
        ? options.threads
        : Math.max(2, Math.min(8, os.cpus().length));
    const queue = [];
    let queueDone = false;

    const excluded = (p) =>
      (options.exclusions || []).some(
        (ex) => ex && p.toLowerCase().startsWith(String(ex).toLowerCase()),
      );

    // Filtro por palabra clave sobre la ruta completa. Vacío = se examina todo.
    const keywords = String(options.keyword || "")
      .split(/[,;\n]+/)
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    const matchesKeyword = (p) =>
      !keywords.length || keywords.some((k) => p.toLowerCase().includes(k));

    const walk = async (dir) => {
      if (this.cancelRequested) return;
      await this._gate();
      let entries;
      try {
        entries = await fsp.readdir(dir, { withFileTypes: true });
      } catch (e) {
        this._pushError(dir, "ACCESO_DENEGADO", e.message);
        return;
      }
      this.stats.directories++;
      for (const ent of entries) {
        if (this.cancelRequested) return;
        const full = path.join(dir, ent.name);
        if (excluded(full)) continue;
        if (ent.isSymbolicLink()) continue;
        if (ent.isDirectory()) {
          await walk(full);
        } else if (ent.isFile()) {
          if (!matchesKeyword(full)) continue;
          this.stats.filesSeen++;
          if (alreadyDone.has(full)) {
            this.stats.filesProcessed++;
            continue;
          }
          queue.push(full);
          while (queue.length > 5000 && !this.cancelRequested)
            await new Promise((r) => setTimeout(r, 20));
        }
      }
    };

    const worker = async () => {
      while (!this.cancelRequested) {
        await this._gate();
        const file = queue.shift();
        if (file === undefined) {
          if (queueDone) break;
          await new Promise((r) => setTimeout(r, 25));
          continue;
        }
        try {
          await this._processFile(file, options);
          this.stats.filesProcessed++;
        } catch (error) {
          this.cancelRequested = true;
          this.pauseRequested = false;
          const waiters = this._resumeWaiters;
          this._resumeWaiters = [];
          waiters.forEach((resolve) => resolve());
          throw error;
        } finally {
          this._tick();
        }
      }
    };

    const walker = (async () => {
      try {
        for (const root of roots) {
          if (this.cancelRequested) break;
          try {
            const st = await fsp.stat(root);
            if (st.isDirectory()) await walk(root);
            else if (matchesKeyword(root)) {
              this.stats.filesSeen++;
              if (alreadyDone.has(root)) this.stats.filesProcessed++;
              else queue.push(root);
            }
          } catch (e) {
            this._pushError(root, "UBICACION_NO_DISPONIBLE", e.message);
          }
        }
      } finally {
        queueDone = true;
      }
    })();

    const workers = Array.from({ length: concurrency }, () => worker());
    const settled = await Promise.allSettled([walker, ...workers]);
    const failedTask = settled.find((result) => result.status === "rejected");
    if (failedTask) throw failedTask.reason;

    this._flush(true);
    if (options.duplicates) this._computeDuplicates();

    this.stats.finishedAt = nowIso();
    const finalState = this.cancelRequested ? "CANCELADO" : "FINALIZADO";
    if (finalState === "FINALIZADO" && this.stats.filesProcessed !== this.stats.filesSeen) {
      throw new Error(
        `Recuento inconsistente: ${this.stats.filesProcessed} procesados de ${this.stats.filesSeen} encontrados.`,
      );
    }
    this.state = finalState;
    this.currentPath = "";
    // This is a digest of the persisted analysis-record manifest, not a
    // cryptographic proof of every source file. Files without a stored SHA-256
    // remain explicitly unverified at content level.
    const manifestRows = this.db.all(
      `SELECT path,size,sha256,sha1,md5,detected_format,detected_kind,validation,
              validation_detail,mismatch,no_extension,mtime,ctime,scanned_at,
              ads_count,ads_bytes,ads_checked
       FROM files WHERE analysis_id = ? ORDER BY path`,
      this.analysisId,
    );
    const manifest = {
      version: 2,
      analysisId: this.analysisId,
      options,
      stats: this.stats,
      records: manifestRows,
    };
    const integrity = crypto
      .createHash("sha256")
      .update("OPENMEDIA-RECORD-MANIFEST-V2\\0", "utf8")
      .update(JSON.stringify(manifest), "utf8")
      .digest("hex");
    this.db.run(
      `UPDATE analyses SET finished_at=?, state=?, stats_json=?, integrity_hash=? WHERE id=?`,
      this.stats.finishedAt,
      finalState,
      JSON.stringify(this.stats),
      integrity,
      this.analysisId,
    );
    this._log(
      finalState,
      `Archivos analizados: ${this.stats.filesAnalyzed}. Errores: ${this.stats.errors}. ` +
        (options.ads
          ? this.ads.available
            ? `Archivos con flujos alternativos (ADS): ${this.stats.adsFiles} (${this.stats.adsStreams} flujos).`
            : "Comprobación de ADS NO DISPONIBLE en este sistema (requiere Windows/NTFS)."
          : "Comprobación de ADS desactivada por el analista."),
    );
    this.attrs.dispose();
    this.ads.dispose();
    this._tick(true);
    this.emit("finished", this.status());
  }

  _pushError(p, type, message) {
    this.stats.errors++;
    this._errBuffer.push({ analysisId: this.analysisId, path: p, type, message, at: nowIso() });
    if (this._errBuffer.length >= 100) this._flush();
  }

  _flush(force) {
    const flushBatch = (buffer, insert, threshold) => {
      if (!(buffer.length >= threshold || (force && buffer.length))) return;
      const rows = buffer.slice();
      // Keep rows in memory until SQLite confirms the whole transaction.
      insert(rows);
      buffer.splice(0, rows.length);
    };

    flushBatch(this._buffer, (rows) => this.db.insertFilesBatch(rows), 200);
    flushBatch(this._adsBuffer, (rows) => this.db.insertAdsBatch(rows), 200);
    flushBatch(this._errBuffer, (rows) => this.db.insertErrorsBatch(rows), 100);
  }

  /**
   * Identifica el contenido de cada flujo alternativo leyendo su cabecera.
   * No modifica el archivo ni sus atributos.
   */
  async _inspectStreams(filePath, streams, options) {
    for (const s of streams) {
      try {
        const header = await readStreamHeader(filePath, s.stream, s.size);
        if (!header.length) continue;
        s.signatureHex = header.slice(0, 8).toString("hex");
        const det = identify(header);
        if (det) {
          s.detectedFormat = det.format;
          s.detectedKind = det.kind;
          s.mime = det.mime;
        } else {
          s.detectedFormat = "DESCONOCIDO";
          s.detectedKind = "desconocido";
        }

        /* Zone.Identifier: marca de procedencia que Windows escribe al
           descargar un archivo. Se transcribe literalmente, sin interpretar. */
        if (/^zone\.identifier$/i.test(s.stream)) {
          s.detectedFormat = "ZONE.IDENTIFIER";
          s.detectedKind = "procedencia";
          const txt = header.toString("utf8").replace(/\u0000/g, "");
          s.textPreview = txt.trim().slice(0, 1000);
          const zid = txt.match(/ZoneId\s*=\s*(\d+)/i);
          const url = txt.match(/(?:HostUrl|ReferrerUrl)\s*=\s*(\S+)/i);
          if (zid) s.zoneId = zid[1];
          if (url) s.zoneUrl = url[1];
        }

        if (options.sha256 && s.size > 0 && s.size <= 64 * 1024 * 1024) {
          const h = await hashFile(`${filePath}:${s.stream}`, ["sha256"]);
          s.sha256 = h.sha256;
        }
      } catch (e) {
        this._pushError(`${filePath}:${s.stream}`, "ADS_LECTURA", e.message);
      }
    }
  }

  async _processFile(filePath, options) {
    this.currentPath = filePath;
    let st;
    try {
      st = await fsp.stat(filePath);
    } catch (e) {
      this._pushError(filePath, "SIN_ACCESO", e.message);
      this._tick();
      return;
    }

    let header = Buffer.alloc(0);
    try {
      const fd = await fsp.open(filePath, "r");
      const buf = Buffer.alloc(Math.min(HEADER_BYTES, st.size || HEADER_BYTES));
      const r = await fd.read(buf, 0, buf.length, 0);
      header = buf.slice(0, r.bytesRead);
      await fd.close();
    } catch (e) {
      this._pushError(filePath, "LECTURA_CABECERA", e.message);
      this._tick();
      return;
    }

    const detected = options.signatures ? identify(header) : null;
    const ext = extensionOf(filePath);
    const ident = buildIdentification(filePath, detected, ext);
    const kind = detected ? detected.kind : null;

    /* Flujos alternativos de datos (ADS). Comprobación de solo lectura.
       null = NO DETERMINABLE (sistema no NTFS o PowerShell no disponible). */
    let adsList = null;
    if (options.ads) {
      try {
        adsList = await this.ads.fileStreams(filePath);
      } catch (e) {
        adsList = null;
        this._pushError(filePath, "ADS", e.message);
      }
      if (adsList && adsList.length) await this._inspectStreams(filePath, adsList, options);
    }
    const adsCount = adsList ? adsList.length : 0;

    const wantImage = options.images && kind === "image";
    const wantVideo = options.videos && kind === "video";
    const relevant =
      wantImage ||
      wantVideo ||
      kind === "audio" ||
      adsCount > 0 ||
      (options.mismatch && ident.mismatch) ||
      (options.noExtension && !ext && !!detected);

    if (!relevant) {
      this._tick();
      return;
    }

    const originInfo = classifyOrigin(filePath);
    if (
      !adsCount &&
      !options.caches &&
      (originInfo.origin === "CACHE" || originInfo.origin === "ARTEFACTO")
    ) {
      this._tick();
      return;
    }
    if (!adsCount && !options.thumbnails && originInfo.origin === "MINIATURA") {
      this._tick();
      return;
    }

    let attributes = null;
    if (options.hidden) {
      try {
        attributes = await this.attrs.fileAttributes(filePath);
      } catch {
        attributes = null;
      }
    }

    let validation = { state: "NO_VALIDABLE", detail: "Validación estructural desactivada." };
    if (options.mode === "COMPLETO")
      validation = await validateStructure(filePath, detected, st.size);

    let meta = null;
    if (options.metadata && detected) {
      try {
        meta = await extractMetadata(filePath, detected, st.size);
      } catch (e) {
        this._pushError(filePath, "METADATOS", e.message);
      }
    }

    const algos = [];
    if (options.sha256) algos.push("sha256");
    if (options.sha1) algos.push("sha1");
    if (options.md5) algos.push("md5");
    let hashes = {};
    const sizeLimit = options.maxFileHashSize || 0;
    if (algos.length && (!sizeLimit || st.size <= sizeLimit)) {
      try {
        hashes = await hashFile(filePath, algos);
      } catch (e) {
        this._pushError(filePath, "HASH", e.message);
      }
    }

    const row = {
      analysisId: this.analysisId,
      path: filePath,
      directory: path.dirname(filePath),
      name: path.basename(filePath),
      extension: ext,
      size: st.size,
      declaredType: ext ? "." + ext : "(sin extensión)",
      detectedFormat: detected ? detected.format : "DESCONOCIDO",
      detectedKind: kind || "desconocido",
      mime: detected ? detected.mime : null,
      container: detected ? detected.container || null : null,
      signatureHex: detected ? detected.signatureHex : header.slice(0, 8).toString("hex"),
      signatureOffset: detected ? detected.offset : 0,
      validation: validation.state,
      validationDetail: validation.detail,
      reason: ident.reason + " " + originInfo.detail,
      mismatch: ident.mismatch,
      noExtension: ident.noExtension,
      hidden: attributes ? attributes.hidden : null,
      system: attributes ? attributes.system : null,
      readOnly: attributes ? attributes.readOnly : null,
      archive: attributes ? attributes.archive : null,
      attrsAvailable: !!attributes,
      ctime: st.birthtime ? st.birthtime.toISOString() : null,
      mtime: st.mtime ? st.mtime.toISOString() : null,
      atime: st.atime ? st.atime.toISOString() : null,
      sha256: hashes.sha256 || null,
      sha1: hashes.sha1 || null,
      md5: hashes.md5 || null,
      hashedAt: hashes.computedAt || null,
      origin: originInfo.origin,
      width: meta && meta.width ? meta.width : null,
      height: meta && meta.height ? meta.height : null,
      duration: meta && meta.duration ? meta.duration : null,
      metadataJson: meta ? JSON.stringify(meta) : null,
      scannedAt: nowIso(),
      adsCount,
      adsBytes: adsCount ? adsList.reduce((a, s) => a + (Number(s.size) || 0), 0) : 0,
      adsChecked: adsList !== null,
    };

    this._buffer.push(row);
    if (adsCount) {
      const at = nowIso();
      for (const s of adsList) {
        this._adsBuffer.push({
          analysisId: this.analysisId,
          filePath,
          streamName: s.stream,
          size: s.size,
          detectedFormat: s.detectedFormat || null,
          detectedKind: s.detectedKind || null,
          mime: s.mime || null,
          signatureHex: s.signatureHex || null,
          sha256: s.sha256 || null,
          zoneId: s.zoneId || null,
          zoneUrl: s.zoneUrl || null,
          textPreview: s.textPreview || null,
          observedAt: at,
        });
      }
      this.stats.adsFiles++;
      this.stats.adsStreams += adsCount;
    }
    this.stats.filesAnalyzed++;
    this.stats.bytes += st.size;
    if (kind === "image") this.stats.images++;
    else if (kind === "video") this.stats.videos++;
    else if (kind === "audio") this.stats.audio++;
    else this.stats.others++;
    if (row.mismatch) this.stats.mismatch++;
    if (row.noExtension) this.stats.noExtension++;
    if (row.hidden) this.stats.hidden++;
    if (row.origin === "CACHE" || row.origin === "ARTEFACTO") this.stats.caches++;
    if (row.origin === "MINIATURA") this.stats.thumbnails++;

    this._flush();
    this._tick();
  }

  _computeDuplicates() {
    const rows = this.db.all(
      `SELECT sha256, COUNT(*) c FROM files WHERE analysis_id = ? AND sha256 IS NOT NULL GROUP BY sha256 HAVING c > 1`,
      this.analysisId,
    );
    this.stats.duplicates = rows.reduce((a, r) => a + r.c, 0);
  }
}

module.exports = { Orchestrator, systemInfo };
