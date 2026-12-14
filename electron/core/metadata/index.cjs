"use strict";

/**
 * Extracción de metadatos en modo lectura.
 * Todo dato extraído indica siempre su ORIGEN (campo `source`).
 */

const fs = require("fs").promises;

// ---------------------------------------------------------------- utilidades
function readChunk(fd, length, position) {
  const buf = Buffer.alloc(length);
  return fd.read(buf, 0, length, position).then((r) => buf.slice(0, r.bytesRead));
}

// ---------------------------------------------------------------- EXIF (TIFF)
const EXIF_TAGS = {
  0x010f: "Make",
  0x0110: "Model",
  0x0131: "Software",
  0x0112: "Orientation",
  0x0132: "DateTime",
  0x8827: "ISO",
  0x829a: "ExposureTime",
  0x829d: "FNumber",
  0x920a: "FocalLength",
  0x9003: "DateTimeOriginal",
  0x9004: "DateTimeDigitized",
  0xa002: "ExifImageWidth",
  0xa003: "ExifImageHeight",
  0xa001: "ColorSpace",
  0xa434: "LensModel",
  0x8769: "__exifIFD",
  0x8825: "__gpsIFD",
};

const GPS_TAGS = {
  1: "GPSLatitudeRef",
  2: "GPSLatitude",
  3: "GPSLongitudeRef",
  4: "GPSLongitude",
  5: "GPSAltitudeRef",
  6: "GPSAltitude",
};

function parseTiff(buf) {
  const out = {};
  if (buf.length < 8) return out;
  const le = buf.toString("latin1", 0, 2) === "II";
  const u16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const u32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));

  function value(type, count, offset) {
    const sizes = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    const size = (sizes[type] || 1) * count;
    let pos = offset;
    if (size > 4) {
      pos = u32(offset);
      if (pos + size > buf.length) return null;
    }
    try {
      if (type === 2)
        return buf
          .toString("latin1", pos, pos + count)
          .replace(/\0+$/, "")
          .trim();
      if (type === 3)
        return count === 1 ? u16(pos) : Array.from({ length: count }, (_, i) => u16(pos + i * 2));
      if (type === 4)
        return count === 1 ? u32(pos) : Array.from({ length: count }, (_, i) => u32(pos + i * 4));
      if (type === 5 || type === 10) {
        const rat = (p) => {
          const n = type === 5 ? u32(p) : le ? buf.readInt32LE(p) : buf.readInt32BE(p);
          const d = type === 5 ? u32(p + 4) : le ? buf.readInt32LE(p + 4) : buf.readInt32BE(p + 4);
          return d === 0 ? 0 : n / d;
        };
        return count === 1 ? rat(pos) : Array.from({ length: count }, (_, i) => rat(pos + i * 8));
      }
      if (type === 1 || type === 7)
        return count === 1 ? buf[pos] : Array.from(buf.slice(pos, pos + count));
    } catch {
      return null;
    }
    return null;
  }

  function ifd(offset, tags, target) {
    if (offset + 2 > buf.length) return;
    const n = u16(offset);
    for (let i = 0; i < n; i++) {
      const e = offset + 2 + i * 12;
      if (e + 12 > buf.length) return;
      const tag = u16(e);
      const name = tags[tag];
      if (!name) continue;
      const v = value(u16(e + 2), u32(e + 4), e + 8);
      if (v === null) continue;
      if (name === "__exifIFD") ifd(v, EXIF_TAGS, target);
      else if (name === "__gpsIFD") ifd(v, GPS_TAGS, target);
      else target[name] = v;
    }
  }

  try {
    ifd(u32(4), EXIF_TAGS, out);
  } catch {
    /* metadatos no interpretables */
  }

  if (Array.isArray(out.GPSLatitude) && Array.isArray(out.GPSLongitude)) {
    const dms = (a) => a[0] + a[1] / 60 + a[2] / 3600;
    let lat = dms(out.GPSLatitude);
    let lon = dms(out.GPSLongitude);
    if (out.GPSLatitudeRef === "S") lat = -lat;
    if (out.GPSLongitudeRef === "W") lon = -lon;
    out.GPSDecimal = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
  }
  return out;
}

