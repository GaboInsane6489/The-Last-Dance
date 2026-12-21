import { useMemo, useState } from 'react';
import {
  DEFAULT_USER_SETTINGS,
  type LifetimeStats,
  type UserSettings,
} from '../game/userSettings.js';

type OptionsTab = 'controls' | 'audio' | 'video' | 'stats' | 'system';

interface OptionsModalProps {
  settings: UserSettings;
  lifetimeStats: LifetimeStats;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onClose: () => void;
}

const TABS: { id: OptionsTab; label: string }[] = [
  { id: 'controls', label: 'Controles' },
  { id: 'audio', label: 'Audio' },
  { id: 'video', label: 'Video' },
  { id: 'stats', label: 'Estadísticas' },
  { id: 'system', label: 'Sistema' },
];

function detectWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

export function OptionsModal({
  settings,
  lifetimeStats,
  onUpdateSettings,
  onClose,
}: OptionsModalProps) {
  const [activeTab, setActiveTab] = useState<OptionsTab>('controls');

  const systemInfo = useMemo(() => {
    const width = typeof window !== 'undefined' ? window.innerWidth : 0;
    const height = typeof window !== 'undefined' ? window.innerHeight : 0;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const cores =
      typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? navigator.hardwareConcurrency
        : null;
    const webgl2 = typeof document !== 'undefined' ? detectWebGL2() : false;
    return { width, height, dpr, cores, webgl2 };
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-700/80 bg-zinc-900/95 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">Opciones</h2>
            <p className="text-xs text-zinc-400">
              Ajustes locales guardados automáticamente en este navegador
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 cursor-pointer"
          >
            Cerrar (Esc / O)
          </button>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-zinc-800 bg-zinc-950/60 px-4 py-2">
          {TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  selected
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 min-h-[260px] space-y-4 text-sm text-zinc-200">
          {activeTab === 'controls' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-zinc-300">
                    Sensibilidad de ratón
                  </span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {settings.mouseSensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  value={settings.mouseSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({ mouseSensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <label className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Invertir eje Y
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Invierte el movimiento vertical de la cámara al apuntar
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.invertY}
                  onChange={(e) => onUpdateSettings({ invertY: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500 cursor-pointer"
                />
              </label>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 text-xs text-zinc-400 space-y-1">
                <div className="font-semibold text-zinc-200 mb-1">Atajos rápidos</div>
                <p>Q: Usar botiquín portátil · B: Tienda de suministros · O: Opciones · H: Ayuda</p>
              </div>
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-zinc-300">Volumen general</span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {Math.round(settings.masterVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) =>
                    onUpdateSettings({ masterVolume: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <label className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Silenciar audio
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Desactiva todos los efectos Web Audio del juego
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.muted}
                  onChange={(e) => onUpdateSettings({ muted: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500 cursor-pointer"
                />
              </label>
            </div>
          )}

          {activeTab === 'video' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-zinc-300">
                    Campo de visión (FOV)
                  </span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {settings.baseFov}°
                  </span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={105}
                  step={1}
                  value={settings.baseFov}
                  onChange={(e) =>
                    onUpdateSettings({ baseFov: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <label className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Sombras dinámicas
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Desactívalas para mejorar el rendimiento en GPUs integradas
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.highShadows}
                  onChange={(e) =>
                    onUpdateSettings({ highShadows: e.target.checked })
                  }
                  className="h-4 w-4 accent-emerald-500 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Mostrar contador de FPS
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Muestra los fotogramas por segundo en la esquina superior derecha
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showFps}
                  onChange={(e) => onUpdateSettings({ showFps: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500 cursor-pointer"
                />
              </label>
            </div>
          )}

          {activeTab === 'stats' && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-400">
                Historial acumulado localmente al completar extracciones en este navegador.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                    Partidas completadas
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                    {lifetimeStats.matchesCompleted}
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                    Enemigos eliminados
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {lifetimeStats.totalKills}
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                    Daño total infligido
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-sky-300">
                    {lifetimeStats.totalDamage}
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                    Créditos acumulados
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-amber-300">
                    {lifetimeStats.totalCredits} ₡
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'system' && (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
                <div className="font-semibold text-white">Diagnóstico actual</div>
                <div className="grid grid-cols-2 gap-2 text-zinc-300 font-mono text-[11px]">
                  <span>
                    Viewport: {systemInfo.width} × {systemInfo.height}
                  </span>
                  <span>DPR: {systemInfo.dpr.toFixed(2)}x</span>
                  <span>
                    Núcleos CPU: {systemInfo.cores ?? 'No disponible'}
                  </span>
                  <span
                    className={
                      systemInfo.webgl2 ? 'text-emerald-400' : 'text-rose-400'
                    }
                  >
                    WebGL2: {systemInfo.webgl2 ? 'Compatible' : 'No detectado'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 space-y-1">
                  <div className="font-semibold text-zinc-200">
                    Requisitos mínimos
                  </div>
                  <p className="text-zinc-400">
                    Navegador moderno con WebGL2 (Chrome 90+, Firefox 90+, Edge 90+),
                    CPU 2 núcleos, 4 GB RAM, ratón y teclado.
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 space-y-1">
                  <div className="font-semibold text-emerald-300">
                    Recomendado
                  </div>
                  <p className="text-zinc-400">
                    CPU 4+ núcleos, GPU dedicada o integrada moderna, 8 GB RAM,
                    pantalla 1280×720+ a 60 Hz y conexión estable.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950/60 px-5 py-3">
          <button
            type="button"
            onClick={() => onUpdateSettings({ ...DEFAULT_USER_SETTINGS })}
            className="text-xs font-medium text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            Restaurar valores por defecto
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
