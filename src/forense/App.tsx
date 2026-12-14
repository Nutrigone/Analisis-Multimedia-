import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Database,
  Download,
  ExternalLink,
  FileSearch,
  Filter,
  FolderOpen,
  FolderSearch,
  Gauge,
  HardDrive,
  History as HistoryIcon,
  Home,
  Image as ImageIcon,
  Info,
  Pause,
  PieChart,
  Play,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Video,
} from "lucide-react";

import {
  api,
  isDesktop,
  DEFAULT_OPTIONS,
  NOT_IMPLEMENTED,
  formatBytes,
  formatDate,
  type AppInfo,
  type FileDetail,
  type FileRow,
  type HistoryRow,
  type LogRow,
  type Options,
  type Query,
  type Status,
  type SummaryData,
} from "./api";

type View =
  | "inicio"
  | "nuevo"
  | "progreso"
  | "graficas"
  | "galeria"
  | "historial"
  | "configuracion"
  | "ayuda";

const NAV: { id: View; label: string; icon: typeof Home }[] = [
  { id: "inicio", label: "Menú principal", icon: Home },
  { id: "nuevo", label: "Nuevo análisis", icon: FolderSearch },
  { id: "progreso", label: "Progreso", icon: Activity },
  { id: "graficas", label: "Gráficas por tipo", icon: PieChart },
  { id: "galeria", label: "Galería y resultados", icon: ImageIcon },
  { id: "historial", label: "Historial", icon: HistoryIcon },
  { id: "configuracion", label: "Configuración", icon: SettingsIcon },
  { id: "ayuda", label: "Ayuda y limitaciones", icon: Info },
];

/* ------------------------------ primitivas ------------------------------ */

function Panel({
  title,
  children,
  actions,
}: {
  title?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card text-card-foreground shadow-sm">
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
          <h2 className="text-sm font-semibold uppercase tracking-wide">{title}</h2>
          <div className="flex items-center gap-2">{actions}</div>
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

function Btn({
  children,
  onClick,
  variant = "primary",
  disabled,
  title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "danger";
  disabled?: boolean;
  title?: string;
}) {
  const styles = {
    primary: "bg-primary text-primary-foreground hover:bg-primary/90",
    ghost: "border border-border bg-background hover:bg-accent hover:text-accent-foreground",
    danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  }[variant];
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 ${styles}`}
    >
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

const inputCls =
  "w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

function Check({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="flex items-start gap-2 rounded-md border border-border px-2.5 py-2 text-sm">
      <input
        type="checkbox"
        className="mt-0.5 accent-[var(--primary)]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  icon?: typeof Home;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        {Icon && <Icon className="h-3.5 w-3.5" />} {label}
      </div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function Tag({
  children,
  tone = "muted",
}: {
  children: React.ReactNode;
  tone?: "muted" | "warn" | "ok" | "bad";
}) {
  const t = {
    muted: "bg-muted text-muted-foreground",
    warn: "bg-chart-4/20 text-foreground border border-chart-4",
    ok: "bg-chart-2/20 text-foreground border border-chart-2",
    bad: "bg-destructive/15 text-foreground border border-destructive",
  }[tone];
  return (
    <span
      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${t}`}
    >
      {children}
    </span>
  );
}

/* --------------------------------- app --------------------------------- */

export default function App() {
  const bridge = useMemo(() => api(), []);
  const [view, setView] = useState<View>("inicio");
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [options, setOptions] = useState<Options>(DEFAULT_OPTIONS);
  const [activeAnalysis, setActiveAnalysis] = useState<string | null>(null);

  useEffect(() => {
    bridge
      .info()
      .then(setInfo)
      .catch(() => {});
    bridge
      .status()
      .then(setStatus)
      .catch(() => {});
    bridge
      .getSettings()
      .then((o) => setOptions({ ...DEFAULT_OPTIONS, ...o }))
      .catch(() => {});
    const off = bridge.onProgress((s) => {
      setStatus(s);
      if (s.analysisId) setActiveAnalysis(s.analysisId);
    });
    return off;
  }, [bridge]);

  const desktop = isDesktop();

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground">
        <div className="border-b border-sidebar-border px-4 py-4">
          <div className="flex items-center gap-2 text-sidebar-primary">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-widest">Análisis multimedia</span>
          </div>
          <p className="mt-1 text-[11px] leading-tight text-muted-foreground">
            Digital Multimedia Forensic Analysis
          </p>
        </div>
        <nav className="flex-1 space-y-1 p-2">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setView(n.id)}
              className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                view === n.id
                  ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                  : "hover:bg-sidebar-accent/60"
              }`}
            >
              <n.icon className="h-4 w-4" /> {n.label}
            </button>
          ))}
        </nav>
        <div className="space-y-1 border-t border-sidebar-border p-3 text-[11px] text-muted-foreground">
          <div>
            Aplicación v{info?.appVersion ?? "1.0.0"} · Motor v{info?.engineVersion ?? "1.0.0"}
          </div>
          <div>Modo lectura · Sin conexión</div>
          <div>{desktop ? "Motor local activo" : "MODO DEMOSTRACIÓN (sin motor)"}</div>
        </div>
      </aside>

      <main className="flex-1 overflow-x-hidden">
        <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-3">
          <div>
            <h1 className="text-sm font-bold uppercase tracking-wider">
              {NAV.find((n) => n.id === view)?.label}
            </h1>
            <p className="text-xs text-muted-foreground">
              Estado del motor: {status?.state ?? "INACTIVO"}
              {activeAnalysis ? ` · Análisis ${activeAnalysis.slice(0, 8)}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {!desktop && (
              <div className="flex items-center gap-2 rounded-md border border-chart-4 bg-chart-4/15 px-3 py-1.5 text-xs">
                <AlertTriangle className="h-4 w-4" />
                Previsualización con datos ficticios. El análisis real se ejecuta en la aplicación
                de escritorio.
              </div>
            )}
            <a
              href="https://github.com/Nutrigone/Analisis-Multimedia-/releases"

              title="GitHub Releases"
              className="inline-flex shrink-0 items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Download className="h-4 w-4" />
              Versiones y descargas
            </a>
          </div>
        </header>

        <div className="p-6">
          {view === "inicio" && <HomeView status={status} info={info} go={setView} />}
          {view === "nuevo" && (
            <NewAnalysis
              options={options}
              setOptions={setOptions}
              onStarted={(id) => {
                setActiveAnalysis(id);
                setView("progreso");
              }}
            />
          )}
          {view === "progreso" && <Progress status={status} setStatus={setStatus} go={setView} />}
          {view === "graficas" && <Charts analysisId={activeAnalysis} />}
          {view === "galeria" && <Gallery analysisId={activeAnalysis} />}
          {view === "historial" && (
            <HistoryView
              onOpen={(id) => {
                setActiveAnalysis(id);
                setView("galeria");
              }}
              setStatus={setStatus}
              go={setView}
            />
          )}
          {view === "configuracion" && (
            <SettingsView options={options} setOptions={setOptions} info={info} />
          )}
          {view === "ayuda" && <Help info={info} />}
        </div>
      </main>
    </div>
  );
}