async function jpegMetadata(fd, size) {
  const meta = { source: "Cabeceras JPEG" };
  let pos = 2;
  const limit = Math.min(size, 6 * 1024 * 1024);
  while (pos < limit) {
    const head = await readChunk(fd, 4, pos);
    if (head.length < 4 || head[0] !== 0xff) break;
    const marker = head[1];
    const len = head.readUInt16BE(2);
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      pos += 2;
      continue;
    }
    if (marker === 0xda) break; // inicio de datos comprimidos
    if (marker === 0xe1) {
      const seg = await readChunk(fd, Math.min(len - 2, 128 * 1024), pos + 4);
      if (seg.toString("latin1", 0, 6) === "Exif\0\0") {
        Object.assign(meta, parseTiff(seg.slice(6)));
        meta.exifSource = "EXIF APP1";
      }
    }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      const sof = await readChunk(fd, 7, pos + 4);
      if (sof.length >= 5) {
        meta.height = sof.readUInt16BE(1);
        meta.width = sof.readUInt16BE(3);
        meta.dimensionsSource = "SOF JPEG";
      }
    }
    pos += 2 + len;
  }
  return meta;
}

async function pngMetadata(fd) {
  const buf = await readChunk(fd, 33, 0);
  if (buf.length < 24) return {};
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    dimensionsSource: "Chunk IHDR (PNG)",
    source: "PNG",
  };
}

async function gifMetadata(fd) {
  const buf = await readChunk(fd, 10, 0);
  if (buf.length < 10) return {};
  return {
    width: buf.readUInt16LE(6),
    height: buf.readUInt16LE(8),
    dimensionsSource: "Logical Screen Descriptor (GIF)",
    source: "GIF",
  };
}

async function bmpMetadata(fd) {
  const buf = await readChunk(fd, 26, 0);
  if (buf.length < 26) return {};
  return {
    width: buf.readInt32LE(18),
    height: Math.abs(buf.readInt32LE(22)),
    dimensionsSource: "BITMAPINFOHEADER",
    source: "BMP",
  };
}

async function webpMetadata(fd) {
  const buf = await readChunk(fd, 30, 0);
  if (buf.length < 30) return {};
  const chunk = buf.toString("latin1", 12, 16);
  if (chunk === "VP8X")
    return {
      width: buf.readUIntLE(24, 3) + 1,
      height: buf.readUIntLE(27, 3) + 1,
      dimensionsSource: "VP8X (WEBP)",
      source: "WEBP",
    };
  if (chunk === "VP8 ")
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
      dimensionsSource: "VP8 (WEBP)",
      source: "WEBP",
    };
  return { source: "WEBP" };
}

async function tiffMetadata(fd, size) {
  const buf = await readChunk(fd, Math.min(size, 128 * 1024), 0);
  const tags = parseTiff(buf);
  return { ...tags, source: "TIFF/EXIF", width: tags.ExifImageWidth, height: tags.ExifImageHeight };
}

