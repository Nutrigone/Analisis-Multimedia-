"use strict";

/**
 * Motor de firmas binarias (magic bytes).
 * Cada firma es un objeto declarativo; se pueden añadir nuevas firmas
 * sin modificar el núcleo del escáner.
 */

const h = (hex) => Buffer.from(hex.replace(/\s+/g, ""), "hex");

/** @typedef {{format:string,kind:string,mime:string,ext:string[],offset:number,magic:Buffer,mask?:Buffer,container?:string,validate?:Function}} Signature */

const SIGNATURES = [
  // ---------- IMÁGENES ----------
  {
    format: "JPEG",
    kind: "image",
    mime: "image/jpeg",
    ext: ["jpg", "jpeg", "jpe", "jfif"],
    offset: 0,
    magic: h("FFD8FF"),
    container: "JFIF/EXIF",
  },
  {
    format: "PNG",
    kind: "image",
    mime: "image/png",
    ext: ["png"],
    offset: 0,
    magic: h("89504E470D0A1A0A"),
  },
  {
    format: "GIF87a",
    kind: "image",
    mime: "image/gif",
    ext: ["gif"],
    offset: 0,
    magic: Buffer.from("GIF87a"),
  },
  {
    format: "GIF89a",
    kind: "image",
    mime: "image/gif",
    ext: ["gif"],
    offset: 0,
    magic: Buffer.from("GIF89a"),
  },
  {
    format: "BMP",
    kind: "image",
    mime: "image/bmp",
    ext: ["bmp", "dib"],
    offset: 0,
    magic: Buffer.from("BM"),
  },
  {
    format: "TIFF (LE)",
    kind: "image",
    mime: "image/tiff",
    ext: ["tif", "tiff"],
    offset: 0,
    magic: h("49492A00"),
  },
  {
    format: "TIFF (BE)",
    kind: "image",
    mime: "image/tiff",
    ext: ["tif", "tiff"],
    offset: 0,
    magic: h("4D4D002A"),
  },
  {
    format: "ICO",
    kind: "image",
    mime: "image/x-icon",
    ext: ["ico"],
    offset: 0,
    magic: h("00000100"),
  },
  {
    format: "PSD",
    kind: "image",
    mime: "image/vnd.adobe.photoshop",
    ext: ["psd"],
    offset: 0,
    magic: Buffer.from("8BPS"),
  },
  {
    format: "JPEG 2000",
    kind: "image",
    mime: "image/jp2",
    ext: ["jp2", "j2k"],
    offset: 0,
    magic: h("0000000C6A5020200D0A870A"),
  },
  {
    format: "CANON RAW (CR2)",
    kind: "image",
    mime: "image/x-canon-cr2",
    ext: ["cr2"],
    offset: 8,
    magic: Buffer.from("CR"),
  },
  {
    format: "FUJI RAW (RAF)",
    kind: "image",
    mime: "image/x-fuji-raf",
    ext: ["raf"],
    offset: 0,
    magic: Buffer.from("FUJIFILMCCD-RAW"),
  },
  {
    format: "OLYMPUS RAW (ORF)",
    kind: "image",
    mime: "image/x-olympus-orf",
    ext: ["orf"],
    offset: 0,
    magic: h("49495200"),
  },
  {
    format: "SVG",
    kind: "image",
    mime: "image/svg+xml",
    ext: ["svg"],
    offset: 0,
    magic: Buffer.from("<svg"),
  },
  {
    format: "SVG (XML)",
    kind: "image",
    mime: "image/svg+xml",
    ext: ["svg"],
    offset: 0,
    magic: Buffer.from("<?xml"),
    validate: (buf) => buf.slice(0, 4096).includes("<svg"),
  },
  // RIFF / ISO-BMFF se resuelven con detectores específicos más abajo

  // ---------- VÍDEO ----------
  {
    format: "AVI",
    kind: "video",
    mime: "video/x-msvideo",
    ext: ["avi"],
    offset: 8,
    magic: Buffer.from("AVI "),
    container: "RIFF",
  },
  {
    format: "WEBM",
    kind: "video",
    mime: "video/webm",
    ext: ["webm"],
    offset: 0,
    magic: h("1A45DFA3"),
    container: "Matroska",
  },
  {
    format: "MKV",
    kind: "video",
    mime: "video/x-matroska",
    ext: ["mkv", "mka", "mks"],
    offset: 0,
    magic: h("1A45DFA3"),
    container: "Matroska",
  },
  {
    format: "ASF/WMV",
    kind: "video",
    mime: "video/x-ms-wmv",
    ext: ["wmv", "asf", "wma"],
    offset: 0,
    magic: h("3026B2758E66CF11A6D900AA0062CE6C"),
    container: "ASF",
  },
  {
    format: "FLV",
    kind: "video",
    mime: "video/x-flv",
    ext: ["flv"],
    offset: 0,
    magic: h("464C5601"),
    container: "FLV",
  },
  {
    format: "MPEG-PS",
    kind: "video",
    mime: "video/mpeg",
    ext: ["mpg", "mpeg", "vob"],
    offset: 0,
    magic: h("000001BA"),
    container: "MPEG Program Stream",
  },
  {
    format: "MPEG-VIDEO",
    kind: "video",
    mime: "video/mpeg",
    ext: ["mpg", "mpeg", "m1v", "m2v"],
    offset: 0,
    magic: h("000001B3"),
    container: "MPEG Video",
  },
  {
    format: "OGG",
    kind: "video",
    mime: "video/ogg",
    ext: ["ogv", "ogg"],
    offset: 0,
    magic: Buffer.from("OggS"),
    container: "Ogg",
  },
  {
    format: "RealMedia",
    kind: "video",
    mime: "video/vnd.rn-realvideo",
    ext: ["rm", "rmvb"],
    offset: 0,
    magic: Buffer.from(".RMF"),
    container: "RealMedia",
  },
];

