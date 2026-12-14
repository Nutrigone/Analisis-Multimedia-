"use strict";

/**
 * Proveedor de atributos de sistema de archivos de Windows (Hidden, System,
 * ReadOnly, Archive). Node no expone los atributos NTFS, por lo que se utiliza
 * un único proceso PowerShell persistente que se consulta por directorio
 * (solo lectura: Get-ChildItem -Force).
 *
 * Si PowerShell no está disponible (p. ej. ejecución en otro sistema operativo),
 * los atributos se marcan como NO DISPONIBLES y nunca se inventan.
 */

const path = require("path");
const { spawn } = require("child_process");

const FLAGS = { READONLY: 0x1, HIDDEN: 0x2, SYSTEM: 0x4, ARCHIVE: 0x20 };
const END = "<<<ENDDIR>>>";

class AttributeProvider {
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
          const sep = line.lastIndexOf("|");
          if (sep <= 0) continue;
          const name = line.slice(0, sep);
          const attr = parseInt(line.slice(sep + 1), 10);
          if (Number.isNaN(attr)) continue;
          map.set(name.toLowerCase(), {
            hidden: !!(attr & FLAGS.HIDDEN),
            system: !!(attr & FLAGS.SYSTEM),
            readOnly: !!(attr & FLAGS.READONLY),
            archive: !!(attr & FLAGS.ARCHIVE),
            raw: attr,
          });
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
      `$ErrorActionPreference='SilentlyContinue'; Get-ChildItem -Force -LiteralPath '${dir}' | ` +
      `ForEach-Object { "{0}|{1}" -f $_.Name, [int]$_.Attributes }; Write-Output '${END}'\n`;
    task.timer = setTimeout(() => {
      if (this.current === task) {
        this.current = null;
        task.resolve(null);
        this._next();
      }
    }, 15000);
    try {
      this.proc.stdin.write(cmd);
    } catch {
      this._fail();
    }
  }

  /** Devuelve un Map nombre->atributos para un directorio, o null si no es determinable. */
  dirAttributes(dir) {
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

  async fileAttributes(filePath) {
    const map = await this.dirAttributes(path.dirname(filePath));
    if (!map) return null;
    return map.get(path.basename(filePath).toLowerCase()) || null;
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

module.exports = { AttributeProvider, FLAGS };