// ---------------------------------------------------------------- ISO-BMFF
async function isoMetadata(fd, size) {
  const meta = { source: "Cabeceras ISO-BMFF / QuickTime" };
  const MAX = Math.min(size, 64 * 1024 * 1024);

  async function walk(start, end, depth) {
    let pos = start;
    while (pos < end && depth < 6) {
      const head = await readChunk(fd, 16, pos);
      if (head.length < 8) return;
      let boxSize = head.readUInt32BE(0);
      const type = head.toString("latin1", 4, 8);
      let headerSize = 8;
      if (boxSize === 1) {
        boxSize = Number(head.readBigUInt64BE(8));
        headerSize = 16;
      } else if (boxSize === 0) boxSize = end - pos;
      if (boxSize < headerSize) return;

      if (["moov", "trak", "mdia", "udta"].includes(type)) {
        await walk(pos + headerSize, Math.min(pos + boxSize, end), depth + 1);
      } else if (type === "mvhd") {
        const b = await readChunk(fd, Math.min(boxSize - headerSize, 120), pos + headerSize);
        const v = b[0];
        if (v === 1 && b.length >= 32) {
          meta.creationTime = isoDate(Number(b.readBigUInt64BE(4)));
          meta.modificationTime = isoDate(Number(b.readBigUInt64BE(12)));
          const ts = b.readUInt32BE(20);
          meta.duration = ts ? Number(b.readBigUInt64BE(24)) / ts : undefined;
        } else if (b.length >= 20) {
          meta.creationTime = isoDate(b.readUInt32BE(4));
          meta.modificationTime = isoDate(b.readUInt32BE(8));
          const ts = b.readUInt32BE(12);
          meta.duration = ts ? b.readUInt32BE(16) / ts : undefined;
        }
        meta.durationSource = "Box mvhd";
      } else if (type === "tkhd") {
        const b = await readChunk(fd, Math.min(boxSize - headerSize, 92), pos + headerSize);
        const v = b[0];
        const off = v === 1 ? 88 : 76;
        if (b.length >= off + 8) {
          const w = b.readUInt32BE(off) / 65536;
          const hgt = b.readUInt32BE(off + 4) / 65536;
          if (w > 0 && hgt > 0 && (!meta.width || w > meta.width)) {
            meta.width = Math.round(w);
            meta.height = Math.round(hgt);
            meta.dimensionsSource = "Box tkhd";
          }
        }
      } else if (type === "hdlr") {
        const b = await readChunk(fd, Math.min(boxSize - headerSize, 32), pos + headerSize);
        const handler = b.toString("latin1", 8, 12);
        if (handler === "vide") meta.hasVideoTrack = true;
        if (handler === "soun") meta.hasAudioTrack = true;
      } else if (type === "stsd") {
        const b = await readChunk(fd, Math.min(boxSize - headerSize, 64), pos + headerSize);
        if (b.length >= 16) {
          const codec = b.toString("latin1", 12, 16).replace(/[^\x20-\x7e]/g, "");
          if (codec) meta.codecs = [...new Set([...(meta.codecs || []), codec])];
        }
      }
      pos += boxSize;
      if (pos > MAX) return;
    }
  }

  function isoDate(seconds) {
    if (!seconds) return undefined;
    return new Date((seconds - 2082844800) * 1000).toISOString();
  }

  await walk(0, MAX, 0);
  if (meta.codecs) meta.codec = meta.codecs.join(", ");
  return meta;
}

async function riffAviMetadata(fd, size) {
  const buf = await readChunk(fd, Math.min(size, 4096), 0);
  const idx = buf.indexOf(Buffer.from("avih"));
  const meta = { source: "Cabecera RIFF/AVI" };
  if (idx > 0 && buf.length > idx + 48) {
    const microsPerFrame = buf.readUInt32LE(idx + 8);
    const totalFrames = buf.readUInt32LE(idx + 24);
    meta.fps = microsPerFrame ? +(1e6 / microsPerFrame).toFixed(3) : undefined;
    meta.duration = microsPerFrame ? (totalFrames * microsPerFrame) / 1e6 : undefined;
    meta.width = buf.readUInt32LE(idx + 40);
    meta.height = buf.readUInt32LE(idx + 44);
    meta.dimensionsSource = "Chunk avih";
    meta.durationSource = "Chunk avih";
  }
  return meta;
}

/**
 * @param {string} filePath
 * @param {{format:string,kind:string}} detected
 * @param {number} size
 */
async function extractMetadata(filePath, detected, size) {
  let fd;
  try {
    fd = await fs.open(filePath, "r");
    const f = detected.format;
    if (f === "JPEG") return await jpegMetadata(fd, size);
    if (f === "PNG") return await pngMetadata(fd);
    if (f.startsWith("GIF")) return await gifMetadata(fd);
    if (f === "BMP") return await bmpMetadata(fd);
    if (f === "WEBP") return await webpMetadata(fd);
    if (f.startsWith("TIFF") || f.includes("RAW")) return await tiffMetadata(fd, size);
    if (["MP4", "MOV", "M4V", "3GP", "3G2", "HEIC", "HEIF", "AVIF", "ISO-BMFF"].includes(f))
      return await isoMetadata(fd, size);
    if (f === "AVI") return await riffAviMetadata(fd, size);
    return { source: "No disponible para este formato" };
  } catch (e) {
    return { error: String(e.message || e) };
  } finally {
    if (fd) await fd.close().catch(() => {});
  }
}

module.exports = { extractMetadata, parseTiff };
