import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  LEVELS,
  MAX_PLAYERS_PER_ROOM,
  PLAYER_KICK_COOLDOWN_MS,
  PLAYER_RESPAWN_MS,
  SHOP_MEDKIT_MAX,
  isFirearm,
  type SceneId,
  type WeaponId,
} from '@tld/shared';
import { SessionController, type HudSnapshot } from '../game/sessionController.js';
import { OptionsModal } from './OptionsModal.js';
import { ShopModal } from './ShopModal.js';

const LEVEL_LIST = Object.values(LEVELS);

const WEAPON_SLOTS: Array<{ id: WeaponId; key: string; label: string }> = [
  { id: 'melee', key: '1', label: 'Melee' },
  { id: 'pistol', key: '2', label: 'Pistola' },
  { id: 'shotgun', key: '3', label: 'Escopeta' },
  { id: 'smg', key: '4', label: 'SMG' },
];

function createDefaultName(): string {
  const num = Math.floor(100 + Math.random() * 900);
  return `Jugador-${num}`;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SessionController | null>(null);
  const playerNameInputRef = useRef<HTMLInputElement | null>(null);
  const copiedTimeoutRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [roomCode, setRoomCode] = useState('SALA1');
  const [playerName, setPlayerName] = useState(createDefaultName);
  const [startingScene, setStartingScene] = useState<SceneId>('scene_1');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get('room');
    if (inviteRoom && inviteRoom.trim()) {
      setRoomCode(inviteRoom.trim().toUpperCase().slice(0, 16));
      window.setTimeout(() => {
        playerNameInputRef.current?.focus();
      }, 0);
    }
  }, []);

  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    const controller = new SessionController(container);
    controllerRef.current = controller;
    const unsubscribe = controller.subscribe(setHud);

    return () => {
      if (copiedTimeoutRef.current !== null) {
        window.clearTimeout(copiedTimeoutRef.current);
      }
      unsubscribe();
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Actualizar reloj ligero solo mientras la patada está en cooldown
  const kickRemainingMs = hud ? Math.max(0, hud.kickReadyAt - nowMs) : 0;
  useEffect(() => {
    if (!hud || hud.kickReadyAt <= Date.now()) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= hud.kickReadyAt) {
        window.clearInterval(interval);
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [hud?.kickReadyAt]);

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    if (!controllerRef.current || joining) return;
    setError(null);
    setJoining(true);

    const res = await controllerRef.current.joinRoom(roomCode, playerName);
    setJoining(false);
    if (!res.ok) {
      setError(res.error ?? 'No se pudo entrar a la sala.');
    }
  }

  async function handleCopyInviteLink() {
    if (!hud?.roomCode) return;
    const url = `${window.location.origin}/?room=${encodeURIComponent(hud.roomCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      if (copiedTimeoutRef.current !== null) {
        window.clearTimeout(copiedTimeoutRef.current);
      }
      copiedTimeoutRef.current = window.setTimeout(() => {
        setCopiedInvite(false);
        copiedTimeoutRef.current = null;
      }, 2200);
    } catch {
      // Ignorar si el navegador bloquea el portapapeles
    }
  }

  const localPlayer = hud?.players.find((p) => p.id === hud.localPlayerId) ?? null;
  const isLocalHost = Boolean(
    hud && hud.localPlayerId && hud.hostId === hud.localPlayerId
  );
  const canHostStart = Boolean(
    hud &&
      isLocalHost &&
      (hud.players.length === 1 || hud.players.every((p) => p.isHost || p.isReady))
  );

  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 100;
  const hpColor =
    hpPct > 55 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500';

  const staminaPct = hud
    ? Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100))
    : 100;

  const kickReadyPct =
    kickRemainingMs <= 0
      ? 100
      : Math.max(0, Math.min(100, (1 - kickRemainingMs / PLAYER_KICK_COOLDOWN_MS) * 100));

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      {/* Contenedor del canvas Three.js (nunca re-renderiza el bucle 3D) */}
      <div ref={canvasHostRef} className="fixed inset-0" />

      {/* Pantalla de Lobby */}
      {hud && !hud.inRoom && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/75 backdrop-blur-sm p-4">
          <form
            onSubmit={handleJoin}
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/95 p-6 shadow-2xl space-y-5"
          >
            <div>
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  The Last Dance — Hito 15
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    hud.connected
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      hud.connected ? 'bg-emerald-400' : 'bg-rose-400'
                    }`}
                  />
                  {hud.connected ? 'Servidor listo' : 'Conectando...'}
                </span>
              </div>
              <p className="mt-1 text-sm text-zinc-400">
                Supera los 5 escenarios, repele Brutes con la Patada y alcanza el Puente de
                Evacuación (hasta {MAX_PLAYERS_PER_ROOM} jugadores).
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-400 mb-1">
                  Código de sala
                </label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  maxLength={16}
                  required
                  placeholder="SALA1"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white uppercase tracking-widest focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-400 mb-1">
                  Tu nombre
                </label>
                <input
                  ref={playerNameInputRef}
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={20}
                  required
                  placeholder="Jugador"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
                {error}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={!hud.connected || joining}
                className="flex-1 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {joining ? 'Entrando...' : 'Entrar a la sala'}
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.setOptionsOpen(true)}
                className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3.5 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700 hover:text-white cursor-pointer"
              >
                Opciones (O)
              </button>
            </div>

            <div className="text-xs text-zinc-400 border-t border-zinc-800 pt-3 space-y-1">
              <p>WASD mover · Shift correr · C / Ctrl deslizar · Shift+Espacio vault</p>
              <p>Clic Izq / F golpe · Clic Der / E patada · Q botiquín · B tienda · O opciones</p>
            </div>
          </form>
        </div>
      )}

      {/* Lobby de Sala previo a la partida */}
      {hud && hud.inRoom && hud.phase === 'lobby' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900/95 p-6 shadow-2xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Lobby de sala
                </div>
                <h2 className="font-mono text-2xl font-bold tracking-widest text-emerald-400">
                  SALA: {hud.roomCode}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => controllerRef.current?.setShopOpen(true)}
                  className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 cursor-pointer"
                >
                  Tienda (B)
                </button>
                <button
                  type="button"
                  onClick={() => controllerRef.current?.setOptionsOpen(true)}
                  className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700 hover:text-white cursor-pointer"
                >
                  Opciones (O)
                </button>
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer"
                >
                  {copiedInvite ? '¡Enlace copiado!' : 'Copiar enlace de invitación'}
                </button>
                <button
                  type="button"
                  onClick={() => controllerRef.current?.leaveRoom()}
                  className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-700 hover:text-white cursor-pointer"
                >
                  Salir de sala
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="uppercase tracking-wider font-medium">
                  Jugadores ({hud.players.length}/{MAX_PLAYERS_PER_ROOM})
                </span>
                <span>
                  {isLocalHost
                    ? 'Eres el anfitrión de la sala'
                    : 'Marca Listo para comenzar'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {Array.from({ length: MAX_PLAYERS_PER_ROOM }).map((_, idx) => {
                  const player = hud.players[idx];
                  if (!player) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="flex items-center justify-between rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 px-4 py-3 text-xs text-zinc-500"
                      >
                        <span>Esperando jugador...</span>
                        <span className="font-mono text-[11px] text-zinc-600">
                          Ranura {idx + 1}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={player.id}
                      className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/80 px-4 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: player.color }}
                        />
                        <span className="truncate text-sm font-medium text-white">
                          {player.name}
                          {player.id === hud.localPlayerId ? ' (Tú)' : ''}
                        </span>
                        {player.isHost && (
                          <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                            Host
                          </span>
                        )}
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          player.isHost || player.isReady
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {player.isHost
                          ? 'Anfitrión'
                          : player.isReady
                            ? 'Listo'
                            : 'Esperando'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2 text-xs">
                <span className="font-semibold text-amber-200">
                  Dificultad: {hud.difficultyScale.label}
                </span>
                <span className="font-mono text-[11px] text-amber-300/90">
                  {hud.difficultyScale.extraRunners > 0
                    ? `+${hud.difficultyScale.extraRunners} corredores extra`
                    : 'Sin enemigos extra'}
                </span>
              </div>
            </div>

            {isLocalHost ? (
              <div className="space-y-3 border-t border-zinc-800 pt-4">
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                    Escenario inicial
                  </label>
                  <select
                    value={startingScene}
                    onChange={(e) => setStartingScene(e.target.value as SceneId)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {LEVEL_LIST.map((level) => (
                      <option key={level.id} value={level.id}>
                        {level.name} — {level.subtitle}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!canHostStart}
                  onClick={() => controllerRef.current?.startMatch(startingScene)}
                  className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {canHostStart
                    ? 'Iniciar partida'
                    : 'Esperando a que todos estén listos...'}
                </button>
              </div>
            ) : (
              <div className="border-t border-zinc-800 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    controllerRef.current?.setReady(!(localPlayer?.isReady ?? false))
                  }
                  className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                    localPlayer?.isReady
                      ? 'border border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                  }`}
                >
                  {localPlayer?.isReady ? 'Cancelar listo' : 'Estoy listo'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* HUD en partida */}
      {hud && hud.inRoom && hud.phase !== 'lobby' && (
        <>
          {/* Viñeta roja breve al recibir daño */}
          <div
            className={`pointer-events-none fixed inset-0 z-10 transition-opacity duration-300 ${
              hud.damageFlash ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              boxShadow: 'inset 0 0 110px 32px rgba(220, 38, 38, 0.72)',
            }}
          />

          {/* HUD superior derecho: FPS, Créditos, Buffs y botón de sonido */}
          <div className="fixed top-4 right-4 z-20 flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              {hud.settings.showFps && (
                <div className="pointer-events-none rounded-lg border border-zinc-700/80 bg-zinc-950/80 px-2.5 py-1.5 font-mono text-xs font-semibold text-emerald-300 backdrop-blur-sm">
                  {hud.fps} FPS
                </div>
              )}
              <div className="pointer-events-none rounded-lg border border-amber-400/40 bg-zinc-950/80 px-3 py-1.5 text-xs font-mono font-bold text-amber-300 backdrop-blur-sm">
                {hud.credits} ₡
              </div>
              <button
                type="button"
                onClick={() => controllerRef.current?.toggleMute()}
                className="rounded-lg border border-zinc-700/80 bg-zinc-950/75 px-3 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur-sm hover:bg-zinc-900 cursor-pointer"
              >
                {hud.muted ? 'Sonido: OFF' : 'Sonido: ON'}
              </button>
            </div>
            {hud.damageBoostRemainingMs > 0 && hud.phase === 'playing' && (
              <div className="pointer-events-none rounded-full border border-amber-400/60 bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-200 shadow-lg backdrop-blur-sm">
                Buff de Daño +25% · {Math.ceil(hud.damageBoostRemainingMs / 1000)}s
              </div>
            )}
            {hud.staminaBoostRemainingMs > 0 && hud.phase === 'playing' && (
              <div className="pointer-events-none rounded-full border border-sky-400/60 bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-200 shadow-lg backdrop-blur-sm">
                Adrenalina · {Math.ceil(hud.staminaBoostRemainingMs / 1000)}s
              </div>
            )}
          </div>

          {/* Panel superior izquierdo: Sala, Objetivo y Jugadores */}
          <div className="pointer-events-none fixed top-4 left-4 z-10 flex flex-col gap-2 max-w-sm">
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/75 px-4 py-2.5 backdrop-blur-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span className="font-mono font-semibold text-emerald-400">
                  SALA: {hud.roomCode}
                </span>
                <span>·</span>
                <span>
                  {hud.players.length}/{MAX_PLAYERS_PER_ROOM} jugadores
                </span>
                <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                  {hud.difficultyScale.label}
                </span>
              </div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {hud.sceneName}
              </div>
              {hud.objectives.length > 0 && (
                <ul className="mt-1.5 space-y-1">
                  {hud.objectives.map((obj) => {
                    const holdPct = Math.round((obj.holdRatio ?? 0) * 100);
                    return (
                      <li key={obj.id} className="text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-mono font-bold shrink-0 ${
                                obj.completed ? 'text-emerald-400' : 'text-amber-300'
                              }`}
                            >
                              {obj.completed ? '[✓]' : '[ ]'}
                            </span>
                            <span
                              className={`truncate ${
                                obj.completed
                                  ? 'text-emerald-300/80 line-through'
                                  : 'text-zinc-200'
                              }`}
                            >
                              {obj.label}
                            </span>
                          </span>
                          <span
                            className={`font-mono text-[11px] shrink-0 ${
                              obj.completed
                                ? 'text-emerald-400'
                                : obj.isBeingHeld
                                  ? 'text-emerald-300'
                                  : 'text-amber-300'
                            }`}
                          >
                            {obj.type === 'hold_zone'
                              ? `${holdPct}%`
                              : `(${obj.progress}/${obj.target})`}
                          </span>
                        </div>
                        {obj.type === 'hold_zone' && !obj.completed && (
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                            <div
                              className={`h-full transition-all duration-100 ${
                                obj.isBeingHeld ? 'bg-emerald-400' : 'bg-sky-400'
                              }`}
                              style={{ width: `${holdPct}%` }}
                            />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {hud.portalUnlocked && (
                <div className="text-xs font-semibold mt-1.5 text-emerald-400">
                  {LEVELS[hud.sceneId].trigger.targetScene === null
                    ? '¡Extracción abierta! Alcancen el punto de extracción'
                    : '¡Portal abierto! Avancen al siguiente escenario'}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3.5 py-2 backdrop-blur-sm">
              <ul className="space-y-1">
                {hud.players.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 text-xs text-zinc-200"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="truncate">
                        {p.name}
                        {p.id === hud.localPlayerId ? ' (Tú)' : ''}
                      </span>
                    </span>
                    <span
                      className={`font-mono text-[11px] ${
                        p.isAlive ? 'text-zinc-400' : 'text-rose-400'
                      }`}
                    >
                      {p.isAlive ? `${p.hp} HP` : 'CAÍDO'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Barra de vida + Botiquín portátil + Cooldown de Patada (inferior izquierda) */}
          <div className="pointer-events-none fixed bottom-5 left-5 z-10 flex flex-col gap-2 w-64">
            <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/80 px-4 py-2 text-xs backdrop-blur-sm">
              <span className="font-semibold text-zinc-200">
                <span className="font-mono text-emerald-400">Q</span> · Botiquín:{' '}
                <span className="font-mono font-bold text-white">
                  {hud.medkits}/{SHOP_MEDKIT_MAX}
                </span>
              </span>
              {hud.meleeUpgradeLevel > 0 && (
                <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                  Melee +{hud.meleeUpgradeLevel * 10}%
                </span>
              )}
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/80 px-4 py-2.5 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold uppercase tracking-wider text-zinc-300">
                  Patada (E / Clic Der)
                </span>
                <span
                  className={`font-mono font-semibold ${
                    kickRemainingMs <= 0 ? 'text-sky-400' : 'text-zinc-400'
                  }`}
                >
                  {kickRemainingMs <= 0
                    ? 'LISTA'
                    : `${(kickRemainingMs / 1000).toFixed(1)}s`}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full transition-all duration-75 ${
                    kickRemainingMs <= 0 ? 'bg-sky-400' : 'bg-zinc-500'
                  }`}
                  style={{ width: `${kickReadyPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/80 px-4 py-3 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold uppercase tracking-wider text-zinc-300">
                  Salud
                </span>
                <span className="font-mono font-bold text-white">
                  {hud.hp} / {hud.maxHp}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full transition-all duration-150 ${hpColor}`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>

              <div className="mt-2.5">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold uppercase tracking-wider text-zinc-400">
                    Resistencia
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      hud.staminaExhausted ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    {hud.staminaExhausted
                      ? 'AGOTADA'
                      : `${Math.round(hud.stamina)} / ${hud.maxStamina}`}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full transition-all duration-75 ${
                      hud.staminaExhausted
                        ? 'bg-amber-400/75 animate-pulse'
                        : 'bg-[#38bdf8]'
                    }`}
                    style={{ width: `${staminaPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Widget de Arma & Munición + Leyenda compacta de controles (inferior derecha) */}
          {hud.phase === 'playing' && (
            <div className="pointer-events-none fixed bottom-5 right-5 z-10 flex flex-col items-end gap-2 max-w-sm">
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/80 px-3.5 py-2.5 backdrop-blur-sm space-y-1.5 min-w-[220px]">
                <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs">
                  {WEAPON_SLOTS.filter((slot) =>
                    hud.ownedWeapons.includes(slot.id)
                  ).map((slot) => {
                    const isEquipped = hud.equippedWeapon === slot.id;
                    const activeClass =
                      slot.id === 'melee'
                        ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                        : 'border border-amber-400/60 bg-amber-500/20 text-amber-200';
                    return (
                      <span
                        key={slot.id}
                        className={`rounded-md px-2 py-0.5 font-mono font-semibold ${
                          isEquipped
                            ? activeClass
                            : 'border border-zinc-800 bg-zinc-900/80 text-zinc-400'
                        }`}
                      >
                        [{slot.key}] {slot.label}
                      </span>
                    );
                  })}
                </div>

                {isFirearm(hud.equippedWeapon) && (
                  <div className="flex items-center justify-between text-xs border-t border-zinc-800/80 pt-1.5">
                    <span className="text-[11px] uppercase tracking-wider text-zinc-400">
                      Munición
                    </span>
                    {hud.isReloading ? (
                      <span className="font-mono font-semibold text-amber-300 animate-pulse">
                        Recargando...
                      </span>
                    ) : (
                      <span
                        className={`font-mono text-sm font-bold ${
                          hud.weaponAmmo[hud.equippedWeapon].inMag === 0
                            ? 'text-rose-400'
                            : 'text-white'
                        }`}
                      >
                        {hud.weaponAmmo[hud.equippedWeapon].inMag}{' '}
                        <span className="text-zinc-500">/</span>{' '}
                        <span className="text-zinc-300">
                          {hud.weaponAmmo[hud.equippedWeapon].reserve}
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {hud.showControlsHelp ? (
                <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/75 px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-300 backdrop-blur-sm space-y-1">
                  <p>
                    <span className="font-mono font-semibold text-white">WASD</span> Mover ·{' '}
                    <span className="font-mono font-semibold text-white">Shift</span> Correr ·{' '}
                    <span className="font-mono font-semibold text-white">Espacio</span> Saltar / Trepar
                  </p>
                  <p>
                    <span className="font-mono font-semibold text-white">C / Ctrl</span> Deslizar ·{' '}
                    <span className="font-mono font-semibold text-white">Shift + Espacio</span> Vault
                  </p>
                  <p>
                    <span className="font-mono font-semibold text-white">Clic Izq / F</span> Golpe / Disparo ·{' '}
                    <span className="font-mono font-semibold text-white">Clic Der / E</span> Patada
                  </p>
                  <p>
                    <span className="font-mono font-semibold text-white">1-4 / Rueda</span> Cambiar arma ·{' '}
                    <span className="font-mono font-semibold text-white">R</span> Recargar
                  </p>
                  <p>
                    <span className="font-mono font-semibold text-white">Q</span> Botiquín ·{' '}
                    <span className="font-mono font-semibold text-white">B</span> Tienda ·{' '}
                    <span className="font-mono font-semibold text-white">O</span> Opciones ·{' '}
                    <span className="font-mono font-semibold text-zinc-200">H</span> Ocultar
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-1 text-[11px] text-zinc-400 backdrop-blur-sm">
                  <span className="font-mono font-semibold text-zinc-200">H</span> Mostrar controles
                </div>
              )}
            </div>
          )}

          {/* Pista contextual (inferior centro, máx 1 a la vez) */}
          {hud.contextHint && hud.phase === 'playing' && hud.isAlive && (
            <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-20">
              <div className="rounded-full border border-amber-400/45 bg-zinc-950/90 px-4 py-1.5 text-xs font-medium text-amber-200 shadow-lg backdrop-blur-sm whitespace-nowrap">
                {hud.contextHint}
              </div>
            </div>
          )}

          {/* Notificación de eventos */}
          {hud.toastMessage && hud.phase === 'playing' && (
            <div className="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 z-20">
              <div className="rounded-full border border-emerald-400/40 bg-zinc-950/90 px-5 py-2 text-sm font-medium text-emerald-200 shadow-lg backdrop-blur-sm">
                {hud.toastMessage}
              </div>
            </div>
          )}

          {/* Mira central con feedback de ataque y hitmarker X */}
          {hud.pointerLocked && hud.isAlive && hud.phase === 'playing' && (
            <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
              <div className="relative flex items-center justify-center">
                {hud.hitmarker !== 'none' && (
                  <svg
                    viewBox="0 0 36 36"
                    className={`absolute transition-transform duration-75 ${
                      hud.hitmarker === 'critical'
                        ? 'h-10 w-10 text-rose-500 scale-110 drop-shadow-[0_0_6px_rgba(244,63,94,0.85)]'
                        : 'h-7 w-7 text-amber-200 drop-shadow-[0_0_4px_rgba(0,0,0,0.9)]'
                    }`}
                    aria-hidden="true"
                  >
                    <g
                      stroke="currentColor"
                      strokeWidth={hud.hitmarker === 'critical' ? 3.4 : 2.5}
                      strokeLinecap="round"
                    >
                      <line x1="6" y1="6" x2="13" y2="13" />
                      <line x1="30" y1="6" x2="23" y2="13" />
                      <line x1="6" y1="30" x2="13" y2="23" />
                      <line x1="30" y1="30" x2="23" y2="23" />
                    </g>
                  </svg>
                )}
                <div
                  className={`rounded-full transition-transform duration-100 ${
                    hud.attackFlash
                      ? 'h-3.5 w-3.5 bg-amber-300 ring-2 ring-amber-500/80 scale-125'
                      : 'h-2 w-2 bg-white/90 ring-2 ring-zinc-950/60'
                  }`}
                />
              </div>
            </div>
          )}

          {/* Banner de jugador derrotado */}
          {!hud.isAlive && hud.phase === 'playing' && (
            <div className="pointer-events-none fixed inset-0 z-15 flex items-center justify-center bg-rose-950/35">
              <div className="rounded-2xl border border-rose-500/50 bg-zinc-950/90 px-6 py-4 text-center shadow-2xl">
                <p className="text-lg font-bold text-rose-300">Has caído</p>
                <p className="text-xs text-zinc-300 mt-1">
                  Reapareciendo en {PLAYER_RESPAWN_MS / 1000} segundos...
                </p>
              </div>
            </div>
          )}

          {/* Overlay de Victoria (Extracción Completada) */}
          {hud.phase === 'victory' && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/75 backdrop-blur-sm p-4">
              <div className="w-full max-w-2xl rounded-2xl border border-sky-400/40 bg-zinc-900/95 p-7 text-center shadow-2xl space-y-5">
                <div className="inline-flex items-center justify-center rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-sky-300">
                  Misión Cumplida
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white">
                    ¡Extracción Completada!
                  </h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    {hud.victoryTriggeredBy
                      ? `${hud.victoryTriggeredBy} activó la extracción final.`
                      : 'El equipo superó los 5 escenarios.'}
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 py-3">
                  <div className="text-xs uppercase tracking-wider text-zinc-400">
                    Tiempo total
                  </div>
                  <div className="mt-1 font-mono text-4xl font-bold text-sky-300">
                    {formatDuration(hud.victoryElapsedMs)}
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/75 text-left">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 text-zinc-400 uppercase tracking-wider">
                        <th className="px-3 py-2 font-medium">Jugador</th>
                        <th className="px-2 py-2 text-right font-medium">Kills</th>
                        <th className="px-2 py-2 text-right font-medium">Daño</th>
                        <th className="px-2 py-2 text-right font-medium">Caídas</th>
                        <th className="px-2 py-2 text-right font-medium">Botiquines</th>
                        <th className="px-2 py-2 text-right font-medium">Cajas</th>
                        <th className="px-3 py-2 text-right font-medium text-amber-300">Créditos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                      {hud.players.map((p) => (
                        <tr key={p.id} className="text-zinc-200">
                          <td className="px-3 py-2 font-medium">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: p.color }}
                              />
                              <span className="truncate max-w-[140px]">
                                {p.name}
                                {p.id === hud.localPlayerId ? ' (Tú)' : ''}
                              </span>
                            </span>
                          </td>
                          <td className="px-2 py-2 text-right font-mono">{p.stats.kills}</td>
                          <td className="px-2 py-2 text-right font-mono">
                            {p.stats.damageDealt}
                          </td>
                          <td className="px-2 py-2 text-right font-mono">{p.stats.deaths}</td>
                          <td className="px-2 py-2 text-right font-mono">
                            {p.stats.healsUsed}
                          </td>
                          <td className="px-2 py-2 text-right font-mono">
                            {p.stats.cratesOpened}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-amber-300">
                            {p.stats.credits} ₡
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.restartRun()}
                    className="flex-1 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 cursor-pointer"
                  >
                    Jugar de nuevo
                  </button>
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.returnToLobby()}
                    className="flex-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-4 py-2.5 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/25 cursor-pointer"
                  >
                    Volver al lobby
                  </button>
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.leaveRoom()}
                    className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-700 hover:text-white cursor-pointer"
                  >
                    Salir de sala
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Overlay para reanudar PointerLock */}
          {!hud.pointerLocked &&
            hud.phase === 'playing' &&
            !hud.shopOpen &&
            !hud.optionsOpen && (
              <div className="fixed inset-0 z-10 flex items-center justify-center bg-zinc-950/45">
                <div className="rounded-2xl border border-zinc-700 bg-zinc-900/95 px-6 py-5 text-center shadow-2xl space-y-3 max-w-sm">
                  <p className="text-base font-semibold text-white">
                    Cursor liberado
                  </p>
                  <p className="text-xs text-zinc-400">
                    WASD mover · Shift correr · C/Ctrl deslizar · Shift+Espacio vault · Clic Izq/F golpe · Clic Der/E patada · Q botiquín
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => controllerRef.current?.requestPointerLock()}
                      className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                    >
                      Haz clic para jugar
                    </button>
                    <button
                      type="button"
                      onClick={() => controllerRef.current?.setShopOpen(true)}
                      className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                    >
                      Tienda (B)
                    </button>
                    <button
                      type="button"
                      onClick={() => controllerRef.current?.setOptionsOpen(true)}
                      className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700 hover:text-white cursor-pointer"
                    >
                      Opciones (O)
                    </button>
                    <button
                      type="button"
                      onClick={() => controllerRef.current?.leaveRoom()}
                      className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-700 hover:text-white cursor-pointer"
                    >
                      Salir de sala
                    </button>
                  </div>
                </div>
              </div>
            )}
        </>
      )}

      {/* Badge de FPS cuando no está en partida */}
      {hud && (!hud.inRoom || hud.phase === 'lobby') && hud.settings.showFps && (
        <div className="pointer-events-none fixed top-4 right-4 z-30 rounded-lg border border-zinc-700/80 bg-zinc-950/80 px-2.5 py-1.5 font-mono text-xs font-semibold text-emerald-300 backdrop-blur-sm">
          {hud.fps} FPS
        </div>
      )}

      {/* Modal de Tienda de Suministros */}
      {hud && hud.shopOpen && hud.inRoom && hud.phase !== 'victory' && (
        <ShopModal
          credits={hud.credits}
          medkits={hud.medkits}
          meleeUpgradeLevel={hud.meleeUpgradeLevel}
          ownedWeapons={hud.ownedWeapons}
          weaponAmmo={hud.weaponAmmo}
          damageBoostRemainingMs={hud.damageBoostRemainingMs}
          staminaBoostRemainingMs={hud.staminaBoostRemainingMs}
          onBuy={(itemId) => controllerRef.current?.buyShopItem(itemId)}
          onClose={() => controllerRef.current?.setShopOpen(false)}
        />
      )}

      {/* Modal de Opciones */}
      {hud && hud.optionsOpen && (
        <OptionsModal
          settings={hud.settings}
          lifetimeStats={hud.lifetimeStats}
          onUpdateSettings={(partial) =>
            controllerRef.current?.updateSettings(partial)
          }
          onClose={() => controllerRef.current?.setOptionsOpen(false)}
        />
      )}
    </div>
  );
}