/* ------------------------------ menú principal ------------------------------ */

function HomeView({
  status,
  info,
  go,
}: {
  status: Status | null;
  info: AppInfo | null;
  go: (v: View) => void;
}) {
  const s = status?.stats;
  return (
    <div className="space-y-6">
      <Panel title="Punto de partida">
        <div className="grid gap-3 md:grid-cols-3">
          <Btn onClick={() => go("nuevo")}>
            <FolderSearch className="h-4 w-4" /> Iniciar nuevo análisis
          </Btn>
          <Btn variant="ghost" onClick={() => go("galeria")}>
            <ImageIcon className="h-4 w-4" /> Ver resultados
          </Btn>
          <Btn variant="ghost" onClick={() => go("historial")}>
            <HistoryIcon className="h-4 w-4" /> Historial de análisis
          </Btn>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          La aplicación trabaja exclusivamente en modo lectura y sin conexión a red. No modifica
          archivos, atributos ni marcas temporales del equipo analizado. Todos los resultados
          describen hechos técnicos observados, sin valoraciones ni conclusiones.
        </p>
      </Panel>

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Archivos analizados" value={s?.filesAnalyzed ?? 0} icon={FileSearch} />
        <Stat label="Imágenes" value={s?.images ?? 0} icon={ImageIcon} />
        <Stat label="Vídeos" value={s?.videos ?? 0} icon={Video} />
        <Stat label="Discrepancias" value={s?.mismatch ?? 0} icon={AlertTriangle} />
      </div>

      <Panel title="Entorno de ejecución">
        <dl className="grid gap-2 text-xs md:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Equipo</dt>
            <dd>{info?.system?.hostname ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Sistema</dt>
            <dd>
              {info?.system?.platform} {info?.system?.release}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Carpeta de datos</dt>
            <dd className="break-all">{info?.dataDir ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Núcleos disponibles</dt>
            <dd>{info?.system?.cpus ?? "—"}</dd>
          </div>
        </dl>
      </Panel>
    </div>
  );
}

/* ------------------------------ nuevo análisis ------------------------------ */

function NewAnalysis({
  options,
  setOptions,
  onStarted,
}: {
  options: Options;
  setOptions: (o: Options) => void;
  onStarted: (id: string) => void;
}) {
  const bridge = useMemo(() => api(), []);
  const [locations, setLocations] = useState<string[]>([]);
  const [drives, setDrives] = useState<{ path: string; kind: string }[]>([]);
  const [caseRef, setCaseRef] = useState("");
  const [evidenceRef, setEvidenceRef] = useState("");
  const [analyst, setAnalyst] = useState("");
  const [notes, setNotes] = useState("");
  const [exclusion, setExclusion] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    bridge
      .listDrives()
      .then(setDrives)
      .catch(() => {});
  }, [bridge]);

  const set = <K extends keyof Options>(k: K, v: Options[K]) => setOptions({ ...options, [k]: v });

  const add = async () => {
    const picked = await bridge.pickFolder();
    setLocations((l) => Array.from(new Set([...l, ...picked])));
  };

  const start = async () => {
    setError(null);
    if (!locations.length) return setError("Seleccione al menos una ubicación a analizar.");
    if (!caseRef.trim() || !analyst.trim())
      return setError("Indique la referencia del atestado y el analista responsable.");
    try {
      const r = await bridge.start({
        caseRef,
        evidenceRef,
        analyst,
        notes,
        locations: locations.map((p) => ({ path: p, kind: "CARPETA" })),
        options,
      });
      onStarted(r.analysisId);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "No se ha podido iniciar el análisis.");
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
      <div className="space-y-6">
        <Panel title="Identificación del caso">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Referencia de atestado / diligencia *">
              <input
                className={inputCls}
                value={caseRef}
                onChange={(e) => setCaseRef(e.target.value)}
              />
            </Field>
            <Field label="Referencia de evidencia">
              <input
                className={inputCls}
                value={evidenceRef}
                onChange={(e) => setEvidenceRef(e.target.value)}
              />
            </Field>
            <Field label="Analista responsable *">
              <input
                className={inputCls}
                value={analyst}
                onChange={(e) => setAnalyst(e.target.value)}
              />
            </Field>
            <Field label="Observaciones">
              <input
                className={inputCls}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </div>
        </Panel>

        <Panel
          title="Ubicaciones a analizar"
          actions={
            <Btn variant="ghost" onClick={add}>
              <FolderSearch className="h-4 w-4" /> Añadir carpeta
            </Btn>
          }
        >
          <div className="mb-4 rounded-md border border-border bg-muted/30 p-3">
            <Field label="Búsqueda por palabra clave (opcional)">
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input
                  className={inputCls}
                  value={options.keyword}
                  onChange={(e) => set("keyword", e.target.value)}
                  placeholder="Ejemplo: vacaciones, IMG_, 2024 (separe varias con comas)"
                />
              </div>
            </Field>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              Si se deja en blanco se examina todo el contenido de las ubicaciones. Si se indican
              palabras, solo se examinan los archivos cuya ruta completa o nombre contenga alguna de
              ellas (sin distinguir mayúsculas).
            </p>
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {drives.map((d) => (
              <Btn
                key={d.path}
                variant="ghost"
                onClick={() => setLocations((l) => Array.from(new Set([...l, d.path])))}
              >
                <HardDrive className="h-4 w-4" /> {d.path}
              </Btn>
            ))}
          </div>
          {locations.length === 0 ? (
            <p className="text-xs text-muted-foreground">Sin ubicaciones seleccionadas.</p>
          ) : (
            <ul className="space-y-1 text-xs">
              {locations.map((p) => (
                <li
                  key={p}
                  className="flex items-center justify-between gap-2 rounded border border-border px-2 py-1"
                >
                  <span className="break-all">{p}</span>
                  <button
                    className="text-destructive"
                    onClick={() => setLocations((l) => l.filter((x) => x !== p))}
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-end gap-2">
            <Field label="Excluir ruta">
              <input
                className={inputCls}
                value={exclusion}
                onChange={(e) => setExclusion(e.target.value)}
                placeholder="C:\\Windows\\WinSxS"
              />
            </Field>
            <Btn
              variant="ghost"
              onClick={() => {
                if (exclusion.trim()) {
                  set("exclusions", [...options.exclusions, exclusion.trim()]);
                  setExclusion("");
                }
              }}
            >
              Añadir exclusión
            </Btn>
          </div>
          {options.exclusions.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs">
              {options.exclusions.map((p) => (
                <li
                  key={p}
                  className="flex items-center justify-between rounded border border-border px-2 py-1"
                >
                  <span className="break-all">{p}</span>
                  <button
                    className="text-destructive"
                    onClick={() =>
                      set(
                        "exclusions",
                        options.exclusions.filter((x) => x !== p),
                      )
                    }
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title="Modo y opciones">
          <div className="mb-3 flex gap-2">
            {(["RAPIDO", "COMPLETO"] as const).map((m) => (
              <button
                key={m}
                onClick={() => set("mode", m)}
                className={`flex-1 rounded-md border px-3 py-2 text-sm ${options.mode === m ? "border-primary bg-primary/10 font-semibold" : "border-border"}`}
              >
                {m === "RAPIDO"
                  ? "Rápido (identificación y hash)"
                  : "Completo (validación y metadatos)"}
              </button>
            ))}
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            <Check
              label="Identificación por firma binaria"
              checked={options.signatures}
              onChange={(v) => set("signatures", v)}
            />
            <Check label="Imágenes" checked={options.images} onChange={(v) => set("images", v)} />
            <Check label="Vídeos" checked={options.videos} onChange={(v) => set("videos", v)} />
            <Check
              label="Archivos ocultos y de sistema"
              checked={options.hidden}
              onChange={(v) => set("hidden", v)}
            />
            <Check
              label="Archivos sin extensión"
              checked={options.noExtension}
              onChange={(v) => set("noExtension", v)}
            />
            <Check
              label="Extensión no coincidente con la firma"
              checked={options.mismatch}
              onChange={(v) => set("mismatch", v)}
            />
            <Check
              label="Extracción de metadatos"
              checked={options.metadata}
              onChange={(v) => set("metadata", v)}
            />
            <Check
              label="Detección de duplicados (SHA-256)"
              checked={options.duplicates}
              onChange={(v) => set("duplicates", v)}
            />
            <Check
              label="Cachés y artefactos"
              checked={options.caches}
              onChange={(v) => set("caches", v)}
            />
            <Check
              label="Miniaturas"
              checked={options.thumbnails}
              onChange={(v) => set("thumbnails", v)}
            />
            <Check label="SHA-256" checked={options.sha256} onChange={(v) => set("sha256", v)} />
            <Check label="MD5" checked={options.md5} onChange={(v) => set("md5", v)} />
            <Check label="SHA-1" checked={options.sha1} onChange={(v) => set("sha1", v)} />
            <Check
              label="Registro de auditoría"
              checked={options.audit}
              onChange={(v) => set("audit", v)}
            />
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <Field label="Hilos (0 = automático)">
              <input
                type="number"
                min={0}
                max={32}
                className={inputCls}
                value={options.threads}
                onChange={(e) => set("threads", Number(e.target.value))}
              />
            </Field>
            <Field label="Tamaño máximo para hash en bytes (0 = sin límite)">
              <input
                type="number"
                min={0}
                className={inputCls}
                value={options.maxFileHashSize}
                onChange={(e) => set("maxFileHashSize", Number(e.target.value))}
              />
            </Field>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Modo lectura y funcionamiento sin conexión son obligatorios y no pueden desactivarse.
            ADS no implementado en esta versión.
          </p>
        </Panel>

        {error && (
          <div className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-sm">
            {error}
          </div>
        )}
        <Btn onClick={start}>
          <Play className="h-4 w-4" /> Iniciar análisis
        </Btn>
      </div>
    </div>
  );
}

/* --------------------------------- progreso --------------------------------- */

function Progress({
  status,
  setStatus,
  go,
}: {
  status: Status | null;
  setStatus: (s: Status) => void;
  go: (v: View) => void;
}) {
  const bridge = useMemo(() => api(), []);
  const s = status?.stats;
  const completed = status?.state === "FINALIZADO";
  const processed = s?.filesProcessed ?? s?.filesAnalyzed ?? 0;
  const pct = completed
    ? 100
    : s?.filesSeen
      ? Math.min(99, Math.round((processed / Math.max(1, s.filesSeen)) * 100))
      : 0;
  const running = status?.state === "EJECUTANDO";
  const paused = status?.state === "PAUSADO";
  const failed = status?.state === "ERROR";

  return (
    <div className="space-y-6">
      <Panel
        title={`Estado: ${status?.state ?? "INACTIVO"}`}
        actions={
          <>
            {running && (
              <Btn variant="ghost" onClick={() => bridge.pause().then(setStatus)}>
                <Pause className="h-4 w-4" /> Pausar
              </Btn>
            )}
            {paused && (
              <Btn onClick={() => bridge.resume().then(setStatus)}>
                <Play className="h-4 w-4" /> Reanudar
              </Btn>
            )}
            {(running || paused) && (
              <Btn variant="danger" onClick={() => bridge.cancel().then(setStatus)}>
                <Ban className="h-4 w-4" /> Cancelar
              </Btn>
            )}
            <Btn variant="ghost" onClick={() => go("graficas")}>
              <PieChart className="h-4 w-4" /> Ver gráficas
            </Btn>
            <Btn variant="ghost" onClick={() => go("galeria")}>
              <ImageIcon className="h-4 w-4" /> Ver resultados
            </Btn>
          </>
        }
      >
        <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>
            {processed} examinados de {s?.filesSeen ?? 0} encontrados · {s?.filesAnalyzed ?? 0}{" "}
            multimedia registrados
          </span>
          <span>{pct}%</span>
        </div>
        <p className="mt-3 break-all rounded border border-border bg-muted/40 px-2 py-1 text-[11px]">
          {completed
            ? "Análisis concluido"
            : failed
              ? "Análisis interrumpido por un error. Revisa las incidencias y el registro de auditoría."
              : `Analizando: ${status?.currentPath || "—"}`}
        </p>
      </Panel>

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Directorios recorridos" value={s?.directories ?? 0} icon={FolderSearch} />
        <Stat label="Imágenes" value={s?.images ?? 0} icon={ImageIcon} />
        <Stat label="Vídeos" value={s?.videos ?? 0} icon={Video} />
        <Stat label="Volumen procesado" value={formatBytes(s?.bytes ?? 0)} icon={Database} />
        <Stat label="Discrepancias" value={s?.mismatch ?? 0} icon={AlertTriangle} />
        <Stat label="Sin extensión" value={s?.noExtension ?? 0} icon={FileSearch} />
        <Stat label="Ocultos" value={s?.hidden ?? 0} icon={ShieldCheck} />
        <Stat label="Incidencias" value={s?.errors ?? 0} icon={AlertTriangle} />
      </div>

      <Panel title="Tiempos">
        <div className="grid gap-2 text-xs md:grid-cols-3">
          <div>
            <span className="text-muted-foreground">Inicio: </span>
            {formatDate(s?.startedAt)}
          </div>
          <div>
            <span className="text-muted-foreground">Fin: </span>
            {formatDate(s?.finishedAt)}
          </div>
          <div>
            <span className="text-muted-foreground">Cachés / miniaturas: </span>
            {(s?.caches ?? 0) + " / " + (s?.thumbnails ?? 0)}
          </div>
        </div>
      </Panel>
    </div>
  );
}

/* --------------------------------- galería --------------------------------- */

const emptyQuery: Query = {
  analysisId: null,
  kind: "todos",
  origin: "todos",
  validation: "todos",
  limit: 60,
  offset: 0,
  sort: "path",
};

function Gallery({ analysisId }: { analysisId: string | null }) {
  const bridge = useMemo(() => api(), []);
  const [q, setQ] = useState<Query>({ ...emptyQuery });
  const [data, setData] = useState<{ rows: FileRow[]; total: number }>({ rows: [], total: 0 });
  const [selected, setSelected] = useState<number | null>(null);
  const [grid, setGrid] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const r = await bridge.queryFiles({ ...q, analysisId });
      setData({ rows: r.rows, total: r.total });
    } finally {
      setBusy(false);
    }
  }, [bridge, q, analysisId]);

  useEffect(() => {
    load();
  }, [load]);

  const upd = (patch: Partial<Query>) => setQ((prev) => ({ ...prev, offset: 0, ...patch }));

  const exportReports = async (formats: string[]) => {
    if (!analysisId) return;
    const r = await bridge.generateReports({ analysisId, formats });
    if (r.demo)
      setReportMsg("Los informes solo pueden generarse desde la aplicación de escritorio.");
    else if (r?.canceled) setReportMsg("Generación cancelada.");
    else
      setReportMsg(
        `Informes generados en ${r.outDir}: ${r.results.map((x) => `${x.format} (SHA-256 ${x.sha256.slice(0, 16)}…)`).join(", ")}`,
      );
  };

  return (
    <div className="space-y-4">
      <Panel
        title="Filtros y búsqueda"
        actions={
          <>
            <Btn variant="ghost" onClick={() => setGrid(!grid)}>
              {grid ? "Ver tabla" : "Ver galería"}
            </Btn>
            <Btn variant="ghost" onClick={() => setQ({ ...emptyQuery })}>
              <RefreshCw className="h-4 w-4" /> Limpiar
            </Btn>
            <Btn variant="ghost" onClick={() => exportReports(["html", "csv", "json", "pdf"])}>
              Generar informes
            </Btn>
          </>
        }
      >
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Búsqueda (ruta, nombre, SHA-256, formato)">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                className={inputCls}
                value={q.text ?? ""}
                onChange={(e) => upd({ text: e.target.value })}
              />
            </div>
          </Field>
          <Field label="Tipo">
            <select
              className={inputCls}
              value={q.kind}
              onChange={(e) => upd({ kind: e.target.value })}
            >
              <option value="todos">Todos</option>
              <option value="image">Imagen</option>
              <option value="video">Vídeo</option>
              <option value="audio">Audio</option>
            </select>
          </Field>
          <Field label="Origen">
            <select
              className={inputCls}
              value={q.origin}
              onChange={(e) => upd({ origin: e.target.value })}
            >
              <option value="todos">Todos</option>
              <option value="ORIGINAL">Original</option>
              <option value="CACHE">Caché</option>
              <option value="MINIATURA">Miniatura</option>
              <option value="ARTEFACTO">Artefacto</option>
            </select>
          </Field>
          <Field label="Validación estructural">
            <select
              className={inputCls}
              value={q.validation}
              onChange={(e) => upd({ validation: e.target.value })}
            >
              <option value="todos">Todas</option>
              <option value="VALIDO">Válido</option>
              <option value="PARCIALMENTE_VALIDO">Parcialmente válido</option>
              <option value="POSIBLEMENTE_CORRUPTO">Posiblemente corrupto</option>
              <option value="NO_VALIDABLE">No validable</option>
            </select>
          </Field>
          <Field label="Tamaño mínimo (bytes)">
            <input
              type="number"
              className={inputCls}
              value={q.minSize ?? ""}
              onChange={(e) => upd({ minSize: Number(e.target.value) || undefined })}
            />
          </Field>
          <Field label="Tamaño máximo (bytes)">
            <input
              type="number"
              className={inputCls}
              value={q.maxSize ?? ""}
              onChange={(e) => upd({ maxSize: Number(e.target.value) || undefined })}
            />
          </Field>
          <Field label="Modificado desde">
            <input
              type="date"
              className={inputCls}
              onChange={(e) =>
                upd({ from: e.target.value ? new Date(e.target.value).toISOString() : undefined })
              }
            />
          </Field>
          <Field label="Modificado hasta">
            <input
              type="date"
              className={inputCls}
              onChange={(e) =>
                upd({ to: e.target.value ? new Date(e.target.value).toISOString() : undefined })
              }
            />
          </Field>
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          <Check
            label="Solo discrepancia extensión/firma"
            checked={!!q.onlyMismatch}
            onChange={(v) => upd({ onlyMismatch: v })}
          />
          <Check
            label="Solo archivos sin extensión"
            checked={!!q.onlyNoExtension}
            onChange={(v) => upd({ onlyNoExtension: v })}
          />
          <Check
            label="Solo archivos ocultos"
            checked={!!q.onlyHidden}
            onChange={(v) => upd({ onlyHidden: v })}
          />
        </div>
      </Panel>

      {reportMsg && (
        <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
          {reportMsg}
        </div>
      )}

      <Panel
        title={`Resultados (${data.total})`}
        actions={
          <>
            <Btn
              variant="ghost"
              disabled={(q.offset ?? 0) === 0}
              onClick={() =>
                setQ((p) => ({ ...p, offset: Math.max(0, (p.offset ?? 0) - (p.limit ?? 60)) }))
              }
            >
              Anterior
            </Btn>
            <Btn
              variant="ghost"
              disabled={(q.offset ?? 0) + (q.limit ?? 60) >= data.total}
              onClick={() => setQ((p) => ({ ...p, offset: (p.offset ?? 0) + (p.limit ?? 60) }))}
            >
              Siguiente
            </Btn>
          </>
        }
      >
        {busy && <p className="text-xs text-muted-foreground">Cargando…</p>}
        {!busy && data.rows.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No hay resultados. Ejecute un análisis o ajuste los filtros.{" "}
            <Filter className="inline h-3 w-3" />
          </p>
        )}
        {grid ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6">
            {data.rows.map((r) => (
              <Card key={r.id} row={r} onOpen={() => setSelected(r.id)} />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  {[
                    "Nombre",
                    "Formato",
                    "Tipo",
                    "Tamaño",
                    "Validación",
                    "Origen",
                    "Modificado",
                  ].map((h) => (
                    <th key={h} className="border-b border-border px-2 py-1.5">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr
                    key={r.id}
                    className="cursor-pointer hover:bg-accent"
                    onClick={() => setSelected(r.id)}
                  >
                    <td
                      className="max-w-[420px] truncate border-b border-border px-2 py-1.5"
                      title={r.path}
                    >
                      {r.name}
                    </td>
                    <td className="border-b border-border px-2 py-1.5">{r.detected_format}</td>
                    <td className="border-b border-border px-2 py-1.5">{r.detected_kind}</td>
                    <td className="border-b border-border px-2 py-1.5 tabular-nums">
                      {formatBytes(r.size)}
                    </td>
                    <td className="border-b border-border px-2 py-1.5">{r.validation}</td>
                    <td className="border-b border-border px-2 py-1.5">{r.origin}</td>
                    <td className="border-b border-border px-2 py-1.5">{formatDate(r.mtime)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {selected !== null && <Detail id={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Card({ row, onOpen }: { row: FileRow; onOpen: () => void }) {
  const bridge = useMemo(() => api(), []);
  const [thumb, setThumb] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (row.detected_kind === "image")
      bridge
        .thumbnail(row.id)
        .then((t) => alive && setThumb(t))
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [bridge, row.id, row.detected_kind]);

  return (
    <button
      onClick={onOpen}
      className="overflow-hidden rounded-lg border border-border bg-card text-left transition-colors hover:border-primary"
    >
      <div className="flex h-32 items-center justify-center bg-muted">
        {thumb ? (
          <img src={thumb} alt={row.name} className="h-full w-full object-cover" />
        ) : row.detected_kind === "video" ? (
          <Video className="h-8 w-8 text-muted-foreground" />
        ) : (
          <ImageIcon className="h-8 w-8 text-muted-foreground" />
        )}
      </div>
      <div className="space-y-1 p-2">
        <div className="truncate text-xs font-medium" title={row.path}>
          {row.name || "(sin nombre)"}
        </div>
        <div className="text-[11px] text-muted-foreground">
          {row.detected_format} · {formatBytes(row.size)}
        </div>
        <div className="flex flex-wrap gap-1">
          {row.mismatch ? <Tag tone="warn">Discrepancia</Tag> : null}
          {row.no_extension ? <Tag tone="warn">Sin extensión</Tag> : null}
          {row.hidden ? <Tag tone="muted">Oculto</Tag> : null}
          {row.origin !== "ORIGINAL" ? <Tag tone="muted">{row.origin}</Tag> : null}
          <Tag
            tone={
              row.validation === "VALIDO"
                ? "ok"
                : row.validation === "POSIBLEMENTE_CORRUPTO"
                  ? "bad"
                  : "muted"
            }
          >
            {row.validation}
          </Tag>
        </div>
      </div>
    </button>
  );
}

function Detail({ id, onClose }: { id: number; onClose: () => void }) {
  const bridge = useMemo(() => api(), []);
  const [d, setD] = useState<FileDetail | null>(null);
  const [thumb, setThumb] = useState<string | null>(null);

  useEffect(() => {
    bridge.fileDetail(id).then(setD);
    bridge
      .thumbnail(id)
      .then(setThumb)
      .catch(() => {});
  }, [bridge, id]);

  const meta = d?.metadata_json ? JSON.parse(d.metadata_json) : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div
        className="h-full w-full max-w-2xl overflow-y-auto border-l border-border bg-background p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide">Detalle del archivo</h2>
          <Btn variant="ghost" onClick={onClose}>
            <ArrowLeft className="h-4 w-4" /> Cerrar
          </Btn>
        </div>
        {!d ? (
          <p className="text-xs text-muted-foreground">Cargando…</p>
        ) : (
          <div className="space-y-4">
            {thumb && (
              <img
                src={thumb}
                alt={d.name}
                className="max-h-72 w-full rounded-md border border-border object-contain"
              />
            )}
            <Panel title="Identificación">
              <KV
                rows={[
                  ["Nombre", d.name],
                  ["Ruta completa", d.path],
                  ["Directorio", d.directory],
                  ["Extensión declarada", d.extension ? "." + d.extension : "(sin extensión)"],
                  ["Formato detectado", d.detected_format],
                  ["Tipo", d.detected_kind],
                  ["MIME", d.mime],
                  ["Contenedor", d.container],
                  ["Firma (hex)", d.signature_hex],
                  ["Desplazamiento de firma", d.signature_offset],
                ]}
              />
            </Panel>
            <Panel title="Motivo de identificación">
              <p className="text-xs leading-relaxed">{d.reason}</p>
            </Panel>
            <Panel title="Validación estructural">
              <KV
                rows={[
                  ["Estado", d.validation],
                  ["Detalle", d.validation_detail],
                ]}
              />
            </Panel>
            <Panel title="Sistema de archivos">
              <KV
                rows={[
                  ["Tamaño", `${formatBytes(d.size)} (${d.size} bytes)`],
                  ["Creación", formatDate(d.ctime)],
                  ["Modificación", formatDate(d.mtime)],
                  ["Último acceso", formatDate(d.atime)],
                  ["Oculto", d.attrs_available ? (d.hidden ? "Sí" : "No") : "NO DISPONIBLE"],
                  ["Sistema", d.attrs_available ? (d.system ? "Sí" : "No") : "NO DISPONIBLE"],
                  [
                    "Solo lectura",
                    d.attrs_available ? (d.read_only ? "Sí" : "No") : "NO DISPONIBLE",
                  ],
                  ["Origen", d.origin],
                ]}
              />
            </Panel>
            <Panel title="Huellas digitales">
              <KV
                rows={[
                  ["SHA-256", d.sha256],
                  ["SHA-1", d.sha1],
                  ["MD5", d.md5],
                  ["Calculado", formatDate(d.hashed_at)],
                ]}
              />
              {d.duplicates?.length > 0 && (
                <div className="mt-2 text-xs">
                  <div className="font-semibold">
                    Archivos con idéntico SHA-256 ({d.duplicates.length}):
                  </div>
                  <ul className="mt-1 space-y-0.5">
                    {d.duplicates.map((x) => (
                      <li key={x.id} className="break-all">
                        {x.path}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
            {meta && (
              <Panel title="Metadatos técnicos">
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all text-[11px]">
                  {JSON.stringify(meta, null, 2)}
                </pre>
              </Panel>
            )}
            {isDesktop() && (
              <Btn variant="ghost" onClick={() => api().revealPath(d.path)}>
                Mostrar en el explorador
              </Btn>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function KV({ rows }: { rows: (string | number | null | undefined)[][] }) {
  return (
    <dl className="grid gap-1 text-xs">
      {rows.map(([k, v], i) => (
        <div key={i} className="grid grid-cols-[180px_1fr] gap-2">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="break-all">
            {v === null || v === undefined || v === "" ? "—" : String(v)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* -------------------------------- historial -------------------------------- */

function HistoryView({
  onOpen,
  setStatus,
  go,
}: {
  onOpen: (id: string) => void;
  setStatus: (s: Status) => void;
  go: (v: View) => void;
}) {
  const bridge = useMemo(() => api(), []);
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [sel, setSel] = useState<string | null>(null);

  useEffect(() => {
    bridge
      .history()
      .then(setRows)
      .catch(() => {});
  }, [bridge]);
  useEffect(() => {
    if (sel)
      bridge
        .logs(sel)
        .then(setLogs)
        .catch(() => {});
  }, [bridge, sel]);

  return (
    <div className="space-y-4">
      <Panel title={`Análisis registrados (${rows.length})`}>
        {rows.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Todavía no hay análisis registrados en la base de datos local.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                {["Inicio", "Atestado", "Analista", "Modo", "Estado", "Archivos", "Acciones"].map(
                  (h) => (
                    <th key={h} className="border-b border-border px-2 py-1.5">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="border-b border-border px-2 py-1.5">{formatDate(r.started_at)}</td>
                  <td className="border-b border-border px-2 py-1.5">{r.case_ref}</td>
                  <td className="border-b border-border px-2 py-1.5">{r.analyst}</td>
                  <td className="border-b border-border px-2 py-1.5">{r.mode}</td>
                  <td className="border-b border-border px-2 py-1.5">{r.state}</td>
                  <td className="border-b border-border px-2 py-1.5 tabular-nums">
                    {r.stats?.filesAnalyzed ?? 0}
                  </td>
                  <td className="space-x-2 border-b border-border px-2 py-1.5">
                    <button className="text-primary underline" onClick={() => onOpen(r.id)}>
                      Resultados
                    </button>
                    <button className="text-primary underline" onClick={() => setSel(r.id)}>
                      Auditoría
                    </button>
                    {(r.state === "CANCELADO" || r.state === "EJECUTANDO") && (
                      <button
                        className="text-primary underline"
                        onClick={() =>
                          bridge.resumeAnalysis(r.id).then(() =>
                            bridge.status().then((s) => {
                              setStatus(s);
                              go("progreso");
                            }),
                          )
                        }
                      >
                        Reanudar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      {sel && (
        <Panel title={`Registro de auditoría — ${sel.slice(0, 8)}`}>
          <div className="max-h-80 overflow-auto text-[11px]">
            {logs.map((l, i) => (
              <div key={i} className="border-b border-border py-1">
                <span className="text-muted-foreground">{formatDate(l.at)}</span> ·{" "}
                <strong>{l.event}</strong> · {l.detail}
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}

/* ------------------------------ configuración ------------------------------ */

function SettingsView({
  options,
  setOptions,
  info,
}: {
  options: Options;
  setOptions: (o: Options) => void;
  info: AppInfo | null;
}) {
  const bridge = useMemo(() => api(), []);
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof Options>(k: K, v: Options[K]) => {
    setOptions({ ...options, [k]: v });
    setSaved(false);
  };

  return (
    <div className="space-y-4">
      <Panel
        title="Opciones predeterminadas del análisis"
        actions={
          <Btn onClick={() => bridge.saveSettings(options).then(() => setSaved(true))}>Guardar</Btn>
        }
      >
        <div className="grid gap-2 md:grid-cols-3">
          <Check
            label="Identificación por firma binaria"
            checked={options.signatures}
            onChange={(v) => set("signatures", v)}
          />
          <Check
            label="Metadatos"
            checked={options.metadata}
            onChange={(v) => set("metadata", v)}
          />
          <Check
            label="Duplicados"
            checked={options.duplicates}
            onChange={(v) => set("duplicates", v)}
          />
          <Check label="SHA-256" checked={options.sha256} onChange={(v) => set("sha256", v)} />
          <Check label="MD5" checked={options.md5} onChange={(v) => set("md5", v)} />
          <Check label="SHA-1" checked={options.sha1} onChange={(v) => set("sha1", v)} />
          <Check
            label="Cachés y artefactos"
            checked={options.caches}
            onChange={(v) => set("caches", v)}
          />
          <Check
            label="Miniaturas"
            checked={options.thumbnails}
            onChange={(v) => set("thumbnails", v)}
          />
          <Check
            label="Archivos ocultos"
            checked={options.hidden}
            onChange={(v) => set("hidden", v)}
          />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <Field label="Hilos (0 = automático)">
            <input
              type="number"
              className={inputCls}
              value={options.threads}
              onChange={(e) => set("threads", Number(e.target.value))}
            />
          </Field>
          <Field label="Modo predeterminado">
            <select
              className={inputCls}
              value={options.mode}
              onChange={(e) => set("mode", e.target.value as Options["mode"])}
            >
              <option value="COMPLETO">Completo</option>
              <option value="RAPIDO">Rápido</option>
            </select>
          </Field>
          <Field label="Tamaño máximo para hash (bytes)">
            <input
              type="number"
              className={inputCls}
              value={options.maxFileHashSize}
              onChange={(e) => set("maxFileHashSize", Number(e.target.value))}
            />
          </Field>
        </div>
        {saved && (
          <p className="mt-2 text-xs text-muted-foreground">
            Configuración guardada en la base de datos local.
          </p>
        )}
      </Panel>

      <Panel title="Garantías fijas (no modificables)">
        <ul className="list-inside list-disc text-xs leading-relaxed">
          <li>Acceso exclusivamente en modo lectura.</li>
          <li>Funcionamiento completamente sin conexión.</li>
          <li>Registro de auditoría de todas las operaciones.</li>
          <li>
            Base de datos y resultados almacenados localmente en{" "}
            {info?.dataDir ?? "la carpeta de la aplicación"}.
          </li>
        </ul>
      </Panel>
    </div>
  );
}

/* ---------------------------------- ayuda ---------------------------------- */

function Help({ info }: { info: AppInfo | null }) {
  return (
    <div className="space-y-4">
      <Panel title="Metodología">
        <ol className="list-inside list-decimal space-y-1 text-xs leading-relaxed">
          <li>Recorrido recursivo de las ubicaciones seleccionadas, en modo lectura.</li>
          <li>Lectura de la cabecera del archivo e identificación por firma binaria.</li>
          <li>Comparación entre la extensión declarada y el formato detectado.</li>
          <li>Validación estructural mínima según el formato (marcadores y contenedores).</li>
          <li>Extracción de metadatos técnicos presentes en el propio archivo.</li>
          <li>Cálculo de huellas digitales (SHA-256 y, opcionalmente, MD5 y SHA-1).</li>
          <li>Clasificación por origen: original, caché, miniatura o artefacto.</li>
          <li>Registro en base de datos local y generación de informes verificables.</li>
        </ol>
      </Panel>
      <Panel title="Funciones declaradas y NO implementadas en esta versión">
        <ul className="list-inside list-disc text-xs">
          {(info?.notImplemented ?? NOT_IMPLEMENTED).map((n: string) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </Panel>
      <Panel title="Advertencia metodológica">
        <p className="text-xs leading-relaxed">
          La herramienta describe hechos técnicos observables. No determina autoría, intencionalidad
          ni licitud de los contenidos. Los atributos del sistema de archivos que no puedan
          determinarse se indican expresamente como NO DISPONIBLES y nunca se estiman.{" "}
          <Gauge className="inline h-3 w-3" />
        </p>
      </Panel>
    </div>
  );
}

/* ------------------------------- GRÁFICAS -------------------------------- */

const CHART_COLORS = [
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

const KIND_LABEL: Record<string, string> = { image: "Imágenes", video: "Vídeos", audio: "Audio" };

type Slice = { key: string; label: string; count: number; bytes: number };

function Donut({
  slices,
  total,
  onSelect,
}: {
  slices: Slice[];
  total: number;
  onSelect: (s: Slice) => void;
}) {
  const size = 220;
  const c = size / 2;
  const r = 78;
  const w = 38;
  let angle = -Math.PI / 2;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-56 w-56 shrink-0"
      role="img"
      aria-label="Distribución por tipo"
    >
      {slices.map((s, i) => {
        const sweep = total ? (s.count / total) * Math.PI * 2 : 0;
        const color = CHART_COLORS[i % CHART_COLORS.length];
        const a0 = angle;
        const a1 = angle + sweep;
        angle = a1;
        const common = {
          stroke: color,
          strokeWidth: w,
          fill: "none",
          className: "cursor-pointer transition-opacity hover:opacity-70",
          onClick: () => onSelect(s),
        };
        if (slices.length === 1 || sweep >= Math.PI * 2 - 0.0001)
          return <circle key={s.key} cx={c} cy={c} r={r} {...common} />;
        const x0 = c + r * Math.cos(a0),
          y0 = c + r * Math.sin(a0);
        const x1 = c + r * Math.cos(a1),
          y1 = c + r * Math.sin(a1);
        return (
          <path
            key={s.key}
            d={`M ${x0} ${y0} A ${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${x1} ${y1}`}
            {...common}
          >
            <title>{`${s.label}: ${s.count}`}</title>
          </path>
        );
      })}
      <text x={c} y={c - 2} textAnchor="middle" className="fill-foreground text-[22px] font-bold">
        {total.toLocaleString("es-ES")}
      </text>
      <text x={c} y={c + 16} textAnchor="middle" className="fill-muted-foreground text-[10px]">
        ARCHIVOS
      </text>
    </svg>
  );
}

function Legend({
  slices,
  total,
  onSelect,
}: {
  slices: Slice[];
  total: number;
  onSelect: (s: Slice) => void;
}) {
  return (
    <div className="min-w-0 flex-1 space-y-1">
      {slices.map((s, i) => (
        <button
          key={s.key}
          onClick={() => onSelect(s)}
          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-muted"
        >
          <span
            className="h-3 w-3 shrink-0 rounded-sm"
            style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
          />
          <span className="min-w-0 flex-1 truncate font-medium">{s.label}</span>
          <span className="tabular-nums">{s.count.toLocaleString("es-ES")}</span>
          <span className="w-14 text-right text-muted-foreground tabular-nums">
            {total ? ((s.count / total) * 100).toFixed(1) : "0.0"} %
          </span>
          <span className="w-20 text-right text-muted-foreground tabular-nums">
            {formatBytes(s.bytes)}
          </span>
        </button>
      ))}
    </div>
  );
}

function Charts({ analysisId }: { analysisId: string | null }) {
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [sel, setSel] = useState<{ type: "kind" | "format"; slice: Slice } | null>(null);
  const [rows, setRows] = useState<FileRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    if (!analysisId) return;
    api()
      .summary(analysisId)
      .then(setSummary)
      .catch(() => setSummary(null));
  }, [analysisId]);

  useEffect(() => {
    if (!analysisId || !sel) return;
    setLoading(true);
    const q: Query = { analysisId, limit: 500, sort: "size", desc: true };
    if (sel.type === "kind") q.kind = sel.slice.key;
    else q.format = sel.slice.key;
    api()
      .queryFiles(q)
      .then((r) => {
        setRows(r.rows);
        setTotal(r.total);
      })
      .finally(() => setLoading(false));
  }, [analysisId, sel]);

  if (!analysisId) {
    return (
      <Panel title="Gráficas por tipo de archivo">
        <p className="text-sm text-muted-foreground">
          Ejecute o seleccione un análisis para ver la distribución de los archivos registrados.
        </p>
      </Panel>
    );
  }
  if (!summary)
    return (
      <Panel title="Gráficas por tipo de archivo">
        <p className="text-sm text-muted-foreground">Cargando datos del análisis…</p>
      </Panel>
    );

  const byFormat: Slice[] = summary.byFormat.map((r) => ({
    key: r.f || "NO DETERMINADO",
    label: r.f || "NO DETERMINADO",
    count: Number(r.c) || 0,
    bytes: Number(r.s) || 0,
  }));
  const kindMap = new Map<string, Slice>();
  for (const r of summary.byFormat) {
    const key = r.k || "desconocido";
    const cur = kindMap.get(key) || {
      key,
      label: KIND_LABEL[key] || "No determinado",
      count: 0,
      bytes: 0,
    };
    cur.count += Number(r.c) || 0;
    cur.bytes += Number(r.s) || 0;
    kindMap.set(key, cur);
  }
  const byKind = [...kindMap.values()].sort((a, b) => b.count - a.count);
  const totalFiles = byKind.reduce((s, x) => s + x.count, 0);

  const abrir = async (p: string) => {
    const r = await api().openPath(p);
    setAviso(r.ok ? "" : r.message || "No fue posible abrir el archivo.");
  };
  const ubicar = async (p: string) => {
    const ok = await api().revealPath(p);
    setAviso(
      ok ? "" : "La apertura de la ubicación solo está disponible en la aplicación de escritorio.",
    );
  };

  return (
    <div className="space-y-4">
      <Panel
        title="Distribución por tipo de archivo"
        actions={
          <span className="text-xs text-muted-foreground">
            Pulse sobre un sector para ver los archivos
          </span>
        }
      >
        {totalFiles ? (
          <div className="flex flex-wrap items-center gap-6">
            <Donut
              slices={byKind}
              total={totalFiles}
              onSelect={(s) => setSel({ type: "kind", slice: s })}
            />
            <Legend
              slices={byKind}
              total={totalFiles}
              onSelect={(s) => setSel({ type: "kind", slice: s })}
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            El análisis no registró archivos multimedia.
          </p>
        )}
      </Panel>

      <Panel title="Formatos detectados">
        {byFormat.length ? (
          <div className="flex flex-wrap items-center gap-6">
            <Donut
              slices={byFormat}
              total={totalFiles}
              onSelect={(s) => setSel({ type: "format", slice: s })}
            />
            <Legend
              slices={byFormat}
              total={totalFiles}
              onSelect={(s) => setSel({ type: "format", slice: s })}
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Sin formatos registrados.</p>
        )}
      </Panel>

      {sel && (
        <Panel
          title={`Archivos de tipo ${sel.slice.label}`}
          actions={
            <Btn variant="ghost" onClick={() => setSel(null)}>
              <ArrowLeft className="h-4 w-4" /> Cerrar
            </Btn>
          }
        >
          {aviso && (
            <p className="mb-2 rounded border border-border bg-muted px-3 py-2 text-xs">{aviso}</p>
          )}
          <p className="mb-3 text-xs text-muted-foreground">
            {loading
              ? "Consultando…"
              : `${total.toLocaleString("es-ES")} archivos registrados · se muestran ${rows.length.toLocaleString("es-ES")}`}
          </p>
          <div className="max-h-[520px] overflow-auto rounded-md border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-muted">
                <tr>
                  <th className="p-2">Nombre</th>
                  <th className="p-2">Ubicación</th>
                  <th className="p-2">Formato</th>
                  <th className="p-2">Tamaño</th>
                  <th className="p-2">Modificación</th>
                  <th className="p-2">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-border align-top">
                    <td className="max-w-[180px] truncate p-2 font-medium" title={r.name}>
                      {r.name || "(sin nombre)"}
                    </td>
                    <td
                      className="max-w-[340px] break-all p-2 font-mono text-[11px]"
                      title={r.path}
                    >
                      {r.path}
                    </td>
                    <td className="p-2">{r.detected_format}</td>
                    <td className="p-2 tabular-nums">{formatBytes(r.size)}</td>
                    <td className="p-2">{formatDate(r.mtime)}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-1">
                        <Btn variant="ghost" onClick={() => abrir(r.path)}>
                          <ExternalLink className="h-3 w-3" /> Abrir
                        </Btn>
                        <Btn variant="ghost" onClick={() => ubicar(r.path)}>
                          <FolderOpen className="h-3 w-3" /> Ubicación
                        </Btn>
                        <Btn variant="ghost" onClick={() => setDetail(r.id)}>
                          <FileSearch className="h-3 w-3" /> Detalle
                        </Btn>
                      </div>
                    </td>
                  </tr>
                ))}
                {!rows.length && !loading && (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-muted-foreground">
                      Sin archivos para este tipo.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {detail !== null && <Detail id={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