/** Marcas ftyp (ISO Base Media File Format). */
const FTYP_BRANDS = {
  isom: ["MP4", "video/mp4", ["mp4", "m4v"]],
  iso2: ["MP4", "video/mp4", ["mp4"]],
  mp41: ["MP4", "video/mp4", ["mp4"]],
  mp42: ["MP4", "video/mp4", ["mp4", "m4v"]],
  avc1: ["MP4", "video/mp4", ["mp4"]],
  dash: ["MP4", "video/mp4", ["mp4"]],
  "M4V ": ["M4V", "video/x-m4v", ["m4v"]],
  M4VP: ["M4V", "video/x-m4v", ["m4v"]],
  M4A: ["M4A", "audio/mp4", ["m4a"]],
  qt: ["MOV", "video/quicktime", ["mov", "qt"]],
  "3gp4": ["3GP", "video/3gpp", ["3gp"]],
  "3gp5": ["3GP", "video/3gpp", ["3gp"]],
  "3g2a": ["3G2", "video/3gpp2", ["3g2"]],
  mif1: ["HEIF", "image/heif", ["heif", "heic"]],
  msf1: ["HEIF", "image/heif", ["heif"]],
  heic: ["HEIC", "image/heic", ["heic"]],
  heix: ["HEIC", "image/heic", ["heic"]],
  hevc: ["HEIC", "image/heic", ["heic"]],
  avif: ["AVIF", "image/avif", ["avif"]],
  avis: ["AVIF", "image/avif", ["avif"]],
  crx: ["CANON RAW (CR3)", "image/x-canon-cr3", ["cr3"]],
};

function readAscii(buf, off, len) {
  if (buf.length < off + len) return "";
  return buf.slice(off, off + len).toString("latin1");
}

function matchBuffer(buf, sig) {
  const end = sig.offset + sig.magic.length;
  if (buf.length < end) return false;
  return buf.slice(sig.offset, end).equals(sig.magic);
}

/**
 * Identifica el tipo real de un archivo a partir de su cabecera.
 * @param {Buffer} buf cabecera del archivo (>= 64 bytes recomendado)
 * @returns {{format:string,kind:string,mime:string,ext:string[],container?:string,signatureHex:string,offset:number}|null}
 */
