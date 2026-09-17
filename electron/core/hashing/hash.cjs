"use strict";

const fs = require("fs");
const crypto = require("crypto");

/**
 * Calcula hashes leyendo el archivo en streaming y EXCLUSIVAMENTE en modo lectura.
 * Nunca abre el archivo en escritura ni modifica atributos/timestamps.
 */
async function hashFile(filePath, algos = ["sha256"]) {
  const hashers = algos.map((a) => ({ a, h: crypto.createHash(a) }));
  await new Promise((resolve, reject) => {
    const stream = fs.createReadStream(filePath, { flags: "r", highWaterMark: 1024 * 1024 });
    stream.on("data", (chunk) => hashers.forEach((x) => x.h.update(chunk)));
    stream.on("error", reject);
    stream.on("end", resolve);
  });
  const out = {};
  for (const x of hashers) out[x.a] = x.h.digest("hex");
  out.computedAt = new Date().toISOString();
  return out;
}

function hashBuffer(buf, algo = "sha256") {
  return crypto.createHash(algo).update(buf).digest("hex");
}

function hashString(str, algo = "sha256") {
  return crypto.createHash(algo).update(str, "utf8").digest("hex");
}

module.exports = { hashFile, hashBuffer, hashString };
