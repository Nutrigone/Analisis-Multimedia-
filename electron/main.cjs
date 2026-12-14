"use strict";

const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const fsp = fs.promises;
const { fileURLToPath } = require("node:url");

const {
  APP_NAME,
  APP_VERSION,
  ENGINE_VERSION,
  NOT_IMPLEMENTED,
  DEFAULT_OPTIONS,
} = require("./core/config.cjs");
const { Database, sqliteAvailable } = require("./core/database/db.cjs");
const { Orchestrator, systemInfo } = require("./core/scanner/orchestrator.cjs");
const { generateReports } = require("./core/reports/index.cjs");
const { identify } = require("./core/signatures/index.cjs");

let win = null;
let db = null;
let orch = null;

const RENDERER_ENTRY = path.resolve(__dirname, "..", "dist-desktop", "index.html");

/**
 * Accept IPC only from the top-level, trusted local renderer.
 * Electron recommends validating the sender of privileged IPC messages.
 */
function isTrustedIpcSender(event) {
  try {
    if (!win || win.isDestroyed()) return false;
    if (event.sender !== win.webContents) return false;
    const frame = event.senderFrame;
    if (!frame || frame !== win.webContents.mainFrame) return false;
    if (!frame.url || !frame.url.startsWith("file://")) return false;
    return path.resolve(fileURLToPath(frame.url)) === RENDERER_ENTRY;
  } catch {
    return false;
  }
}

function handleIpc(channel, handler) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!isTrustedIpcSender(event)) {
      throw new Error("IPC rechazado: emisor no autorizado.");
    }
    return handler(event, ...args);
  });
}

function dataDir() {
  const base = app.isPackaged ? path.dirname(app.getPath("exe")) : path.join(__dirname, "..");
  return path.join(base, "Datos");
}

function initDb() {
  if (db) return db;
  db = new Database(path.join(dataDir(), "analisis.db"));
  return db;
}

function emit(event, payload) {
  if (win && !win.isDestroyed()) win.webContents.send("analysis:" + event, payload);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: APP_NAME,
    icon: path.join(__dirname, "..", "public", "favicon.ico"),
    backgroundColor: "#0b1220",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: false,
    },
  });
  win.setMenuBarVisibility(false);

  // The application is fully local. Do not allow renderer navigation or popups.
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event, navigationUrl) => {
    try {
      if (path.resolve(fileURLToPath(navigationUrl)) !== RENDERER_ENTRY) event.preventDefault();
    } catch {
      event.preventDefault();
    }
  });
  win.webContents.on("will-attach-webview", (event) => event.preventDefault());

  win.loadFile(RENDERER_ENTRY);
}

app.commandLine.appendSwitch("disable-http-cache");

app.whenReady().then(() => {
  try {
    initDb();
    orch = new Orchestrator(db, emit);
  } catch (e) {
    dialog.showErrorBox(
      APP_NAME,
      "No se ha podido inicializar la base de datos local: " + e.message,
    );
  }
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (db) db.close();
  app.quit();
});

/* ----------------------------- IPC ----------------------------- */

handleIpc("app:info", () => ({
  appName: APP_NAME,
  appVersion: APP_VERSION,
  engineVersion: ENGINE_VERSION,
  notImplemented: NOT_IMPLEMENTED,
  defaults: DEFAULT_OPTIONS,
  dataDir: dataDir(),
  sqlite: sqliteAvailable,
  system: systemInfo(),
}));

handleIpc("dialog:pickFolder", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openDirectory", "multiSelections"] });
  return r.canceled ? [] : r.filePaths;
});

handleIpc("fs:drives", async () => {
  if (process.platform !== "win32") return [{ path: "/", kind: "RAIZ" }];
  const out = [];
  for (const letter of "CDEFGHIJKLMNOPQRSTUVWXYZ") {
    const p = letter + ":\\";
    try {
      await fsp.access(p);
      out.push({ path: p, kind: "UNIDAD" });
    } catch {
      /* no disponible */
    }
  }
  return out;
});

handleIpc("analysis:start", async (_e, params) => orch.start(params));
handleIpc("analysis:pause", () => orch.pause());
handleIpc("analysis:resume", () => orch.resume());
handleIpc("analysis:cancel", () => orch.cancel());
handleIpc("analysis:status", () => orch.status());
handleIpc("analysis:resumeSaved", (_e, id) => orch.resumeAnalysis(id));

