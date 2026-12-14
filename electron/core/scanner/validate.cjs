"use strict";

const fsp = require("fs").promises;

/**
 * Validación estructural mínima y no destructiva.
 * Devuelve { state, detail } con estados:
 * VALIDO | PARCIALMENTE_VALIDO | POSIBLEMENTE_CORRUPTO | NO_VALIDABLE
 */
async function validateStructure(filePath, detected, size) {
  if (!detected) return { state: "NO_VALIDABLE", detail: "Sin firma binaria reconocida." };
  if (size === 0) return { state: "POSIBLEMENTE_CORRUPTO", detail: "Archivo de tamaño 0 bytes." };

  let fd;
  try {
    fd = await fsp.open(filePath, "r");
    const tailLen = Math.min(size, 4096);
    const tail = Buffer.alloc(tailLen);
    await fd.read(tail, 0, tailLen, Math.max(0, size - tailLen));

    switch (detected.format) {
      case "JPEG": {
        const ok = tail.includes(Buffer.from([0xff, 0xd9]));
        return ok
          ? { state: "VALIDO", detail: "Cabecera SOI y marcador final EOI (FFD9) presentes." }
          : {
              state: "PARCIALMENTE_VALIDO",
              detail: "Cabecera JPEG válida; no se localiza el marcador final EOI (FFD9).",
            };
      }
      case "PNG": {
        const ok = tail.includes(Buffer.from("IEND"));
        return ok
          ? { state: "VALIDO", detail: "Firma PNG y chunk final IEND presentes." }
          : {
              state: "PARCIALMENTE_VALIDO",
              detail: "Firma PNG válida; no se localiza el chunk IEND.",
            };
      }
      case "GIF87a":
      case "GIF89a": {
        const ok = tail[tail.length - 1] === 0x3b;
        return ok
          ? { state: "VALIDO", detail: "Cabecera GIF y terminador 0x3B presentes." }
          : {
              state: "PARCIALMENTE_VALIDO",
              detail: "Cabecera GIF válida; terminador 0x3B ausente.",
            };
      }
      case "AVI":
      case "WEBP":
      case "WAV": {
        const head = Buffer.alloc(12);
        await fd.read(head, 0, 12, 0);
        const declared = head.readUInt32LE(4) + 8;
        const diff = Math.abs(declared - size);
        if (diff <= 2)
          return {
            state: "VALIDO",
            detail: `Tamaño RIFF declarado (${declared}) coincide con el tamaño real.`,
          };
        return {
          state: "PARCIALMENTE_VALIDO",
          detail: `Tamaño RIFF declarado (${declared} bytes) distinto del tamaño real (${size} bytes).`,
        };
      }
      default:
        break;
    }

    if (detected.container && detected.container.startsWith("ISO Base Media")) {
      // Recorrer boxes de primer nivel y comprobar que cubren el archivo.
      let pos = 0;
      let boxes = 0;
      let sawMoov = false;
      while (pos < size && boxes < 64) {
        const head = Buffer.alloc(16);
        const r = await fd.read(head, 0, 16, pos);
        if (r.bytesRead < 8) break;
        let boxSize = head.readUInt32BE(0);
        const type = head.toString("latin1", 4, 8);
        if (boxSize === 1) boxSize = Number(head.readBigUInt64BE(8));
        else if (boxSize === 0) boxSize = size - pos;
        if (boxSize < 8) break;
        if (type === "moov") sawMoov = true;
        pos += boxSize;
        boxes++;
      }
      if (pos === size && sawMoov)
        return {
          state: "VALIDO",
          detail: "Cadena de boxes ISO-BMFF consistente y box 'moov' presente.",
        };
      if (sawMoov)
        return {
          state: "PARCIALMENTE_VALIDO",
          detail:
            "Box 'moov' presente; la cadena de boxes no cubre exactamente el tamaño del archivo.",
        };
      if (pos > size)
        return {
          state: "POSIBLEMENTE_CORRUPTO",
          detail: "Un box ISO-BMFF declara un tamaño superior al del archivo.",
        };
      return {
        state: "PARCIALMENTE_VALIDO",
        detail: "Estructura ISO-BMFF reconocida sin box 'moov' localizado.",
      };
    }

    return {
      state: "PARCIALMENTE_VALIDO",
      detail: "Firma reconocida; sin validación estructural específica para este formato.",
    };
  } catch (e) {
    return { state: "NO_VALIDABLE", detail: `No se pudo validar: ${e.message}` };
  } finally {
    if (fd) await fd.close().catch(() => {});
  }
}

module.exports = { validateStructure };
