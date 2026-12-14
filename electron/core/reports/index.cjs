"use strict";

/**
 * Generación de informes (JSON, CSV, HTML y PDF) con verificación de integridad.
 * Todos los informes se escriben en la carpeta indicada por el analista.
 */

const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const crypto = require("crypto");
const { hashString } = require("../hashing/hash.cjs");
const { APP_NAME, APP_VERSION, ENGINE_VERSION, NOT_IMPLEMENTED } = require("../config.cjs");

function esc(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function csvCell(v) {
  const s = v == null ? "" : String(v);
  return '"' + s.replace(/"/g, '""') + '"';
}

function parseJson(value, fallback = {}) {
  try {
    return JSON.parse(value || "") || fallback;
  } catch {
    return fallback;
  }
}

function formatBytes(value) {
  const bytes = Number(value) || 0;
  if (bytes < 1024) return `${bytes.toLocaleString("es-ES")} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let n = bytes;
  let unit = -1;
  do {
    n /= 1024;
    unit++;
  } while (n >= 1024 && unit < units.length - 1);
  return `${n.toLocaleString("es-ES", { maximumFractionDigits: 2 })} ${units[unit]}`;
}

function formatDate(value) {
  if (!value) return "No consta";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "medium" });
}

function valueText(value) {
  if (value === true) return "Sí";
  if (value === false) return "No";
  if (Array.isArray(value)) return value.join(", ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return value == null || value === "" ? "No consta" : String(value);
}

function optionText(key, value) {
  if (key === "keyword") return value ? String(value) : "Sin filtro (se examinó todo el contenido)";
  if (key === "threads" && Number(value) === 0) return "Automático";
  if (key === "maxFileHashSize" && Number(value) === 0) return "Sin límite";
  return valueText(value);
}

function collect(db, analysisId) {
  const analysis = db.get(`SELECT * FROM analyses WHERE id = ?`, analysisId);
  if (!analysis) throw new Error("Análisis no encontrado.");
  const caseRow = db.get(`SELECT * FROM cases WHERE id = ?`, analysis.case_id) || {};
  const locations = db.all(`SELECT path, kind FROM locations WHERE analysis_id = ?`, analysisId);
  const exclusions = db.all(`SELECT path FROM exclusions WHERE analysis_id = ?`, analysisId);
  const files = db.all(
    `SELECT * FROM files WHERE analysis_id = ? ORDER BY detected_kind, path`,
    analysisId,
  );
  const errors = db.all(`SELECT * FROM errors WHERE analysis_id = ? ORDER BY id`, analysisId);
  const logs = db.all(`SELECT * FROM logs WHERE analysis_id = ? ORDER BY id`, analysisId);
  let ads = [];
  try {
    ads = db.all(
      `SELECT * FROM ads_streams WHERE analysis_id = ? ORDER BY file_path, stream_name`,
      analysisId,
    );
  } catch {
    ads = [];
  }
  return { analysis, caseRow, locations, exclusions, files, errors, logs, ads };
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
  ["ads_count", "Flujos alternativos (ADS)"],
  ["reason", "Motivo de identificación"],
];

const OPTION_LABELS = {
  mode: "Modo",
  signatures: "Identificación por firma",
  images: "Imágenes",
  videos: "Vídeos",
  hidden: "Atributos ocultos",
  noExtension: "Archivos sin extensión",
  mismatch: "Discrepancias extensión/firma",
  metadata: "Extracción de metadatos",
  sha256: "SHA-256",
  sha1: "SHA-1",
  md5: "MD5",
  duplicates: "Detección de duplicados",
  caches: "Cachés",
  thumbnails: "Miniaturas",
  ads: "ADS",
  readOnly: "Solo lectura",
  offline: "Sin conexión",
  logs: "Registro técnico",
  audit: "Auditoría",
  threads: "Procesos concurrentes",
  maxFileHashSize: "Límite de tamaño para hash",
  exclusions: "Exclusiones",
  keyword: "Palabra clave de búsqueda",
};

const META_LABELS = {
  source: "Fuente técnica",
  exifSource: "Fuente EXIF",
  dimensionsSource: "Fuente de dimensiones",
  durationSource: "Fuente de duración",
  Make: "Fabricante",
  Model: "Modelo",
  Software: "Software",
  Orientation: "Orientación",
  DateTime: "Fecha registrada",
  DateTimeOriginal: "Fecha original",
  DateTimeDigitized: "Fecha de digitalización",
  ISO: "ISO",
  ExposureTime: "Tiempo de exposición",
  FNumber: "Apertura",
  FocalLength: "Distancia focal",
  LensModel: "Objetivo",
  ColorSpace: "Espacio de color",
  GPSDecimal: "Coordenadas GPS",
  width: "Ancho",
  height: "Alto",
  bitDepth: "Profundidad de color",
  duration: "Duración (s)",
  fps: "Fotogramas por segundo",
  codec: "Códec",
  codecs: "Códecs",
  hasVideoTrack: "Pista de vídeo",
  hasAudioTrack: "Pista de audio",
  creationTime: "Creación interna",
  modificationTime: "Modificación interna",
  error: "Incidencia de extracción",
};

function kvRows(entries) {
  return entries
    .map(([label, value]) => `<tr><th>${esc(label)}</th><td>${esc(valueText(value))}</td></tr>`)
    .join("");
}

function countBy(files, key) {
  const values = new Map();
  for (const file of files) {
    const value = file[key] || "NO DETERMINADO";
    values.set(value, (values.get(value) || 0) + 1);
  }
  return [...values.entries()].sort((a, b) => b[1] - a[1]);
}

const PALETTE = [
  "#173a59",
  "#137c78",
  "#c65345",
  "#4a7fa5",
  "#7a9e3f",
  "#d08c2f",
  "#6b4f8a",
  "#2f8f9d",
  "#9c5a3c",
  "#5d6b7a",
];

/** Gráfica de anillo en SVG estático (sin scripts) para el informe impreso. */
function donutSvg(entries, total) {
  const size = 150;
  const cx = size / 2;
  const cy = size / 2;
  const r = 52;
  const width = 26;
  if (!total || !entries.length) return "";
  let angle = -Math.PI / 2;
  const arcs = entries
    .map(([, count], index) => {
      const sweep = (count / total) * Math.PI * 2;
      const color = PALETTE[index % PALETTE.length];
      if (entries.length === 1 || sweep >= Math.PI * 2 - 0.0001) {
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
      }
      const a0 = angle;
      const a1 = angle + sweep;
      angle = a1;
      const x0 = cx + r * Math.cos(a0);
      const y0 = cy + r * Math.sin(a0);
      const x1 = cx + r * Math.cos(a1);
      const y1 = cy + r * Math.sin(a1);
      const large = sweep > Math.PI ? 1 : 0;
      return `<path d="M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
    })
    .join("");
  return `<svg class="donut" viewBox="0 0 ${size} ${size}" width="150" height="150" xmlns="http://www.w3.org/2000/svg">${arcs}
    <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="19" font-weight="700" fill="#173a59">${total.toLocaleString("es-ES")}</text>
    <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="8" fill="#5e6c78">ARCHIVOS</text></svg>`;
}