handleIpc("data:queryFiles", (_e, q) => {
  q = q || {};
  const where = ["analysis_id = ?"];
  const args = [q.analysisId];
  if (q.kind && q.kind !== "todos") {
    where.push("detected_kind = ?");
    args.push(q.kind);
  }
  if (q.format) {
    where.push("detected_format = ?");
    args.push(q.format);
  }
  if (q.origin && q.origin !== "todos") {
    where.push("origin = ?");
    args.push(q.origin);
  }
  if (q.validation && q.validation !== "todos") {
    where.push("validation = ?");
    args.push(q.validation);
  }
  if (q.onlyMismatch) where.push("mismatch = 1");
  if (q.onlyNoExtension) where.push("no_extension = 1");
  if (q.onlyHidden) where.push("hidden = 1");
  if (q.onlyAds) where.push("ads_count > 0");
  if (q.minSize) {
    where.push("size >= ?");
    args.push(Number(q.minSize));
  }
  if (q.maxSize) {
    where.push("size <= ?");
    args.push(Number(q.maxSize));
  }
  if (q.from) {
    where.push("mtime >= ?");
    args.push(q.from);
  }
  if (q.to) {
    where.push("mtime <= ?");
    args.push(q.to);
  }
  if (q.text) {
    where.push("(path LIKE ? OR name LIKE ? OR sha256 LIKE ? OR detected_format LIKE ?)");
    const like = "%" + q.text + "%";
    args.push(like, like, like, like);
  }
  const sql = `SELECT id,path,name,extension,size,detected_format,detected_kind,mime,validation,mismatch,no_extension,
      hidden,origin,mtime,ctime,width,height,duration,sha256,ads_count,ads_checked FROM files WHERE ${where.join(" AND ")}
      ORDER BY ${["name", "size", "mtime", "path"].includes(q.sort) ? q.sort : "path"} ${q.desc ? "DESC" : "ASC"}
      LIMIT ? OFFSET ?`;
  const limit = Math.min(Number(q.limit) || 200, 1000);
  const offset = Number(q.offset) || 0;
  const rows = db.all(sql, ...args, limit, offset);
  const total = db.get(`SELECT COUNT(*) c FROM files WHERE ${where.join(" AND ")}`, ...args).c;
  return { rows, total, limit, offset };
});

handleIpc("data:fileDetail", (_e, id) => {
  const row = db.get(`SELECT * FROM files WHERE id = ?`, id);
  if (!row) return null;
  const dups = row.sha256
    ? db.all(
        `SELECT id,path FROM files WHERE sha256 = ? AND analysis_id = ? AND id <> ?`,
        row.sha256,
        row.analysis_id,
        id,
      )
    : [];
  const ads = db.all(
    `SELECT stream_name,size,detected_format,detected_kind,mime,signature_hex,sha256,zone_id,zone_url,text_preview
     FROM ads_streams WHERE analysis_id = ? AND file_path = ? ORDER BY stream_name`,
    row.analysis_id,
    row.path,
  );
  return { ...row, duplicates: dups, ads };
});

