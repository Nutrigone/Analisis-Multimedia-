"use strict";

/**
 * Detección de ALTERNATE DATA STREAMS (ADS) en volúmenes NTFS (Windows).
 *
 * Node no expone los flujos alternativos, por lo que se consulta un único
 * proceso PowerShell persistente en modo estrictamente de lectura
 * (Get-Item -Stream *). La consulta se realiza por directorio y se cachea.
 *
 * Si el sistema no es Windows o PowerShell no está disponible, la
 * comprobación se marca como NO DISPONIBLE y nunca se inventa un resultado.
 */

const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const { spawn } = require("child_process");

const END = "<<<ENDADS>>>";
const HEADER_BYTES = 512;

class AdsProvider {
  constructor() {
    this.available = process.platform === "win32";
    this.proc = null;
    this.buffer = "";
    this.queue = [];
    this.current = null;
    this.cache = new Map();
    this.cacheOrder = [];
  }

  _start() {
    if (this.proc || !this.available) return;
    try {
      this.proc = spawn(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", "-"],
        {
          windowsHide: true,
        },
      );
    } catch {
      this.available = false;
      return;
    }
    this.proc.stdout.setEncoding("utf8");
    this.proc.stdout.on("data", (chunk) => this._onData(chunk));
    this.proc.on("error", () => this._fail());
    this.proc.on("exit", () => this._fail());
  }

  _fail() {
    this.proc = null;
    const pending = this.current ? [this.current, ...this.queue] : [...this.queue];
    this.current = null;
    this.queue = [];
    pending.forEach((t) => t.resolve(null));
  }

  _onData(chunk) {
    this.buffer += chunk;
    let idx;
    while ((idx = this.buffer.indexOf(END)) !== -1) {
      const block = this.buffer.slice(0, idx);
      this.buffer = this.buffer.slice(idx + END.length);
      const task = this.current;
      this.current = null;
      if (task) {
        const map = new Map();
        for (const line of block.split(/\r?\n/)) {
          const parts = line.split("|");
          if (parts.length < 3) continue;
          const size = Number(parts.pop());
          const stream = parts.pop();
          const name = parts.join("|").trim();
          if (!name || !stream || Number.isNaN(size)) continue;
          const key = name.toLowerCase();
          if (!map.has(key)) map.set(key, []);
          map.get(key).push({ stream: stream.trim(), size });
        }
        clearTimeout(task.timer);
        task.resolve(map);
      }
      this._next();
    }
  }

  _next() {
    if (this.current || this.queue.length === 0) return;
    this._start();
    if (!this.proc) return this._fail();
    const task = this.queue.shift();
    this.current = task;
    const dir = task.dir.replace(/'/g, "''");
    const cmd =
      `$ErrorActionPreference='SilentlyContinue'; ` +
      `Get-ChildItem -Force -File -LiteralPath '${dir}' | ForEach-Object { $n = $_.Name; ` +
      `Get-Item -Force -LiteralPath $_.FullName -Stream * | Where-Object { $_.Stream -ne ':$DATA' } | ` +
      `ForEach-Object { "{0}|{1}|{2}" -f $n, $_.Stream, [int64]$_.Length } }; Write-Output '${END}'\n`;
    task.timer = setTimeout(() => {
      if (this.current === task) {
        this.current = null;
        task.resolve(null);
        this._next();
      }
    }, 20000);
    try {
      this.proc.stdin.write(cmd);
    } catch {
      this._fail();
    }
  }

  /** Map nombre->flujos de un directorio, o null si no es determinable. */
  dirStreams(dir) {
    if (!this.available) return Promise.resolve(null);
    if (this.cache.has(dir)) return Promise.resolve(this.cache.get(dir));
    return new Promise((resolve) => {
      this.queue.push({
        dir,
        resolve: (map) => {
          this.cache.set(dir, map);
          this.cacheOrder.push(dir);
          if (this.cacheOrder.length > 64) this.cache.delete(this.cacheOrder.shift());
          resolve(map);
        },
      });
      this._next();
    });
  }

  /**
   * Flujos alternativos de un archivo concreto.
   * @returns {Promise<null|{stream:string,size:number}[]>} null = NO DETERMINABLE
   */
  async fileStreams(filePath) {
    const map = await this.dirStreams(path.dirname(filePath));
    if (!map) return null;
    return map.get(path.basename(filePath).toLowerCase()) || [];
  }

  dispose() {
    if (this.proc) {
      try {
        this.proc.stdin.end();
        this.proc.kill();
      } catch {
        /* noop */
      }
      this.proc = null;
    }
  }
}

/**
 * Lee la cabecera de un flujo alternativo en modo lectura.
 * @returns {Promise<Buffer>} buffer vacío si no se puede leer.
 */
async function readStreamHeader(filePath, streamName, size) {
  const target = `${filePath}:${streamName}`;
  let fd = null;
  try {
    fd = await fsp.open(target, "r");
    const buf = Buffer.alloc(Math.min(HEADER_BYTES, Math.max(1, Number(size) || HEADER_BYTES)));
    const r = await fd.read(buf, 0, buf.length, 0);
    return buf.slice(0, r.bytesRead);
  } catch {
    return Buffer.alloc(0);
  } finally {
    if (fd) await fd.close().catch(() => {});
  }
}

module.exports = { AdsProvider, readStreamHeader };
