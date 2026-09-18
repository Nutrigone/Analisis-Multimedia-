"use strict";

/**
 * Generación de informes (JSON, CSV, HTML y PDF) con verificación de integridad.
 * Todos los informes se escriben en la carpeta indicada por el analista.
 */

const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const { hashString } = require("../hashing/hash.cjs");
const { APP_NAME, APP_VERSION, ENGINE_VERSION, NOT_IMPLEMENTED } = require("../config.cjs");

function esc(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function csvCell(v) {
  const s = v == null ? "" : String(v);
  return '"' + s.replace(/"/g, '""') + '"';
}

function collect(db, analysisId) {
  const analysis = db.get(`SELECT * FROM analyses WHERE id = ?`, analysisId);
  if (!analysis) throw new Error("Análisis no encontrado.");
  const caseRow = db.get(`SELECT * FROM cases WHERE id = ?`, analysis.case_id) || {};
  const locations = db.all(`SELECT path, kind FROM locations WHERE analysis_id = ?`, analysisId);
  const exclusions = db.all(`SELECT path FROM exclusions WHERE analysis_id = ?`, analysisId);
  const files = db.all(`SELECT * FROM files WHERE analysis_id = ? ORDER BY detected_kind, path`, analysisId);
  const errors = db.all(`SELECT * FROM errors WHERE analysis_id = ? ORDER BY id`, analysisId);
  const logs = db.all(`SELECT * FROM logs WHERE analysis_id = ? ORDER BY id`, analysisId);
  return { analysis, caseRow, locations, exclusions, files, errors, logs };
}

const COLUMNS = [
  ["path", "Ruta completa"],
  ["name", "Nombre"],
  ["extension", "Extensión declarada"],
  ["detected_format", "Formato detectado"],
  ["detected_kind", "Tipo"],
  ["mime", "MIME"],
  ["container", "Contenedor"],
  ["size", "Tamaño (bytes)"],
  ["signature_hex", "Firma (hex)"],
  ["validation", "Validación estructural"],
  ["validation_detail", "Detalle de validación"],
  ["mismatch", "Discrepancia extensión/firma"],
  ["no_extension", "Sin extensión"],
  ["hidden", "Oculto"],
  ["system", "Sistema"],
  ["origin", "Origen"],
  ["ctime", "Creación"],
  ["mtime", "Modificación"],
  ["atime", "Último acceso"],
  ["width", "Ancho"],
  ["height", "Alto"],
  ["duration", "Duración (s)"],
  ["sha256", "SHA-256"],
  ["sha1", "SHA-1"],
  ["md5", "MD5"],
  ["reason", "Motivo de identificación"],
];

function buildHtml(data) {
  const { analysis, caseRow, locations, exclusions, files, errors, logs } = data;
  const stats = JSON.parse(analysis.stats_json || "{}");
  const options = JSON.parse(analysis.options_json || "{}");
  const system = JSON.parse(analysis.system_json || "{}");

  const rows = files
    .map(
      (f) =>
        "<tr>" +
        COLUMNS.map(([k]) => `<td>${esc(f[k])}</td>`).join("") +
        "</tr>"
    )
    .join("");

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<title>${esc(APP_NAME)} — Informe ${esc(analysis.id)}</title>
<style>
 body{font-family:Segoe UI,Arial,sans-serif;font-size:11px;color:#111;margin:24px}
 h1{font-size:18px;margin:0 0 4px} h2{font-size:14px;margin:22px 0 6px;border-bottom:1px solid #888;padding-bottom:3px}
 table{border-collapse:collapse;width:100%;table-layout:fixed;word-break:break-all}
 th,td{border:1px solid #bbb;padding:3px 4px;text-align:left;vertical-align:top}
 th{background:#eceff4} .kv td:first-child{width:220px;font-weight:600;background:#f7f8fa}
 .note{background:#fff8e1;border:1px solid #e0c97f;padding:8px;margin-top:10px}
</style></head><body>
<h1>${esc(APP_NAME)}</h1>
<div>Informe técnico de análisis multimedia — Aplicación v${esc(APP_VERSION)} / Motor v${esc(ENGINE_VERSION)}</div>

<h2>1. Identificación del análisis</h2>
<table class="kv">
<tr><td>Identificador del análisis</td><td>${esc(analysis.id)}</td></tr>
<tr><td>Referencia de atestado/diligencia</td><td>${esc(caseRow.case_ref)}</td></tr>
<tr><td>Referencia de evidencia</td><td>${esc(caseRow.evidence_ref)}</td></tr>
<tr><td>Analista</td><td>${esc(caseRow.analyst)}</td></tr>
<tr><td>Observaciones</td><td>${esc(caseRow.notes)}</td></tr>
<tr><td>Inicio</td><td>${esc(analysis.started_at)}</td></tr>
<tr><td>Fin</td><td>${esc(analysis.finished_at)}</td></tr>
<tr><td>Estado</td><td>${esc(analysis.state)}</td></tr>
<tr><td>Modo</td><td>${esc(analysis.mode)}</td></tr>
<tr><td>Equipo</td><td>${esc(system.hostname)} — ${esc(system.platform)} ${esc(system.release)} (${esc(system.arch)})</td></tr>
<tr><td>Hash de integridad del análisis</td><td>${esc(analysis.integrity_hash)}</td></tr>
</table>

<h2>2. Alcance</h2>
<table><tr><th>Ubicación analizada</th><th>Tipo</th></tr>
${locations.map((l) => `<tr><td>${esc(l.path)}</td><td>${esc(l.kind)}</td></tr>`).join("")}</table>
${exclusions.length ? `<p>Exclusiones aplicadas:</p><ul>${exclusions.map((e) => `<li>${esc(e.path)}</li>`).join("")}</ul>` : "<p>Sin exclusiones declaradas.</p>"}

<h2>3. Opciones aplicadas</h2>
<table class="kv">${Object.entries(options)
    .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(Array.isArray(v) ? v.join(", ") : v)}</td></tr>`)
    .join("")}</table>

<h2>4. Resumen estadístico</h2>
<table class="kv">${Object.entries(stats)
    .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`)
    .join("")}</table>

<h2>5. Relación de archivos (${files.length})</h2>
<table><tr>${COLUMNS.map(([, l]) => `<th>${esc(l)}</th>`).join("")}</tr>${rows}</table>

<h2>6. Incidencias (${errors.length})</h2>
<table><tr><th>Ruta</th><th>Tipo</th><th>Mensaje</th><th>Fecha</th></tr>
${errors.map((e) => `<tr><td>${esc(e.path)}</td><td>${esc(e.type)}</td><td>${esc(e.message)}</td><td>${esc(e.at)}</td></tr>`).join("")}</table>

<h2>7. Registro de auditoría (${logs.length})</h2>
<table><tr><th>Fecha</th><th>Evento</th><th>Detalle</th></tr>
${logs.map((l) => `<tr><td>${esc(l.at)}</td><td>${esc(l.event)}</td><td>${esc(l.detail)}</td></tr>`).join("")}</table>

<h2>8. Limitaciones declaradas</h2>
<div class="note">
<p>El análisis se ha realizado en modo exclusivamente de lectura sobre el sistema de archivos accesible, sin modificar archivos, atributos ni marcas temporales.</p>
<p>Funciones declaradas y NO implementadas en esta versión:</p>
<ul>${NOT_IMPLEMENTED.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
<p>Los resultados describen hechos técnicos observados. No contienen valoraciones, interpretaciones ni conclusiones sobre la licitud de los contenidos.</p>
</div>
</body></html>`;
}

function buildCsv(files) {
  const head = COLUMNS.map(([, l]) => csvCell(l)).join(";");
  const body = files.map((f) => COLUMNS.map(([k]) => csvCell(f[k])).join(";")).join("\r\n");
  return "\ufeff" + head + "\r\n" + body + "\r\n";
}

function buildJson(data) {
  return JSON.stringify(
    {
      application: { name: APP_NAME, version: APP_VERSION, engine: ENGINE_VERSION },
      analysis: data.analysis,
      case: data.caseRow,
      locations: data.locations,
      exclusions: data.exclusions,
      statistics: JSON.parse(data.analysis.stats_json || "{}"),
      files: data.files,
      errors: data.errors,
      auditLog: data.logs,
      notImplemented: NOT_IMPLEMENTED,
    },
    null,
    2
  );
}

/**
 * @param {*} db
 * @param {string} analysisId
 * @param {string} outDir
 * @param {string[]} formats  ["html","csv","json","pdf"]
 * @param {(html:string, outFile:string)=>Promise<void>} [pdfPrinter]
 */
async function generateReports(db, analysisId, outDir, formats, pdfPrinter) {
  const data = collect(db, analysisId);
  await fsp.mkdir(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const base = `Informe_${(data.caseRow.case_ref || "SIN_REF").replace(/[^\w.-]/g, "_")}_${stamp}`;
  const html = buildHtml(data);
  const results = [];

  const write = async (ext, content) => {
    const file = path.join(outDir, `${base}.${ext}`);
    await fsp.writeFile(file, content, "utf8");
    const sha = hashString(content);
    db.run(`INSERT INTO reports (analysis_id,format,path,sha256,created_at) VALUES (?,?,?,?,?)`,
      analysisId, ext.toUpperCase(), file, sha, new Date().toISOString());
    db.log(analysisId, "INFORME", `${ext.toUpperCase()} → ${file} (SHA-256: ${sha})`);
    results.push({ format: ext.toUpperCase(), path: file, sha256: sha });
  };

  if (formats.includes("html")) await write("html", html);
  if (formats.includes("csv")) await write("csv", buildCsv(data.files));
  if (formats.includes("json")) await write("json", buildJson(data));
  if (formats.includes("pdf") && pdfPrinter) {
    const file = path.join(outDir, `${base}.pdf`);
    await pdfPrinter(html, file);
    const buf = await fsp.readFile(file);
    const sha = require("crypto").createHash("sha256").update(buf).digest("hex");
    db.run(`INSERT INTO reports (analysis_id,format,path,sha256,created_at) VALUES (?,?,?,?,?)`,
      analysisId, "PDF", file, sha, new Date().toISOString());
    db.log(analysisId, "INFORME", `PDF → ${file} (SHA-256: ${sha})`);
    results.push({ format: "PDF", path: file, sha256: sha });
  }

  return results;
}

module.exports = { generateReports, buildHtml, buildCsv, buildJson, collect };