/** Previsualización en modo lectura (data URL) solo para imágenes reconocidas. */
handleIpc("data:thumbnail", async (_e, id) => {
  const row = db.get(`SELECT path,size,detected_kind,mime FROM files WHERE id = ?`, id);
  if (!row || row.detected_kind !== "image") return null;
  if (row.size > 25 * 1024 * 1024) return null;
  try {
    const buf = await fsp.readFile(row.path);
    const det = identify(buf.slice(0, 512));
    const mime = (det && det.mime) || row.mime || "application/octet-stream";
    if (!mime.startsWith("image/")) return null;
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
});

handleIpc("data:summary", (_e, analysisId) => {
  const a = db.get(`SELECT * FROM analyses WHERE id = ?`, analysisId);
  if (!a) return null;
  const byFormat = db.all(
    `SELECT detected_format f, detected_kind k, COUNT(*) c, SUM(size) s FROM files WHERE analysis_id = ? GROUP BY detected_format ORDER BY c DESC`,
    analysisId,
  );
  const byOrigin = db.all(
    `SELECT origin o, COUNT(*) c FROM files WHERE analysis_id = ? GROUP BY origin`,
    analysisId,
  );
  const byValidation = db.all(
    `SELECT validation v, COUNT(*) c FROM files WHERE analysis_id = ? GROUP BY validation`,
    analysisId,
  );
  const duplicates = db.all(
    `SELECT sha256, COUNT(*) c FROM files WHERE analysis_id = ? AND sha256 IS NOT NULL GROUP BY sha256 HAVING c > 1 ORDER BY c DESC LIMIT 200`,
    analysisId,
  );
  const caseRow = db.get(`SELECT * FROM cases WHERE id = ?`, a.case_id) || {};
  const locations = db.all(`SELECT path,kind FROM locations WHERE analysis_id = ?`, analysisId);
  return {
    analysis: {
      ...a,
      stats: JSON.parse(a.stats_json || "{}"),
      options: JSON.parse(a.options_json || "{}"),
    },
    case: caseRow,
    locations,
    byFormat,
    byOrigin,
    byValidation,
    duplicates,
    reports: db.all(`SELECT * FROM reports WHERE analysis_id = ? ORDER BY id DESC`, analysisId),
  };
});

handleIpc("data:history", () => {
  const rows = db.all(
    `SELECT a.id, a.started_at, a.finished_at, a.state, a.mode, a.stats_json, c.case_ref, c.evidence_ref, c.analyst
     FROM analyses a LEFT JOIN cases c ON c.id = a.case_id ORDER BY a.started_at DESC LIMIT 200`,
  );
  return rows.map((r) => ({ ...r, stats: JSON.parse(r.stats_json || "{}") }));
});

handleIpc("data:logs", (_e, analysisId) =>
  db.all(
    `SELECT at,event,detail FROM logs WHERE analysis_id = ? ORDER BY id DESC LIMIT 1000`,
    analysisId,
  ),
);
handleIpc("data:errors", (_e, analysisId) =>
  db.all(
    `SELECT path,type,message,at FROM errors WHERE analysis_id = ? ORDER BY id DESC LIMIT 1000`,
    analysisId,
  ),
);

handleIpc("config:get", () => {
  const row = db.get(`SELECT value FROM configurations WHERE key = 'defaults'`);
  return row ? JSON.parse(row.value) : DEFAULT_OPTIONS;
});
handleIpc("config:set", (_e, value) => {
  db.run(
    `INSERT INTO configurations (key,value) VALUES ('defaults',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    JSON.stringify(value),
  );
  return value;
});

async function printPdf(html, outFile) {
  const tmp = path.join(dataDir(), "_informe_tmp.html");
  await fsp.writeFile(tmp, html, "utf8");
  const w = new BrowserWindow({
    show: false,
    backgroundColor: "#ffffff",
    webPreferences: { javascript: false, contextIsolation: true, sandbox: true },
  });
  try {
    await w.loadFile(tmp);
    const pdf = await w.webContents.printToPDF({
      printBackground: true,
      landscape: false,
      pageSize: "A4",
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: `<div style="box-sizing:border-box;width:100%;margin:0 13mm;padding:0 0 2mm;border-bottom:1px solid #cbd4dc;color:#5e6c78;font:8px 'Segoe UI',Arial,sans-serif;text-transform:uppercase;letter-spacing:.08em;">${APP_NAME} · Informe técnico</div>`,
      footerTemplate: `<div style="box-sizing:border-box;width:100%;margin:0 13mm;padding:2mm 0 0;border-top:1px solid #cbd4dc;color:#5e6c78;font:8px 'Segoe UI',Arial,sans-serif;display:flex;justify-content:space-between;"><span>Documento técnico verificable</span><span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    const handle = await fsp.open(outFile, "w");
    try {
      await handle.writeFile(pdf);
      await handle.sync();
    } finally {
      await handle.close();
    }
  } finally {
    w.destroy();
    fsp.unlink(tmp).catch(() => {});
  }
}

handleIpc("report:generate", async (_e, params) => {
  let outDir = params.outDir;
  if (!outDir) {
    const r = await dialog.showOpenDialog(win, {
      properties: ["openDirectory", "createDirectory"],
    });
    if (r.canceled) return { canceled: true };
    outDir = r.filePaths[0];
  }
  const results = await generateReports(
    db,
    params.analysisId,
    outDir,
    params.formats || ["html", "csv", "json"],
    printPdf,
  );
  return { canceled: false, results, outDir };
});

handleIpc("shell:reveal", (_e, p) => {
  shell.showItemInFolder(p);
  return true;
});

/** Apertura del archivo con la aplicación asociada del sistema (solo lectura del contenido). */
handleIpc("shell:open", async (_e, p) => {
  const message = await shell.openPath(p);
  return { ok: !message, message: message || "" };
});