function identify(buf) {
  if (!buf || buf.length < 4) return null;

  // ISO-BMFF: ....ftyp<brand>
  if (readAscii(buf, 4, 4) === "ftyp") {
    const brandRaw = readAscii(buf, 8, 4);
    const brand = FTYP_BRANDS[brandRaw] || FTYP_BRANDS[brandRaw.trim()];
    const [format, mime, ext] = brand || ["ISO-BMFF", "application/octet-stream", ["mp4"]];
    const kind = mime.startsWith("image") ? "image" : mime.startsWith("audio") ? "audio" : "video";
    return {
      format,
      kind,
      mime,
      ext,
      container: "ISO Base Media (ftyp:" + brandRaw.trim() + ")",
      signatureHex: buf.slice(4, 12).toString("hex"),
      offset: 4,
    };
  }

  // QuickTime clásico (moov/mdat/wide/free en el primer box)
  const box = readAscii(buf, 4, 4);
  if (["moov", "mdat", "wide", "free", "skip", "pnot"].includes(box)) {
    return {
      format: "MOV",
      kind: "video",
      mime: "video/quicktime",
      ext: ["mov", "qt"],
      container: "QuickTime",
      signatureHex: buf.slice(4, 8).toString("hex"),
      offset: 4,
    };
  }

  // RIFF (AVI / WEBP)
  if (readAscii(buf, 0, 4) === "RIFF") {
    const form = readAscii(buf, 8, 4);
    if (form === "WEBP")
      return {
        format: "WEBP",
        kind: "image",
        mime: "image/webp",
        ext: ["webp"],
        container: "RIFF",
        signatureHex: buf.slice(0, 12).toString("hex"),
        offset: 0,
      };
    if (form === "AVI ")
      return {
        format: "AVI",
        kind: "video",
        mime: "video/x-msvideo",
        ext: ["avi"],
        container: "RIFF",
        signatureHex: buf.slice(0, 12).toString("hex"),
        offset: 0,
      };
    if (form === "WAVE")
      return {
        format: "WAV",
        kind: "audio",
        mime: "audio/wav",
        ext: ["wav"],
        container: "RIFF",
        signatureHex: buf.slice(0, 12).toString("hex"),
        offset: 0,
      };
  }

  // MPEG-TS: 0x47 cada 188 bytes
  if (buf[0] === 0x47 && buf.length > 376 && buf[188] === 0x47 && buf[376] === 0x47) {
    return {
      format: "MPEG-TS",
      kind: "video",
      mime: "video/mp2t",
      ext: ["ts", "m2ts", "mts"],
      container: "MPEG Transport Stream",
      signatureHex: "47",
      offset: 0,
    };
  }

  for (const sig of SIGNATURES) {
    if (!matchBuffer(buf, sig)) continue;
    if (sig.validate && !sig.validate(buf)) continue;
    return {
      format: sig.format,
      kind: sig.kind,
      mime: sig.mime,
      ext: sig.ext,
      container: sig.container,
      signatureHex: sig.magic.toString("hex"),
      offset: sig.offset,
    };
  }
  return null;
}

const MULTIMEDIA_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "jpe",
  "jfif",
  "png",
  "gif",
  "bmp",
  "dib",
  "tif",
  "tiff",
  "webp",
  "heic",
  "heif",
  "avif",
  "ico",
  "svg",
  "psd",
  "jp2",
  "cr2",
  "cr3",
  "nef",
  "arw",
  "dng",
  "raf",
  "orf",
  "rw2",
  "mp4",
  "m4v",
  "mov",
  "qt",
  "avi",
  "mkv",
  "webm",
  "wmv",
  "asf",
  "3gp",
  "3g2",
  "mpg",
  "mpeg",
  "mpe",
  "m1v",
  "m2v",
  "ts",
  "m2ts",
  "mts",
  "vob",
  "flv",
  "ogv",
  "rm",
  "rmvb",
]);

const GENERIC_EXTENSIONS = new Set([
  "tmp",
  "dat",
  "bin",
  "bak",
  "old",
  "part",
  "cache",
  "db",
  "000",
  "001",
  "log",
  "chk",
  "$$$",
]);

module.exports = { SIGNATURES, FTYP_BRANDS, identify, MULTIMEDIA_EXTENSIONS, GENERIC_EXTENSIONS };
