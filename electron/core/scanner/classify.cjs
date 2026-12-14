"use strict";

const path = require("path");
const { MULTIMEDIA_EXTENSIONS, GENERIC_EXTENSIONS } = require("../signatures/index.cjs");

/** Rutas conocidas de Windows asociadas a cachés, miniaturas y papelera. */
const CACHE_PATTERNS = [
  {
    re: /\\Microsoft\\Windows\\Explorer\\thumbcache/i,
    origin: "MINIATURA",
    detail: "Caché de miniaturas del Explorador de Windows.",
  },
  {
    re: /(^|\\)thumbs\.db$/i,
    origin: "MINIATURA",
    detail: "Archivo Thumbs.db (caché de miniaturas).",
  },
  {
    re: /(^|\\)ehthumbs(_vista)?\.db$/i,
    origin: "MINIATURA",
    detail: "Caché de miniaturas de Media Center.",
  },
  {
    re: /\\\$Recycle\.Bin\\/i,
    origin: "ARTEFACTO",
    detail: "Ubicación de la Papelera de reciclaje.",
  },
  { re: /\\INetCache\\/i, origin: "CACHE", detail: "Caché de Internet de Windows." },
  { re: /\\Cache(2)?\\/i, origin: "CACHE", detail: "Directorio de caché de aplicación." },
  { re: /\\Code Cache\\/i, origin: "CACHE", detail: "Caché de código de navegador/aplicación." },
  { re: /\\WebCache\\/i, origin: "CACHE", detail: "WebCache de Windows." },
  {
    re: /\\AppData\\Local\\Temp\\/i,
    origin: "ARTEFACTO",
    detail: "Directorio temporal de usuario.",
  },
  { re: /\\Windows\\Temp\\/i, origin: "ARTEFACTO", detail: "Directorio temporal del sistema." },
  { re: /\\CrashDumps?\\/i, origin: "ARTEFACTO", detail: "Directorio de volcados." },
];

function classifyOrigin(fullPath) {
  for (const p of CACHE_PATTERNS)
    if (p.re.test(fullPath)) return { origin: p.origin, detail: p.detail };
  return { origin: "ORIGINAL", detail: "Ubicación no asociada a cachés o artefactos conocidos." };
}

/**
 * Compara extensión declarada con el tipo detectado y construye el motivo
 * de identificación en lenguaje estrictamente descriptivo.
 */
function buildIdentification(filePath, detected, ext) {
  const hasExt = !!ext;
  const extLower = (ext || "").toLowerCase();
  let mismatch = false;
  let reason;

  if (!detected) {
    reason = hasExt
      ? `No se ha reconocido ninguna firma binaria conocida en la cabecera. Extensión declarada: .${extLower}.`
      : "No se ha reconocido ninguna firma binaria conocida y el archivo no tiene extensión.";
    return { mismatch: false, noExtension: !hasExt, reason };
  }

  const expected = detected.ext.map((e) => e.toLowerCase());
  if (!hasExt) {
    reason = `Archivo sin extensión. La cabecera contiene una firma binaria compatible con ${detected.format} (${detected.mime}).`;
  } else if (expected.includes(extLower)) {
    reason = `Extensión .${extLower} coincidente con la firma binaria detectada (${detected.format}, ${detected.mime}).`;
  } else {
    mismatch = true;
    const generic = GENERIC_EXTENSIONS.has(extLower) ? " Se trata de una extensión genérica." : "";
    const known = MULTIMEDIA_EXTENSIONS.has(extLower)
      ? ""
      : " La extensión declarada no corresponde a un formato multimedia conocido.";
    reason =
      `El archivo posee extensión .${extLower}, mientras que su firma binaria es compatible con ${detected.format} ` +
      `(${detected.mime}; extensión habitual: ${expected.map((e) => "." + e).join(", ")}).${generic}${known} ` +
      "Se describe únicamente el hecho técnico observado, sin interpretación sobre su causa.";
  }
  return { mismatch, noExtension: !hasExt, reason };
}

function extensionOf(name) {
  const e = path.extname(name);
  return e ? e.slice(1).toLowerCase() : "";
}

module.exports = { classifyOrigin, buildIdentification, extensionOf, CACHE_PATTERNS };
