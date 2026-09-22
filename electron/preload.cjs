"use strict";

const { contextBridge, ipcRenderer } = require("electron");

const invoke = (channel, payload) => ipcRenderer.invoke(channel, payload);

contextBridge.exposeInMainWorld("forense", {
  isDesktop: true,
  info: () => invoke("app:info"),
  pickFolder: () => invoke("dialog:pickFolder"),
  listDrives: () => invoke("fs:drives"),
  start: (params) => invoke("analysis:start", params),
  pause: () => invoke("analysis:pause"),
  resume: () => invoke("analysis:resume"),
  cancel: () => invoke("analysis:cancel"),
  status: () => invoke("analysis:status"),
  resumeAnalysis: (id) => invoke("analysis:resumeSaved", id),
  queryFiles: (q) => invoke("data:queryFiles", q),
  fileDetail: (id) => invoke("data:fileDetail", id),
  thumbnail: (id) => invoke("data:thumbnail", id),
  summary: (analysisId) => invoke("data:summary", analysisId),
  history: () => invoke("data:history"),
  logs: (analysisId) => invoke("data:logs", analysisId),
  errors: (analysisId) => invoke("data:errors", analysisId),
  getSettings: () => invoke("config:get"),
  saveSettings: (v) => invoke("config:set", v),
  generateReports: (p) => invoke("report:generate", p),
  revealPath: (p) => invoke("shell:reveal", p),
  openPath: (p) => invoke("shell:open", p),
  onProgress: (cb) => {
    const handler = (_e, payload) => cb(payload);
    ipcRenderer.on("analysis:progress", handler);
    return () => ipcRenderer.removeListener("analysis:progress", handler);
  },
});
