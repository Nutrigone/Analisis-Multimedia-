"use strict";

const APP_NAME = "OpenMedia Forensics";
const APP_VERSION = "1.0.0";
const ENGINE_VERSION = "1.0.0";

const DEFAULT_OPTIONS = {
  mode: "COMPLETO", // RAPIDO | COMPLETO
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
  ads: true, // Flujos alternativos de datos (NTFS / Windows)
  readOnly: true,
  offline: true,
  logs: true,
  audit: true,
  threads: 0, // 0 = automático
  maxFileHashSize: 0, // 0 = sin límite
  exclusions: [],
  keyword: "", // vacío = sin filtro por palabra clave
};

const QUICK_OPTIONS = {
  metadata: false,
  duplicates: false,
  caches: false,
  thumbnails: false,
};

/** Funciones declaradas pero NO implementadas en esta versión. */
const NOT_IMPLEMENTED = [
  "ALTERNATE DATA STREAMS (ADS)",
  "HASHES PERCEPTUALES / SIMILITUD VISUAL",
  "RECUPERACIÓN DE ESPACIO NO ASIGNADO",
  "COMPARACIÓN ENTRE ANÁLISIS",
  "FIRMA DIGITAL DE INFORMES",
  "PAQUETE DE ANÁLISIS",
];

function resolveOptions(opts) {
  const merged = { ...DEFAULT_OPTIONS, ...(opts || {}) };
  if (merged.mode === "RAPIDO") Object.assign(merged, QUICK_OPTIONS);
  merged.offline = true;
  merged.readOnly = true;
  merged.ads = false;
  return merged;
}

module.exports = {
  APP_NAME,
  APP_VERSION,
  ENGINE_VERSION,
  DEFAULT_OPTIONS,
  NOT_IMPLEMENTED,
  resolveOptions,
};