function legendHtml(entries, total) {
  return entries
    .map(([label, count], index) => {
      const pct = total ? ((count / total) * 100).toFixed(1) : "0.0";
      return `<div class="legend-row"><span class="swatch" style="background:${PALETTE[index % PALETTE.length]}"></span><span class="legend-label">${esc(label)}</span><strong>${count.toLocaleString("es-ES")}</strong><span class="legend-pct">${pct} %</span></div>`;
    })
    .join("");
}

function barsHtml(entries, total) {
  const max = entries.reduce((m, [, c]) => Math.max(m, c), 0) || 1;
  return entries
    .map(([label, count], index) => {
      const pct = total ? ((count / total) * 100).toFixed(1) : "0.0";
      return `<div class="chart-row"><span class="label">${esc(label)}</span><span class="bar" style="width:${Math.max(2, Math.round((count / max) * 42))}mm;background:${PALETTE[index % PALETTE.length]}"></span><strong>${count.toLocaleString("es-ES")}</strong><span class="legend-pct">${pct} %</span></div>`;
    })
    .join("");
}

const KIND_LABELS = {
  image: "Imágenes",
  video: "Vídeos",
  audio: "Audio",
  desconocido: "No determinado",
};

function buildHtml(data) {
  const { analysis, caseRow, locations, exclusions, files, errors, logs, ads = [] } = data;
  const stats = parseJson(analysis.stats_json);
  const options = parseJson(analysis.options_json);
  const system = parseJson(analysis.system_json);
  const generatedAt = new Date().toISOString();
  const totalBytes = files.reduce((sum, file) => sum + (Number(file.size) || 0), 0);
  const detected = files.filter((file) => file.detected_format).length;
  const mismatches = files.filter((file) => Number(file.mismatch) === 1).length;
  const noExtension = files.filter((file) => Number(file.no_extension) === 1).length;
  const metadataFiles = files
    .map((file) => ({ file, metadata: parseJson(file.metadata_json, null) }))
    .filter((item) => item.metadata);
  const formatRows = countBy(files, "detected_format").slice(0, 12);
  const kindRows = countBy(files, "detected_kind").map(([key, count]) => [
    KIND_LABELS[key] || key,
    count,
  ]);
  const originRows = countBy(files, "origin");
  const validationRows = countBy(files, "validation");
  const optionEntries = Object.entries(options).map(([key, value]) => [
    OPTION_LABELS[key] || key,
    optionText(key, value),
  ]);
  const optionMidpoint = Math.ceil(optionEntries.length / 2);

  const fileRows = files
    .map(
      (file, index) => `<tr>
    <td class="num">${index + 1}</td><td class="path">${esc(file.path)}</td><td>${esc(file.detected_format || "No determinado")}</td>
    <td>${esc(file.origin || "No consta")}</td><td>${esc(formatBytes(file.size))}</td><td><span class="status">${esc(file.validation || "NO_VALIDABLE")}</span></td>
    <td class="hash">${esc(file.sha256 || "No calculado")}</td>
  </tr>`,
    )
    .join("");

  const metadataBlocks = metadataFiles
    .map(({ file, metadata }, index) => {
      const entries = Object.entries(metadata).filter(
        ([, value]) => value !== undefined && value !== null && value !== "",
      );
      return `<article class="metadata-card">
      <div class="metadata-heading"><span>${index + 1}</span><div><strong>${esc(file.name || "Archivo sin nombre")}</strong><small>${esc(file.detected_format || "Formato no determinado")} · ${esc(formatBytes(file.size))}</small></div></div>
      <p class="metadata-path">${esc(file.path)}</p>
      <table class="kv compact">${kvRows(entries.map(([key, value]) => [META_LABELS[key] || key, value]))}</table>
    </article>`;
    })
    .join("");

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(APP_NAME)} — Informe ${esc(analysis.id)}</title>
<style>
  :root{--ink:#172234;--navy:#173a59;--teal:#137c78;--coral:#c65345;--line:#cbd4dc;--soft:#eef3f5;--muted:#5e6c78}
  *{box-sizing:border-box} @page{size:A4 portrait;margin:20mm 13mm 20mm}
  body{font-family:"Segoe UI",Arial,sans-serif;font-size:9.2pt;line-height:1.42;color:var(--ink);margin:0;background:#fff}
  .cover{min-height:245mm;display:flex;flex-direction:column;page-break-after:always;border-top:7mm solid var(--navy)}
  .cover-brand{padding-top:19mm;color:var(--teal);font-size:10pt;font-weight:700;text-transform:uppercase;letter-spacing:.11em}
  .cover h1{font-size:30pt;line-height:1.06;color:var(--navy);margin:22mm 0 5mm;max-width:150mm;letter-spacing:0}
  .cover .subtitle{font-size:14pt;color:var(--muted);max-width:145mm;margin:0}
  .case-strip{margin-top:21mm;border-left:4mm solid var(--teal);padding:5mm 7mm;background:var(--soft)}
  .case-strip strong{display:block;font-size:16pt;color:var(--navy);margin-bottom:2mm}.case-strip span{display:block;margin-top:1mm}
  .cover-bottom{margin-top:auto;display:grid;grid-template-columns:1fr 1fr;gap:8mm;padding-bottom:9mm;border-bottom:1pt solid var(--line)}
  .cover-bottom small,.eyebrow{display:block;color:var(--muted);font-size:7.5pt;text-transform:uppercase;letter-spacing:.08em;margin-bottom:1mm}
  h2{font-size:17pt;color:var(--navy);margin:0 0 5mm;padding-bottom:2mm;border-bottom:1.5pt solid var(--teal);letter-spacing:0}
  h3{font-size:11.5pt;color:var(--navy);margin:7mm 0 2.5mm;letter-spacing:0}.section{page-break-before:always}.section.first{page-break-before:auto}
  .lead{font-size:10.5pt;color:var(--muted);max-width:165mm;margin:-2mm 0 6mm}.notice{border-left:2.5mm solid var(--coral);background:#fbf2ef;padding:3.5mm 4mm;margin:5mm 0}
  .notice strong{color:#8b3028}.integrity{border:1pt solid var(--teal);padding:4mm;margin:5mm 0;background:#f2f8f7}.integrity code,.hash{font-family:Consolas,"Courier New",monospace;word-break:break-all;font-size:7.4pt}
  .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin:5mm 0 7mm}.stat{border-top:2pt solid var(--teal);background:var(--soft);padding:3.5mm 3mm;min-height:21mm}.stat strong{display:block;font-size:17pt;color:var(--navy)}.stat span{font-size:7.5pt;color:var(--muted);text-transform:uppercase}
  table{border-collapse:collapse;width:100%;margin:2mm 0 5mm}thead{display:table-header-group}tr{page-break-inside:avoid}th,td{border-bottom:.45pt solid var(--line);padding:2.1mm 2mm;text-align:left;vertical-align:top}thead th{background:var(--navy);color:#fff;font-size:7.3pt;text-transform:uppercase}tbody tr:nth-child(even) td{background:#f7f9fa}
  table.kv th{width:38%;background:var(--soft);color:var(--navy);font-weight:600}table.kv td{word-break:break-word}.compact th,.compact td{padding:1.5mm 2mm}
  .files{font-size:6.8pt;table-layout:fixed}.files th:nth-child(1){width:7mm}.files th:nth-child(2){width:47mm}.files th:nth-child(3){width:18mm}.files th:nth-child(4){width:17mm}.files th:nth-child(5){width:17mm}.files th:nth-child(6){width:28mm}.files th:nth-child(7){width:49mm}.files .path,.files .hash,.files .status{word-break:break-all}.files .num{text-align:right}
  .two-col{display:grid;grid-template-columns:1fr 1fr;gap:6mm}.chart-row{display:flex;align-items:center;gap:3mm;margin:2mm 0}.chart-row .label{width:44mm;font-size:8.2pt;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bar{height:3mm;background:var(--teal);min-width:1mm}.chart-row strong{margin-left:auto;min-width:12mm;text-align:right}
  .donut-block{display:flex;gap:6mm;align-items:center;border:1pt solid var(--line);border-top:2pt solid var(--teal);padding:4mm;margin:3mm 0 5mm;page-break-inside:avoid}.donut{flex:0 0 auto}
  .legend{flex:1}.legend-row{display:flex;align-items:center;gap:2.5mm;padding:1mm 0;border-bottom:.4pt solid var(--line)}.legend-row:last-child{border-bottom:0}.swatch{width:3mm;height:3mm;flex:0 0 auto;border-radius:.5mm}.legend-label{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.legend-pct{width:13mm;text-align:right;color:var(--muted)}
  .metadata-card{border:1pt solid var(--line);border-top:2pt solid var(--teal);padding:4mm;margin:0 0 5mm;page-break-inside:avoid}.metadata-heading{display:flex;gap:3mm;align-items:center}.metadata-heading>span{display:flex;align-items:center;justify-content:center;width:8mm;height:8mm;background:var(--navy);color:#fff;font-weight:700}.metadata-heading strong{display:block;color:var(--navy)}.metadata-heading small{display:block;color:var(--muted)}.metadata-path{font-family:Consolas,"Courier New",monospace;font-size:7.5pt;word-break:break-all;color:var(--muted);margin:2mm 0}
  ul{padding-left:5mm}.empty{color:var(--muted);font-style:italic}.status{font-weight:700;color:var(--navy)}
</style></head><body>

<section class="cover">
  <div class="cover-brand">OpenMedia Forensics</div><h1>Informe técnico de análisis multimedia</h1>
  <p class="subtitle">Examen automatizado, local y no destructivo de archivos multimedia.</p>
  <div class="case-strip"><small class="eyebrow">Referencia del caso</small><strong>${esc(caseRow.case_ref || "SIN REFERENCIA")}</strong><span><b>Evidencia:</b> ${esc(caseRow.evidence_ref || "No consta")}</span><span><b>Analista:</b> ${esc(caseRow.analyst || "No consta")}</span></div>
  <div class="cover-bottom"><div><small>Identificador del análisis</small><b>${esc(analysis.id)}</b><br><br><small>Estado</small><b>${esc(analysis.state || "No consta")}</b></div><div><small>Inicio</small><b>${esc(formatDate(analysis.started_at))}</b><br><br><small>Finalización</small><b>${esc(formatDate(analysis.finished_at))}</b></div></div>
</section>

<section class="section first"><h2>1. Identificación y trazabilidad</h2><p class="lead">Datos de identificación aportados para el análisis y referencias técnicas registradas por la aplicación.</p>
<div class="two-col"><table class="kv"><tbody>${kvRows([
    ["Referencia de atestado / caso", caseRow.case_ref],
    ["Referencia de evidencia", caseRow.evidence_ref],
    ["Analista", caseRow.analyst],
    ["Observaciones", caseRow.notes],
    ["Modo de análisis", analysis.mode],
  ])}</tbody></table>
<table class="kv"><tbody>${kvRows([
    ["Aplicación", `${APP_NAME} v${APP_VERSION}`],
    ["Motor", `v${ENGINE_VERSION}`],
    ["Equipo", system.hostname],
    ["Sistema", [system.platform, system.release, system.arch].filter(Boolean).join(" ")],
    ["Generación del informe", formatDate(generatedAt)],
  ])}</tbody></table></div>
<div class="integrity"><small class="eyebrow">Huella de integridad del análisis</small><code>${esc(analysis.integrity_hash || "No disponible")}</code></div>
<div class="notice"><strong>Alcance interpretativo.</strong> Este documento presenta datos técnicos observados por el motor. No atribuye autoría, intención, licitud ni significado al contenido examinado.</div></section>

<section class="section"><h2>2. Alcance y parámetros</h2><h3>Ubicaciones examinadas</h3><table><thead><tr><th>Ruta</th><th>Tipo</th></tr></thead><tbody>${locations.length ? locations.map((item) => `<tr><td class="hash">${esc(item.path)}</td><td>${esc(item.kind || "No consta")}</td></tr>`).join("") : `<tr><td colspan="2" class="empty">No constan ubicaciones.</td></tr>`}</tbody></table>
<h3>Exclusiones aplicadas</h3>${exclusions.length ? `<ul>${exclusions.map((item) => `<li class="hash">${esc(item.path)}</li>`).join("")}</ul>` : `<p class="empty">Sin exclusiones declaradas.</p>`}
<h3>Opciones efectivas</h3><div class="two-col"><table class="kv"><tbody>${kvRows(optionEntries.slice(0, optionMidpoint))}</tbody></table><table class="kv"><tbody>${kvRows(optionEntries.slice(optionMidpoint))}</tbody></table></div></section>

<section class="section"><h2>3. Resumen del análisis</h2><div class="stats">
<div class="stat"><strong>${files.length.toLocaleString("es-ES")}</strong><span>Archivos registrados</span></div><div class="stat"><strong>${detected.toLocaleString("es-ES")}</strong><span>Formatos detectados</span></div><div class="stat"><strong>${formatBytes(totalBytes)}</strong><span>Volumen registrado</span></div><div class="stat"><strong>${errors.length.toLocaleString("es-ES")}</strong><span>Incidencias</span></div>
<div class="stat"><strong>${mismatches.toLocaleString("es-ES")}</strong><span>Discrepancias</span></div><div class="stat"><strong>${noExtension.toLocaleString("es-ES")}</strong><span>Sin extensión</span></div><div class="stat"><strong>${metadataFiles.length.toLocaleString("es-ES")}</strong><span>Con metadatos</span></div><div class="stat"><strong>${esc(analysis.mode || "—")}</strong><span>Modo</span></div></div>
<h3>Distribución por tipo de archivo</h3>
${files.length ? `<div class="donut-block">${donutSvg(kindRows, files.length)}<div class="legend">${legendHtml(kindRows, files.length)}</div></div>` : `<p class="empty">Sin datos.</p>`}
<h3>Formatos detectados</h3>
${
  files.length
    ? `<div class="donut-block">${donutSvg(
        formatRows,
        formatRows.reduce((s, [, c]) => s + c, 0),
      )}<div class="legend">${legendHtml(formatRows, files.length)}</div></div>`
    : `<p class="empty">Sin datos.</p>`
}
<div class="two-col"><div><h3>Validación estructural</h3>${files.length ? barsHtml(validationRows, files.length) : `<p class="empty">Sin datos.</p>`}</div>
<div><h3>Origen de los archivos</h3>${files.length ? barsHtml(originRows, files.length) : `<p class="empty">Sin datos.</p>`}</div></div>
<h3>Contadores registrados por el motor</h3><table class="kv"><tbody>${kvRows(Object.entries(stats))}</tbody></table></section>

<section class="section"><h2>4. Relación de archivos</h2><p class="lead">Identificación resumida de los archivos registrados. La huella SHA-256 actúa como identificador técnico principal cuando fue calculada.</p><table class="files"><thead><tr><th>N.º</th><th>Ruta</th><th>Formato</th><th>Origen</th><th>Tamaño</th><th>Validación</th><th>SHA-256</th></tr></thead><tbody>${fileRows || `<tr><td colspan="7" class="empty">No se registraron archivos.</td></tr>`}</tbody></table></section>

<section class="section"><h2>5. Metadatos observados</h2><p class="lead">Valores extraídos directamente de estructuras internas reconocidas. Cada ficha conserva la fuente técnica declarada por el extractor.</p>${metadataBlocks || `<p class="empty">No se obtuvieron metadatos para los archivos registrados.</p>`}</section>

<section class="section"><h2>6. Flujos alternativos de datos (ADS)</h2><p class="lead">Flujos secundarios NTFS observados en los archivos registrados. Se transcribe el dato técnico leído; no se atribuye origen, intención ni significado. Las marcas <span class="hash">Zone.Identifier</span> son etiquetas que el sistema operativo escribe al obtener un archivo desde una ubicación externa.</p>
${options && options.ads === false ? `<div class="notice">La comprobación de flujos alternativos se desactivó en los parámetros de este análisis.</div>` : ""}
<table class="files"><thead><tr><th>Archivo</th><th>Flujo</th><th>Tamaño</th><th>Contenido detectado</th><th>Zona</th><th>Procedencia declarada</th><th>SHA-256</th></tr></thead><tbody>${ads.length ? ads.map((item) => `<tr><td class="hash">${esc(item.file_path)}</td><td>${esc(item.stream_name)}</td><td>${esc(formatBytes(item.size))}</td><td>${esc(item.detected_format || "No determinado")}</td><td>${esc(item.zone_id || "—")}</td><td class="hash">${esc(item.zone_url || "—")}</td><td class="hash">${esc(item.sha256 || "—")}</td></tr>`).join("") : `<tr><td colspan="7" class="empty">No se observaron flujos alternativos de datos en los archivos registrados.</td></tr>`}</tbody></table></section>

<section class="section"><h2>7. Incidencias técnicas</h2><table><thead><tr><th>Ruta</th><th>Tipo</th><th>Mensaje</th><th>Fecha</th></tr></thead><tbody>${errors.length ? errors.map((item) => `<tr><td class="hash">${esc(item.path)}</td><td>${esc(item.type)}</td><td>${esc(item.message)}</td><td>${esc(formatDate(item.at))}</td></tr>`).join("") : `<tr><td colspan="4" class="empty">No se registraron incidencias.</td></tr>`}</tbody></table></section>

<section class="section"><h2>8. Registro de auditoría</h2><table><thead><tr><th>Fecha</th><th>Evento</th><th>Detalle</th></tr></thead><tbody>${logs.length ? logs.map((item) => `<tr><td>${esc(formatDate(item.at))}</td><td>${esc(item.event)}</td><td>${esc(item.detail)}</td></tr>`).join("") : `<tr><td colspan="3" class="empty">No constan eventos de auditoría.</td></tr>`}</tbody></table></section>

<section class="section"><h2>9. Metodología y limitaciones</h2><h3>Procedimiento</h3><p>El análisis se ejecutó localmente, sin conexión y en modo exclusivamente de lectura sobre el sistema de archivos accesible. La identificación se basa prioritariamente en firmas binarias y estructuras reconocibles, no únicamente en la extensión declarada. Cuando la opción correspondiente estuvo activa, se calcularon huellas criptográficas, se extrajeron metadatos técnicos y se comprobaron los flujos alternativos de datos (ADS).</p>
<h3>Limitaciones declaradas</h3><div class="notice"><strong>Funciones no implementadas en esta versión</strong><ul>${NOT_IMPLEMENTED.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></div><p>Un estado de validación expresa únicamente el resultado de las comprobaciones estructurales disponibles. No sustituye una valoración pericial contextual ni demuestra por sí solo la procedencia o autenticidad del contenido.</p></section>
</body></html>`;
}

function buildCsv(files) {
  const head = COLUMNS.map(([, label]) => csvCell(label)).join(";");
  const body = files
    .map((file) => COLUMNS.map(([key]) => csvCell(file[key])).join(";"))
    .join("\r\n");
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
      statistics: parseJson(data.analysis.stats_json),
      files: data.files,
      errors: data.errors,
      alternateDataStreams: data.ads || [],
      auditLog: data.logs,
      notImplemented: NOT_IMPLEMENTED,
    },
    null,
    2,
  );
}

async function verifyPdf(file) {
  const stat = await fsp.stat(file);
  if (!stat.isFile() || stat.size < 1024)
    throw new Error("El PDF generado está vacío o incompleto.");
  const handle = await fsp.open(file, "r");
  try {
    const signature = Buffer.alloc(5);
    const result = await handle.read(signature, 0, signature.length, 0);
    if (result.bytesRead !== 5 || signature.toString("ascii") !== "%PDF-")
      throw new Error("El archivo generado no contiene una cabecera PDF válida.");
  } finally {
    await handle.close();
  }
  return stat.size;
}

/**
 * @param {*} db
 * @param {string} analysisId
 * @param {string} outDir
 * @param {string[]} formats
 * @param {(html:string, outFile:string)=>Promise<void>} [pdfPrinter]
 */
async function generateReports(db, analysisId, outDir, formats, pdfPrinter) {
  const data = collect(db, analysisId);
  await fsp.mkdir(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const base = `Informe_${(data.caseRow.case_ref || "SIN_REF").replace(/[^\w.-]/g, "_")}_${stamp}`;
  const html = buildHtml(data);
  const results = [];

  const record = (format, file, sha256, size) => {
    db.run(
      `INSERT INTO reports (analysis_id,format,path,sha256,created_at) VALUES (?,?,?,?,?)`,
      analysisId,
      format,
      file,
      sha256,
      new Date().toISOString(),
    );
    db.log(analysisId, "INFORME", `${format} → ${file} (${size} bytes; SHA-256: ${sha256})`);
    results.push({ format, path: file, sha256, size });
  };

  const write = async (ext, content) => {
    const file = path.join(outDir, `${base}.${ext}`);
    await fsp.writeFile(file, content, "utf8");
    const size = (await fsp.stat(file)).size;
    record(ext.toUpperCase(), file, hashString(content), size);
  };

  if (formats.includes("html")) await write("html", html);
  if (formats.includes("csv")) await write("csv", buildCsv(data.files));
  if (formats.includes("json")) await write("json", buildJson(data));
  if (formats.includes("pdf") && pdfPrinter) {
    const file = path.join(outDir, `${base}.pdf`);
    try {
      await pdfPrinter(html, file);
      const size = await verifyPdf(file);
      const buf = await fsp.readFile(file);
      record("PDF", file, crypto.createHash("sha256").update(buf).digest("hex"), size);
    } catch (error) {
      await fsp.unlink(file).catch(() => {});
      throw new Error(`No se ha podido guardar un PDF válido: ${error.message}`);
    }
  }
  return results;
}

module.exports = { generateReports, buildHtml, buildCsv, buildJson, collect, verifyPdf };
