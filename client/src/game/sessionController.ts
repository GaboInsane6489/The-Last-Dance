import {
  BOOST_DAMAGE_MULTIPLIER,
  LEVELS,
  MAX_PLAYER_HP,
  MAX_STAMINA,
  PLAYER_ATTACK_DAMAGE,
  PLAYER_KICK_COOLDOWN_MS,
  PLAYER_KICK_DAMAGE,
  PLAYER_RESPAWN_MS,
  SHOP_ITEMS,
  SHOP_MELEE_UPGRADE_STEP,
  WEAPON_STATS,
  createEmptyWeaponAmmo,
  createInitialSkillState,
  getCoopDifficultyScaling,
  getEffectiveFirearmStats,
  isFirearm,
  type DifficultyScale,
  type EnemyKind,
  type EnemyState,
  type FirearmId,
  type GlobalSkillBranch,
  type ObjectiveState,
  type PlayerSkillState,
  type PlayerState,
  type RoomPhase,
  type RoomState,
  type SceneId,
  type ShopItemId,
  type WeaponAmmoState,
  type WeaponId,
} from '@tld/shared';
import { GameSocketClient } from '../network/socketClient.js';
import { GameEngine } from './GameEngine.js';
import { SoundManager } from './soundManager.js';
import {
  addLifetimeStats,
  loadLifetimeStats,
  loadUserSettings,
  saveUserSettings,
  type LifetimeStats,
  type UserSettings,
} from './userSettings.js';

export type HitmarkerKind = 'none' | 'normal' | 'critical';

type ContextHintId = 'scene_start' | 'climb_edge' | 'brute_near' | 'portal_open';

export interface HudSnapshot {
  connected: boolean;
  inRoom: boolean;
  roomCode: string;
  phase: RoomPhase;
  hostId: string | null;
  localPlayerId: string | null;
  sceneId: SceneId;
  sceneName: string;
  sceneSubtitle: string;
  players: PlayerState[];
  enemyCount: number;
  objectives: ObjectiveState[];
  difficultyScale: DifficultyScale;
  portalUnlocked: boolean;
  victoryElapsedMs: number;
  victoryTriggeredBy: string | null;
  hp: number;
  maxHp: number;
  xp: number;
  level: number;
  skillPoints: number;
  skills: PlayerSkillState;
  stamina: number;
  maxStamina: number;
  staminaExhausted: boolean;
  credits: number;
  medkits: number;
  meleeUpgradeLevel: number;
  ownedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  weaponAmmo: WeaponAmmoState;
  isReloading: boolean;
  damageBoostRemainingMs: number;
  staminaBoostRemainingMs: number;
  isAlive: boolean;
  damageFlash: boolean;
  attackFlash: boolean;
  hitmarker: HitmarkerKind;
  kickReadyAt: number;
  pointerLocked: boolean;
  muted: boolean;
  settings: UserSettings;
  lifetimeStats: LifetimeStats;
  fps: number;
  shopOpen: boolean;
  skillsOpen: boolean;
  optionsOpen: boolean;
  showControlsHelp: boolean;
  contextHint: string | null;
  toastMessage: string | null;
}

type HudListener = (snapshot: HudSnapshot) => void;

export class SessionController {
  private engine: GameEngine;
  private socketClient: GameSocketClient;
  private sound = new SoundManager();
  private listeners = new Set<HudListener>();
  private enemyKinds = new Map<string, EnemyKind>();
  private prevCollectedObjectiveItems = 0;
  private toastTimeout: number | null = null;
  private damageTimeout: number | null = null;
  private attackTimeout: number | null = null;
  private hitmarkerTimeout: number | null = null;
  private hintTimeout: number | null = null;
  private activeHintId: ContextHintId | null = null;
  private shownSessionHints = new Set<ContextHintId>();
  private shownSceneHints = new Set<ContextHintId>();

  private state: HudSnapshot = {
    connected: false,
    inRoom: false,
    roomCode: '',
    phase: 'lobby',
    hostId: null,
    localPlayerId: null,
    sceneId: 'scene_1',
    sceneName: LEVELS.scene_1.name,
    sceneSubtitle: LEVELS.scene_1.subtitle,
    players: [],
    enemyCount: 0,
    objectives: [],
    difficultyScale: getCoopDifficultyScaling(1),
    portalUnlocked: false,
    victoryElapsedMs: 0,
    victoryTriggeredBy: null,
    hp: MAX_PLAYER_HP,
    maxHp: MAX_PLAYER_HP,
    xp: 0,
    level: 1,
    skillPoints: 0,
    skills: createInitialSkillState(),
    stamina: MAX_STAMINA,
    maxStamina: MAX_STAMINA,
    staminaExhausted: false,
    credits: 0,
    medkits: 0,
    meleeUpgradeLevel: 0,
    ownedWeapons: ['melee'],
    equippedWeapon: 'melee',
    weaponAmmo: createEmptyWeaponAmmo(),
    isReloading: false,
    damageBoostRemainingMs: 0,
    staminaBoostRemainingMs: 0,
    isAlive: true,
    damageFlash: false,
    attackFlash: false,
    hitmarker: 'none',
    kickReadyAt: 0,
    pointerLocked: false,
    muted: false,
    settings: loadUserSettings(),
    lifetimeStats: loadLifetimeStats(),
    fps: 0,
    shopOpen: false,
    skillsOpen: false,
    optionsOpen: false,
    showControlsHelp: false,
    contextHint: null,
    toastMessage: null,
  };

  constructor(canvasContainer: HTMLElement) {
    this.state.muted = this.state.settings.muted;
    this.sound.setMasterVolume(this.state.settings.masterVolume);
    this.sound.setMuted(this.state.settings.muted);

    this.engine = new GameEngine(canvasContainer, {
      onLocalTransform: (payload) => {
        if (this.state.inRoom && this.state.phase === 'playing') {
          this.socketClient.sendTransform(payload);
        }
      },
      onLocalAttack: (payload) => {
        if (this.state.inRoom && this.state.isAlive && this.state.phase === 'playing') {
          this.sound.unlock();
          if (payload.attackType === 'kick') {
            this.sound.playKick();
            this.dismissContextHint('brute_near');
            this.updateState({ kickReadyAt: Date.now() + PLAYER_KICK_COOLDOWN_MS });
          } else {
            this.sound.playSwing();
          }
          this.socketClient.sendAttack(payload);
          this.triggerAttackFlash();
        }
      },
      onLocalShoot: (payload) => {
        if (
          !this.state.inRoom ||
          !this.state.isAlive ||
          this.state.phase !== 'playing' ||
          !isFirearm(this.state.equippedWeapon) ||
          !this.state.ownedWeapons.includes(this.state.equippedWeapon)
        ) {
          return;
        }
        if (this.state.isReloading) return;

        const weaponId: FirearmId = this.state.equippedWeapon;
        const ammo = this.state.weaponAmmo[weaponId];

        this.sound.unlock();
        if (ammo.inMag <= 0) {
          if (ammo.reserve > 0) {
            this.reloadWeapon();
          } else {
            this.sound.playPistolEmpty();
          }
          return;
        }

        this.playWeaponShotSound(weaponId, 1);
        this.engine.triggerWeaponRecoil(weaponId);
        this.triggerAttackFlash();
        this.socketClient.sendPlayerShoot(payload);
      },
      onWheelWeaponCycle: (direction) => {
        if (
          !this.state.inRoom ||
          !this.state.isAlive ||
          this.state.phase !== 'playing' ||
          this.state.shopOpen ||
          this.state.skillsOpen ||
          this.state.optionsOpen
        ) {
          return;
        }
        const owned = this.state.ownedWeapons;
        if (owned.length <= 1) return;
        const currentIdx = owned.indexOf(this.state.equippedWeapon);
        const startIdx = currentIdx >= 0 ? currentIdx : 0;
        const nextIdx = (startIdx + direction + owned.length) % owned.length;
        this.switchWeapon(owned[nextIdx]);
      },
      onEmptyTrigger: () => {
        this.sound.unlock();
        this.sound.playPistolEmpty();
      },
      onJumpOrMantle: (isMantle) => {
        this.sound.playJump(isMantle);
        if (isMantle) {
          this.dismissContextHint('climb_edge');
        }
      },
      onSlide: () => {
        this.sound.playSlide();
      },
      onVault: () => {
        this.sound.playVault();
        this.dismissContextHint('climb_edge');
      },
      onStaminaChange: (stamina, staminaExhausted) => {
        this.updateState({ stamina, staminaExhausted });
      },
      onNearClimbableLedge: () => {
        if (this.state.inRoom && this.state.isAlive && this.state.phase === 'playing') {
          this.showContextHint(
            'climb_edge',
            'Camina hacia un bloque bajo o pulsa Espacio cerca del borde para trepar',
            'session',
            5000
          );
        }
      },
      onPointerLockChange: (locked) => {
        this.updateState({ pointerLocked: locked });
      },
      onFpsSample: (fps) => {
        if (this.state.settings.showFps && fps !== this.state.fps) {
          this.updateState({ fps });
        }
      },
    });

    this.engine.applySettings(this.state.settings);

    window.addEventListener('keydown', this.handleGlobalKeyDown);

    this.socketClient = new GameSocketClient({
      onConnect: () => {
        this.updateState({ connected: true });
      },
      onDisconnect: () => {
        this.engine.setActive(false);
        this.engine.setStaminaBoostActive(false);
        this.engine.setMobilityLevel(0);
        this.engine.setWeaponVisualState('melee', false);
        this.engine.clearRemotePlayers();
        this.engine.clearEnemies();
        this.engine.clearPickups();
        this.engine.clearCrates();
        this.engine.clearObjectives();
        this.prevCollectedObjectiveItems = 0;
        this.enemyKinds.clear();
        this.shownSceneHints.clear();
        this.shownSessionHints.clear();
        this.clearContextHint();
        this.updateState({
          connected: false,
          inRoom: false,
          roomCode: '',
          phase: 'lobby',
          hostId: null,
          localPlayerId: null,
          players: [],
          enemyCount: 0,
          objectives: [],
          difficultyScale: getCoopDifficultyScaling(1),
          portalUnlocked: false,
          victoryElapsedMs: 0,
          victoryTriggeredBy: null,
          hp: MAX_PLAYER_HP,
          maxHp: MAX_PLAYER_HP,
          xp: 0,
          level: 1,
          skillPoints: 0,
          skills: createInitialSkillState(),
          stamina: MAX_STAMINA,
          staminaExhausted: false,
          credits: 0,
          medkits: 0,
          meleeUpgradeLevel: 0,
          ownedWeapons: ['melee'],
          equippedWeapon: 'melee',
          weaponAmmo: createEmptyWeaponAmmo(),
          isReloading: false,
          damageBoostRemainingMs: 0,
          staminaBoostRemainingMs: 0,
          isAlive: true,
          damageFlash: false,
          hitmarker: 'none',
          pointerLocked: false,
          shopOpen: false,
          skillsOpen: false,
        });
      },
      onRoomStateUpdated: (room) => {
        this.applyRoomStateUpdate(room);
      },
      onMatchStarted: (room) => {
        this.applyMatchStarted(room);
      },
      onPlayerJoined: (player) => {
        if (player.id === this.state.localPlayerId) return;
        this.engine.upsertRemotePlayer(player);
        const players = [
          ...this.state.players.filter((p) => p.id !== player.id),
          player,
        ];
        this.updateState({ players });
        this.showToast(
          this.state.phase === 'playing'
            ? `${player.name} se unió al equipo (Dificultad ajustada)`
            : `${player.name} se unió a la sala`
        );
      },
      onPlayerLeft: (playerId) => {
        const leaving = this.state.players.find((p) => p.id === playerId);
        this.engine.removeRemotePlayer(playerId);
        this.updateState({
          players: this.state.players.filter((p) => p.id !== playerId),
        });
        if (leaving) {
          this.showToast(`${leaving.name} salió de la sala`);
        }
      },
      onPlayerMoved: (event) => {
        if (event.id === this.state.localPlayerId) return;
        this.engine.updateRemotePlayer(event);
      },
      onWorldTick: (event) => {
        this.recordEnemyKinds(event.enemies);
        this.engine.syncEnemies(event.enemies, false);
        this.syncObjectivesState(event.objectives, false);
        this.checkBruteProximityHint(event.enemies);

        for (const crate of event.crates) {
          if (crate.opened) {
            this.engine.markCrateOpened(crate.id);
          }
        }

        const localSync = event.playerSync.find(
          (p) => p.id === this.state.localPlayerId
        );
        const hpChanged =
          localSync !== undefined && localSync.hp !== this.state.hp;
        const maxHpChanged =
          localSync !== undefined && localSync.maxHp !== this.state.maxHp;
        const xpChanged =
          localSync !== undefined && localSync.xp !== this.state.xp;
        const levelChanged =
          localSync !== undefined && localSync.level !== this.state.level;
        const skillPointsChanged =
          localSync !== undefined &&
          localSync.skillPoints !== this.state.skillPoints;
        const skillsChanged =
          localSync !== undefined &&
          (localSync.skills.global.vitality !== this.state.skills.global.vitality ||
            localSync.skills.global.mobility !== this.state.skills.global.mobility ||
            localSync.skills.global.tactics !== this.state.skills.global.tactics ||
            localSync.skills.weaponLevels.melee !== this.state.skills.weaponLevels.melee ||
            localSync.skills.weaponLevels.pistol !== this.state.skills.weaponLevels.pistol ||
            localSync.skills.weaponLevels.shotgun !== this.state.skills.weaponLevels.shotgun ||
            localSync.skills.weaponLevels.smg !== this.state.skills.weaponLevels.smg);
        const creditsChanged =
          localSync !== undefined && localSync.credits !== this.state.credits;
        const medkitsChanged =
          localSync !== undefined && localSync.medkits !== this.state.medkits;
        const meleeUpgradeChanged =
          localSync !== undefined &&
          localSync.meleeUpgradeLevel !== this.state.meleeUpgradeLevel;
        const equippedWeaponChanged =
          localSync !== undefined &&
          localSync.equippedWeapon !== this.state.equippedWeapon;
        const ownedWeaponsChanged =
          localSync !== undefined &&
          (localSync.ownedWeapons.length !== this.state.ownedWeapons.length ||
            localSync.ownedWeapons.some((w, i) => w !== this.state.ownedWeapons[i]));
        const weaponAmmoChanged =
          localSync !== undefined &&
          (['pistol', 'shotgun', 'smg'] as const).some(
            (id) =>
              localSync.weaponAmmo[id].inMag !== this.state.weaponAmmo[id].inMag ||
              localSync.weaponAmmo[id].reserve !== this.state.weaponAmmo[id].reserve
          );
        const reloadingChanged =
          localSync !== undefined &&
          localSync.isReloading !== this.state.isReloading;
        const nextBoostMs = localSync?.damageBoostRemainingMs ?? 0;
        const boostChanged =
          localSync !== undefined &&
          (Math.ceil(nextBoostMs / 200) !==
            Math.ceil(this.state.damageBoostRemainingMs / 200) ||
            (nextBoostMs === 0) !== (this.state.damageBoostRemainingMs === 0));
        const nextStaminaBoostMs = localSync?.staminaBoostRemainingMs ?? 0;
        const staminaBoostChanged =
          localSync !== undefined &&
          (Math.ceil(nextStaminaBoostMs / 200) !==
            Math.ceil(this.state.staminaBoostRemainingMs / 200) ||
            (nextStaminaBoostMs === 0) !== (this.state.staminaBoostRemainingMs === 0));

        if (localSync !== undefined) {
          this.engine.setStaminaBoostActive(nextStaminaBoostMs > 0);
          this.engine.setMobilityLevel(localSync.skills.global.mobility);
          this.engine.setWeaponVisualState(
            localSync.equippedWeapon,
            localSync.isReloading
          );
        }

        const enemyCountChanged = event.enemies.length !== this.state.enemyCount;
        const objectivesChanged = this.haveObjectivesChanged(
          this.state.objectives,
          event.objectives
        );
        const difficultyChanged =
          event.difficultyScale.playerCount !== this.state.difficultyScale.playerCount ||
          event.difficultyScale.label !== this.state.difficultyScale.label;
        if (
          enemyCountChanged ||
          objectivesChanged ||
          hpChanged ||
          maxHpChanged ||
          xpChanged ||
          levelChanged ||
          skillPointsChanged ||
          skillsChanged ||
          creditsChanged ||
          medkitsChanged ||
          meleeUpgradeChanged ||
          equippedWeaponChanged ||
          ownedWeaponsChanged ||
          weaponAmmoChanged ||
          reloadingChanged ||
          boostChanged ||
          staminaBoostChanged ||
          difficultyChanged
        ) {
          this.updateState({
            ...(enemyCountChanged ? { enemyCount: event.enemies.length } : {}),
            ...(objectivesChanged ? { objectives: event.objectives } : {}),
            ...(hpChanged && localSync ? { hp: localSync.hp } : {}),
            ...(maxHpChanged && localSync ? { maxHp: localSync.maxHp } : {}),
            ...(xpChanged && localSync ? { xp: localSync.xp } : {}),
            ...(levelChanged && localSync ? { level: localSync.level } : {}),
            ...(skillPointsChanged && localSync
              ? { skillPoints: localSync.skillPoints }
              : {}),
            ...(skillsChanged && localSync
              ? {
                  skills: {
                    global: { ...localSync.skills.global },
                    weaponLevels: { ...localSync.skills.weaponLevels },
                  },
                }
              : {}),
            ...(creditsChanged && localSync ? { credits: localSync.credits } : {}),
            ...(medkitsChanged && localSync ? { medkits: localSync.medkits } : {}),
            ...(meleeUpgradeChanged && localSync
              ? { meleeUpgradeLevel: localSync.meleeUpgradeLevel }
              : {}),
            ...(equippedWeaponChanged && localSync
              ? { equippedWeapon: localSync.equippedWeapon }
              : {}),
            ...(ownedWeaponsChanged && localSync
              ? { ownedWeapons: [...localSync.ownedWeapons] }
              : {}),
            ...(weaponAmmoChanged && localSync
              ? {
                  weaponAmmo: {
                    pistol: { ...localSync.weaponAmmo.pistol },
                    shotgun: { ...localSync.weaponAmmo.shotgun },
                    smg: { ...localSync.weaponAmmo.smg },
                  },
                }
              : {}),
            ...(reloadingChanged && localSync
              ? { isReloading: localSync.isReloading }
              : {}),
            ...(boostChanged ? { damageBoostRemainingMs: nextBoostMs } : {}),
            ...(staminaBoostChanged
              ? { staminaBoostRemainingMs: nextStaminaBoostMs }
              : {}),
            ...(difficultyChanged ? { difficultyScale: event.difficultyScale } : {}),
          });
        }
      },
      onShotFired: (event) => {
        this.engine.spawnShotTracers(event.origin, event.hits, event.weaponId);
        if (event.shooterId !== this.state.localPlayerId) {
          this.playWeaponShotSound(event.weaponId, 0.42);
        }
      },
      onEnemyHit: (event) => {
        const enemyKind =
          this.engine.getEnemyKind(event.enemyId) ??
          this.enemyKinds.get(event.enemyId) ??
          null;
        const isLocalAttacker = event.attackerId === this.state.localPlayerId;
        let displayDmg: number;
        if (typeof event.damage === 'number') {
          displayDmg = event.damage;
        } else {
          const firearmType: FirearmId | null =
            event.attackType === 'pistol' ||
            event.attackType === 'shotgun' ||
            event.attackType === 'smg'
              ? event.attackType
              : null;
          const baseDmg =
            event.attackType === 'kick'
              ? PLAYER_KICK_DAMAGE
              : firearmType !== null
                ? WEAPON_STATS[firearmType].damage
                : PLAYER_ATTACK_DAMAGE;
          const upgradeMult =
            isLocalAttacker && firearmType === null
              ? 1 + this.state.meleeUpgradeLevel * SHOP_MELEE_UPGRADE_STEP
              : 1;
          const boostMult =
            isLocalAttacker && this.state.damageBoostRemainingMs > 0
              ? BOOST_DAMAGE_MULTIPLIER
              : 1;
          const hsMult =
            event.isHeadshot && firearmType !== null
              ? WEAPON_STATS[firearmType].headshotMultiplier
              : 1;
          displayDmg = Math.round(baseDmg * upgradeMult * boostMult * hsMult);
        }

        const damageText = event.killed
          ? event.isHeadshot
            ? 'HEADSHOT!'
            : 'KILL!'
          : event.isHeadshot
            ? `-${displayDmg}!`
            : `-${displayDmg}`;

        this.engine.flashEnemyHit(event.enemyId, damageText, event.position);

        if (event.attackerId === this.state.localPlayerId) {
          if (event.killed) {
            this.sound.playEnemyKill();
          } else if (event.attackType === 'kick') {
            this.sound.playKickHit();
          } else {
            this.sound.playHit();
          }

          const isCritical =
            event.killed ||
            Boolean(event.isHeadshot) ||
            (event.attackType === 'kick' && enemyKind === 'brute');
          this.triggerHitmarker(isCritical ? 'critical' : 'normal');
        }
      },
      onPlayerDamaged: (event) => {
        const players = this.state.players.map((p) =>
          p.id === event.playerId ? { ...p, hp: event.hp, isAlive: event.isAlive } : p
        );

        if (event.playerId === this.state.localPlayerId) {
          this.engine.setLocalAlive(event.isAlive);
          this.engine.triggerDamageFeedback();
          this.sound.playDamage();
          this.triggerDamageFlash();
          this.updateState({
            players,
            hp: event.hp,
            isAlive: event.isAlive,
          });
          if (!event.isAlive) {
            this.showToast(
              `Has caído — reapareciendo en ${PLAYER_RESPAWN_MS / 1000} segundos...`
            );
          }
        } else {
          this.updateState({ players });
        }
      },
      onPlayerRespawned: (event) => {
        const players = this.state.players.map((p) =>
          p.id === event.playerId
            ? { ...p, hp: event.hp, isAlive: true, position: event.position }
            : p
        );

        if (event.playerId === this.state.localPlayerId) {
          this.engine.setLocalSpawn(event.position, 0, 0);
          this.engine.setLocalAlive(true);
          this.updateState({
            players,
            hp: event.hp,
            isAlive: true,
          });
          this.showToast('¡De vuelta en acción!');
        } else {
          this.engine.updateRemotePlayer({
            id: event.playerId,
            position: event.position,
            yaw: 0,
            pitch: 0,
          });
          this.updateState({ players });
        }
      },
      onPickupConsumed: (event) => {
        this.engine.markPickupConsumed(event.pickupId);
        const players = this.state.players.map((p) =>
          p.id === event.playerId ? { ...p, hp: event.playerHp } : p
        );

        if (event.playerId === this.state.localPlayerId) {
          this.sound.playPickup();
          this.updateState({ players, hp: event.playerHp });
          this.showToast(`Botiquín recogido (+${event.healAmount} HP)`);
        } else {
          this.updateState({ players });
          this.showToast(`${event.playerName} recogió un botiquín`);
        }
      },
      onCrateOpened: (event) => {
        this.engine.markCrateOpened(event.crateId);
        const isLocal = event.playerId === this.state.localPlayerId;
        const players = this.state.players.map((p) =>
          p.id === event.playerId
            ? {
                ...p,
                hp: event.playerHp,
                damageBoostRemainingMs:
                  event.boostDurationMs ?? p.damageBoostRemainingMs,
                stats: {
                  ...p.stats,
                  credits: event.playerCredits,
                  cratesOpened: p.stats.cratesOpened + 1,
                },
              }
            : p
        );

        if (isLocal) {
          this.sound.playCrateOpen();
          const extras: string[] = [];
          if (event.healAmount && event.healAmount > 0) {
            extras.push(`+${event.healAmount} HP`);
          }
          if (event.boostDurationMs && event.boostDurationMs > 0) {
            extras.push(`+25% daño ${Math.round(event.boostDurationMs / 1000)}s`);
          }
          const suffix = extras.length > 0 ? ` (${extras.join(', ')})` : '';
          this.updateState({
            players,
            hp: event.playerHp,
            credits: event.playerCredits,
            ...(event.boostDurationMs
              ? { damageBoostRemainingMs: event.boostDurationMs }
              : {}),
          });
          this.showToast(`Caja abierta: +${event.creditAmount} ₡${suffix}`);
        } else {
          this.updateState({ players });
          this.showToast(
            `${event.playerName} abrió una caja (+${event.creditAmount} ₡)`
          );
        }
      },
      onSceneBonusAwarded: (summary) => {
        if (summary.creditsAwarded <= 0) return;
        this.sound.playBonus();
        const tags: string[] = [];
        if (summary.noDeathBonus) tags.push('Sin caídas');
        if (summary.speedBonus) tags.push('Rápido');
        if (summary.allCratesBonus) tags.push('Todas las cajas');
        const tagText = tags.length > 0 ? `${tags.join(' · ')} — ` : '';
        this.showToast(`Bonificación: ${tagText}+${summary.creditsAwarded} ₡`);
      },
      onObjectiveCompleted: (event) => {
        this.sound.playObjectiveComplete();
        this.showToast(`Objetivo completado: ${event.label}`);
      },
      onPortalUnlocked: (event) => {
        this.engine.setPortalUnlocked(true);
        this.sound.playPortalUnlocked();
        this.dismissContextHint('scene_start');
        this.updateState({ portalUnlocked: true });
        this.showContextHint(
          'portal_open',
          LEVELS[event.sceneId].trigger.targetScene === null
            ? '¡Extracción abierta! Alcancen el punto de extracción'
            : '¡Portal abierto! Avancen al siguiente escenario',
          'scene',
          6000
        );
        this.showToast(`¡Portal desbloqueado! Avancen hacia ${event.label}`);
      },
      onTeamWipe: (event) => {
        const level = LEVELS[event.sceneId];
        this.engine.setPortalUnlocked(event.portalUnlocked);

        const localPlayer = event.players.find(
          (p) => p.id === this.state.localPlayerId
        );
        if (localPlayer) {
          this.engine.setLocalSpawn(
            localPlayer.position,
            localPlayer.yaw,
            localPlayer.pitch
          );
          this.engine.setLocalAlive(true);
        }

        if (this.state.localPlayerId) {
          this.engine.syncRemotePlayers(this.state.localPlayerId, event.players);
        }
        this.recordEnemyKinds(event.enemies, true);
        this.engine.syncEnemies(event.enemies, true);
        this.engine.syncPickups(event.pickups);
        this.engine.syncCrates(event.crates);
        this.syncObjectivesState(event.objectives, true);
        this.sound.playTeamWipe();
        this.engine.setStaminaBoostActive(false);
        this.engine.setMobilityLevel(
          localPlayer?.skills.global.mobility ?? this.state.skills.global.mobility
        );
        this.engine.setWeaponVisualState(
          localPlayer?.equippedWeapon ?? this.state.equippedWeapon,
          false
        );

        this.updateState({
          sceneId: event.sceneId,
          sceneName: level.name,
          sceneSubtitle: level.subtitle,
          phase: 'playing',
          players: event.players,
          enemyCount: event.enemies.length,
          objectives: event.objectives,
          difficultyScale: event.difficultyScale,
          portalUnlocked: event.portalUnlocked,
          hp: localPlayer?.hp ?? MAX_PLAYER_HP,
          maxHp: localPlayer?.maxHp ?? this.state.maxHp,
          xp: localPlayer?.xp ?? this.state.xp,
          level: localPlayer?.level ?? this.state.level,
          skillPoints: localPlayer?.skillPoints ?? this.state.skillPoints,
          skills: localPlayer
            ? {
                global: { ...localPlayer.skills.global },
                weaponLevels: { ...localPlayer.skills.weaponLevels },
              }
            : this.state.skills,
          credits: localPlayer?.stats.credits ?? this.state.credits,
          medkits: localPlayer?.inventory.medkits ?? this.state.medkits,
          meleeUpgradeLevel:
            localPlayer?.meleeUpgradeLevel ?? this.state.meleeUpgradeLevel,
          ownedWeapons: localPlayer
            ? [...localPlayer.ownedWeapons]
            : this.state.ownedWeapons,
          equippedWeapon:
            localPlayer?.equippedWeapon ?? this.state.equippedWeapon,
          weaponAmmo: localPlayer
            ? {
                pistol: { ...localPlayer.weaponAmmo.pistol },
                shotgun: { ...localPlayer.weaponAmmo.shotgun },
                smg: { ...localPlayer.weaponAmmo.smg },
              }
            : this.state.weaponAmmo,
          isReloading: false,
          damageBoostRemainingMs: 0,
          staminaBoostRemainingMs: 0,
          isAlive: true,
        });

        this.showToast('¡Equipo derrotado! Reiniciando escenario...');
      },
      onRunCompleted: (event) => {
        this.engine.setActive(false);
        this.engine.setStaminaBoostActive(false);
        this.engine.setMobilityLevel(0);
        this.engine.setWeaponVisualState('melee', false);
        this.sound.playVictory();
        const localPlayer = event.players.find(
          (p) => p.id === this.state.localPlayerId
        );
        const lifetimeStats = addLifetimeStats({
          matchesCompleted: 1,
          totalKills: localPlayer?.stats.kills ?? 0,
          totalDamage: localPlayer?.stats.damageDealt ?? 0,
          totalCredits: localPlayer?.stats.credits ?? 0,
        });
        this.updateState({
          phase: 'victory',
          players: event.players,
          victoryElapsedMs: event.elapsedMs,
          victoryTriggeredBy: event.triggeredBy,
          credits: localPlayer?.stats.credits ?? this.state.credits,
          medkits: localPlayer?.inventory.medkits ?? 0,
          meleeUpgradeLevel: localPlayer?.meleeUpgradeLevel ?? 0,
          damageBoostRemainingMs: 0,
          staminaBoostRemainingMs: 0,
          lifetimeStats,
          shopOpen: false,
          skillsOpen: false,
          pointerLocked: false,
        });
      },
      onShopPurchaseResult: (event) => {
        if (event.ok) {
          this.sound.playShopBuy();
          const item = SHOP_ITEMS[event.itemId];
          this.updateState({ credits: event.creditsRemaining });
          this.showToast(`Comprado: ${item ? item.name : event.itemId}`);
        } else {
          this.sound.playShopError();
          this.showToast(event.reason ?? 'No se pudo completar la compra');
        }
      },
      onPlayerLeveledUp: (event) => {
        if (event.playerId === this.state.localPlayerId) {
          this.sound.playLevelUp();
          this.updateState({
            level: event.level,
            skillPoints: event.skillPoints,
          });
          this.showToast(
            `¡Nivel ${event.level}! +1 Punto de Habilidad (pulsa K)`
          );
        }
      },
      onSkillUpgradeResult: (event) => {
        if (event.ok) {
          this.sound.playShopBuy();
          const labels: Record<string, string> = {
            vitality: 'Vitalidad',
            mobility: 'Parkour / Stamina',
            tactics: 'Táctica / Economía',
            melee: 'Melee',
            pistol: 'Pistola',
            shotgun: 'Escopeta',
            smg: 'SMG',
          };
          const label = labels[event.id] ?? event.id;
          this.showToast(`Mejorado: ${label}`);
        } else {
          this.sound.playShopError();
          this.showToast(event.reason ?? 'No se pudo aplicar la mejora');
        }
      },
      onSceneChanged: (event) => {
        const level = LEVELS[event.sceneId];
        this.engine.loadLevel(event.sceneId, event.portalUnlocked);

        const localPlayer = event.players.find(
          (p) => p.id === this.state.localPlayerId
        );
        if (localPlayer) {
          this.engine.setLocalSpawn(
            localPlayer.position,
            localPlayer.yaw,
            localPlayer.pitch
          );
          this.engine.setLocalAlive(localPlayer.isAlive);
        }

        if (this.state.localPlayerId) {
          this.engine.syncRemotePlayers(this.state.localPlayerId, event.players);
        }
        this.recordEnemyKinds(event.enemies, true);
        this.engine.syncEnemies(event.enemies, true);
        this.engine.syncPickups(event.pickups);
        this.engine.syncCrates(event.crates);
        this.syncObjectivesState(event.objectives, true);
        this.engine.setActive(true);
        this.engine.setStaminaBoostActive(
          (localPlayer?.staminaBoostRemainingMs ?? 0) > 0
        );
        this.engine.setMobilityLevel(
          localPlayer?.skills.global.mobility ?? 0
        );
        this.engine.setWeaponVisualState(
          localPlayer?.equippedWeapon ?? this.state.equippedWeapon,
          false
        );
        this.shownSceneHints.clear();
        this.clearContextHint();

        this.updateState({
          sceneId: event.sceneId,
          sceneName: level.name,
          sceneSubtitle: level.subtitle,
          phase: 'playing',
          players: event.players,
          enemyCount: event.enemies.length,
          objectives: event.objectives,
          difficultyScale: event.difficultyScale,
          portalUnlocked: event.portalUnlocked,
          victoryElapsedMs: 0,
          victoryTriggeredBy: null,
          kickReadyAt: 0,
          hp: localPlayer?.hp ?? MAX_PLAYER_HP,
          maxHp: localPlayer?.maxHp ?? MAX_PLAYER_HP,
          xp: localPlayer?.xp ?? 0,
          level: localPlayer?.level ?? 1,
          skillPoints: localPlayer?.skillPoints ?? 0,
          skills: localPlayer
            ? {
                global: { ...localPlayer.skills.global },
                weaponLevels: { ...localPlayer.skills.weaponLevels },
              }
            : createInitialSkillState(),
          credits: localPlayer?.stats.credits ?? this.state.credits,
          medkits: localPlayer?.inventory.medkits ?? 0,
          meleeUpgradeLevel: localPlayer?.meleeUpgradeLevel ?? 0,
          ownedWeapons: localPlayer ? [...localPlayer.ownedWeapons] : ['melee'],
          equippedWeapon: localPlayer?.equippedWeapon ?? 'melee',
          weaponAmmo: localPlayer
            ? {
                pistol: { ...localPlayer.weaponAmmo.pistol },
                shotgun: { ...localPlayer.weaponAmmo.shotgun },
                smg: { ...localPlayer.weaponAmmo.smg },
              }
            : createEmptyWeaponAmmo(),
          isReloading: localPlayer?.isReloading ?? false,
          damageBoostRemainingMs: localPlayer?.damageBoostRemainingMs ?? 0,
          staminaBoostRemainingMs: localPlayer?.staminaBoostRemainingMs ?? 0,
          isAlive: localPlayer?.isAlive ?? true,
        });

        if (!event.portalUnlocked && event.enemies.length > 0) {
          this.showContextHint(
            'scene_start',
            'Elimina a los enemigos para abrir el portal',
            'scene',
            5500
          );
        }

        this.showToast(
          `Cambio sincronizado a ${level.name} (activado por ${event.triggeredBy})`
        );
      },
    });
  }

  getSnapshot(): HudSnapshot {
    return this.state;
  }

  subscribe(listener: HudListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async joinRoom(roomCode: string, playerName: string): Promise<{ ok: boolean; error?: string }> {
    this.sound.unlock();
    const ack = await this.socketClient.joinRoom(roomCode, playerName);
    if (!ack.ok) {
      return { ok: false, error: ack.error };
    }

    const level = LEVELS[ack.room.sceneId];
    this.engine.loadLevel(ack.room.sceneId, ack.room.portalUnlocked);

    const me = ack.room.players.find((p) => p.id === ack.playerId);
    if (me) {
      this.engine.setLocalSpawn(me.position, me.yaw, me.pitch);
      this.engine.setLocalAlive(me.isAlive);
    }

    this.engine.syncRemotePlayers(ack.playerId, ack.room.players);
    this.recordEnemyKinds(ack.room.enemies, true);
    this.engine.syncEnemies(ack.room.enemies, true);
    this.engine.syncPickups(ack.room.pickups);
    this.engine.syncCrates(ack.room.crates);
    this.syncObjectivesState(ack.room.objectives, true);
    this.engine.setActive(ack.room.phase === 'playing');
    this.engine.setStaminaBoostActive((me?.staminaBoostRemainingMs ?? 0) > 0);
    this.engine.setMobilityLevel(me?.skills.global.mobility ?? 0);
    this.engine.setWeaponVisualState(
      me?.equippedWeapon ?? 'melee',
      me?.isReloading ?? false
    );
    this.shownSceneHints.clear();
    this.clearContextHint();

    this.updateState({
      inRoom: true,
      roomCode: ack.room.roomCode,
      phase: ack.room.phase,
      hostId: ack.room.hostId,
      localPlayerId: ack.playerId,
      sceneId: ack.room.sceneId,
      sceneName: level.name,
      sceneSubtitle: level.subtitle,
      players: ack.room.players,
      enemyCount: ack.room.enemies.length,
      objectives: ack.room.objectives,
      difficultyScale: ack.room.difficultyScale,
      portalUnlocked: ack.room.portalUnlocked,
      victoryElapsedMs: ack.room.elapsedMs ?? 0,
      victoryTriggeredBy: null,
      hp: me?.hp ?? MAX_PLAYER_HP,
      maxHp: me?.maxHp ?? MAX_PLAYER_HP,
      xp: me?.xp ?? 0,
      level: me?.level ?? 1,
      skillPoints: me?.skillPoints ?? 0,
      skills: me
        ? {
            global: { ...me.skills.global },
            weaponLevels: { ...me.skills.weaponLevels },
          }
        : createInitialSkillState(),
      credits: me?.stats.credits ?? 0,
      medkits: me?.inventory.medkits ?? 0,
      meleeUpgradeLevel: me?.meleeUpgradeLevel ?? 0,
      ownedWeapons: me ? [...me.ownedWeapons] : ['melee'],
      equippedWeapon: me?.equippedWeapon ?? 'melee',
      weaponAmmo: me
        ? {
            pistol: { ...me.weaponAmmo.pistol },
            shotgun: { ...me.weaponAmmo.shotgun },
            smg: { ...me.weaponAmmo.smg },
          }
        : createEmptyWeaponAmmo(),
      isReloading: me?.isReloading ?? false,
      damageBoostRemainingMs: me?.damageBoostRemainingMs ?? 0,
      staminaBoostRemainingMs: me?.staminaBoostRemainingMs ?? 0,
      isAlive: me?.isAlive ?? true,
      shopOpen: false,
      skillsOpen: false,
      pointerLocked: false,
    });

    if (
      ack.room.phase === 'playing' &&
      !ack.room.portalUnlocked &&
      ack.room.enemies.length > 0
    ) {
      this.showContextHint(
        'scene_start',
        'Elimina a los enemigos para abrir el portal',
        'scene',
        5500
      );
    }

    return { ok: true };
  }

  setReady(ready: boolean): void {
    this.sound.unlock();
    this.socketClient.sendSetReady(ready);
  }

  startMatch(startingScene?: SceneId): void {
    this.sound.unlock();
    this.socketClient.sendStartMatch(startingScene);
  }

  returnToLobby(): void {
    this.sound.unlock();
    this.socketClient.sendReturnToLobby();
  }

  leaveRoom(): void {
    this.socketClient.sendLeaveRoom();
    this.engine.setActive(false);
    this.engine.setStaminaBoostActive(false);
    this.engine.setMobilityLevel(0);
    this.engine.setWeaponVisualState('melee', false);
    this.engine.clearRemotePlayers();
    this.engine.clearEnemies();
    this.engine.clearPickups();
    this.engine.clearCrates();
    this.engine.clearObjectives();
    this.prevCollectedObjectiveItems = 0;
    this.enemyKinds.clear();
    this.shownSceneHints.clear();
    this.clearContextHint();
    this.updateState({
      inRoom: false,
      roomCode: '',
      phase: 'lobby',
      hostId: null,
      localPlayerId: null,
      players: [],
      enemyCount: 0,
      objectives: [],
      difficultyScale: getCoopDifficultyScaling(1),
      portalUnlocked: false,
      victoryElapsedMs: 0,
      victoryTriggeredBy: null,
      hp: MAX_PLAYER_HP,
      maxHp: MAX_PLAYER_HP,
      xp: 0,
      level: 1,
      skillPoints: 0,
      skills: createInitialSkillState(),
      stamina: MAX_STAMINA,
      staminaExhausted: false,
      credits: 0,
      medkits: 0,
      meleeUpgradeLevel: 0,
      ownedWeapons: ['melee'],
      equippedWeapon: 'melee',
      weaponAmmo: createEmptyWeaponAmmo(),
      isReloading: false,
      damageBoostRemainingMs: 0,
      staminaBoostRemainingMs: 0,
      isAlive: true,
      damageFlash: false,
      hitmarker: 'none',
      kickReadyAt: 0,
      pointerLocked: false,
      shopOpen: false,
      skillsOpen: false,
      toastMessage: null,
    });
  }

  restartRun(): void {
    this.sound.unlock();
    this.socketClient.sendRestartRun();
  }

  requestPointerLock(): void {
    this.sound.unlock();
    this.engine.lockPointer();
  }

  toggleMute(): void {
    this.sound.unlock();
    this.updateSettings({ muted: !this.state.settings.muted });
  }

  buyShopItem(itemId: ShopItemId): void {
    this.sound.unlock();
    this.socketClient.sendBuyShopItem(itemId);
  }

  upgradeGlobalSkill(branch: GlobalSkillBranch): void {
    this.sound.unlock();
    this.socketClient.sendUpgradeGlobalSkill(branch);
  }

  upgradeWeapon(weaponId: WeaponId): void {
    this.sound.unlock();
    this.socketClient.sendUpgradeWeapon(weaponId);
  }

  useMedkit(): void {
    if (
      !this.state.inRoom ||
      this.state.phase !== 'playing' ||
      !this.state.isAlive
    ) {
      return;
    }
    this.sound.unlock();
    if (this.state.medkits <= 0) {
      this.sound.playShopError();
      this.showToast('No tienes botiquines portátiles (Tienda: B)');
      return;
    }
    if (this.state.hp >= this.state.maxHp) {
      this.showToast('Salud al máximo');
      return;
    }
    this.socketClient.sendUseMedkit();
  }

  switchWeapon(weapon: WeaponId): void {
    if (
      !this.state.inRoom ||
      this.state.phase !== 'playing' ||
      !this.state.isAlive
    ) {
      return;
    }
    if (!this.state.ownedWeapons.includes(weapon)) return;
    if (this.state.equippedWeapon === weapon) return;

    this.sound.unlock();
    this.socketClient.sendSwitchWeapon(weapon);
    this.engine.setWeaponVisualState(weapon, false);
    this.updateState({ equippedWeapon: weapon, isReloading: false });
  }

  reloadWeapon(): void {
    if (
      !this.state.inRoom ||
      this.state.phase !== 'playing' ||
      !this.state.isAlive ||
      !isFirearm(this.state.equippedWeapon) ||
      !this.state.ownedWeapons.includes(this.state.equippedWeapon) ||
      this.state.isReloading
    ) {
      return;
    }

    const weaponId: FirearmId = this.state.equippedWeapon;
    const stats = getEffectiveFirearmStats(
      weaponId,
      this.state.skills.weaponLevels[weaponId]
    );
    const ammo = this.state.weaponAmmo[weaponId];
    if (ammo.inMag >= stats.magSize || ammo.reserve <= 0) {
      return;
    }

    this.sound.unlock();
    this.sound.playReload();
    this.socketClient.sendReloadWeapon();
    this.engine.setWeaponVisualState(weaponId, true);
    this.updateState({ isReloading: true });
  }

  private playWeaponShotSound(weaponId: FirearmId, volumeScale: number): void {
    if (weaponId === 'shotgun') {
      this.sound.playShotgunShot(volumeScale);
    } else if (weaponId === 'smg') {
      this.sound.playSmgShot(volumeScale);
    } else {
      this.sound.playPistolShot(volumeScale);
    }
  }

  updateSettings(partial: Partial<UserSettings>): void {
    const next = saveUserSettings({ ...this.state.settings, ...partial });
    this.sound.setMasterVolume(next.masterVolume);
    this.sound.setMuted(next.muted);
    this.engine.applySettings(next);
    this.updateState({
      settings: next,
      muted: next.muted,
    });
  }

  setShopOpen(open: boolean): void {
    if (open) {
      if (!this.state.inRoom || this.state.phase === 'victory') return;
      this.engine.unlockPointer();
      this.updateState({ shopOpen: true, skillsOpen: false, optionsOpen: false });
    } else {
      this.updateState({ shopOpen: false });
    }
  }

  setSkillsOpen(open: boolean): void {
    if (open) {
      if (!this.state.inRoom || this.state.phase === 'victory') return;
      this.engine.unlockPointer();
      this.updateState({ skillsOpen: true, shopOpen: false, optionsOpen: false });
    } else {
      this.updateState({ skillsOpen: false });
    }
  }

  setOptionsOpen(open: boolean): void {
    if (open) {
      this.engine.unlockPointer();
      this.updateState({ optionsOpen: true, shopOpen: false, skillsOpen: false });
    } else {
      this.updateState({ optionsOpen: false });
    }
  }

  toggleControlsHelp(): void {
    this.updateState({ showControlsHelp: !this.state.showControlsHelp });
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleGlobalKeyDown);
    if (this.toastTimeout !== null) window.clearTimeout(this.toastTimeout);
    if (this.damageTimeout !== null) window.clearTimeout(this.damageTimeout);
    if (this.attackTimeout !== null) window.clearTimeout(this.attackTimeout);
    if (this.hitmarkerTimeout !== null) window.clearTimeout(this.hitmarkerTimeout);
    if (this.hintTimeout !== null) window.clearTimeout(this.hintTimeout);
    this.sound.dispose();
    this.socketClient.disconnect();
    this.engine.dispose();
    this.listeners.clear();
  }

  private applyRoomStateUpdate(room: RoomState): void {
    const level = LEVELS[room.sceneId];
    const me = room.players.find((p) => p.id === this.state.localPlayerId);

    if (room.phase === 'lobby') {
      this.engine.setActive(false);
      this.engine.setStaminaBoostActive(false);
      this.engine.setMobilityLevel(me?.skills.global.mobility ?? 0);
      this.engine.setWeaponVisualState('melee', false);
      this.engine.clearEnemies();
      this.engine.clearPickups();
      this.engine.clearCrates();
      this.engine.clearObjectives();
      this.prevCollectedObjectiveItems = 0;
      this.enemyKinds.clear();
      this.shownSceneHints.clear();
      this.clearContextHint();
      if (this.state.localPlayerId) {
        this.engine.syncRemotePlayers(this.state.localPlayerId, room.players);
      }

      this.updateState({
        roomCode: room.roomCode,
        phase: 'lobby',
        hostId: room.hostId,
        sceneId: room.sceneId,
        sceneName: level.name,
        sceneSubtitle: level.subtitle,
        players: room.players,
        enemyCount: 0,
        objectives: [],
        difficultyScale: room.difficultyScale,
        portalUnlocked: false,
        victoryElapsedMs: 0,
        victoryTriggeredBy: null,
        hp: me?.hp ?? MAX_PLAYER_HP,
        maxHp: me?.maxHp ?? MAX_PLAYER_HP,
        xp: me?.xp ?? 0,
        level: me?.level ?? 1,
        skillPoints: me?.skillPoints ?? 0,
        skills: me
          ? {
              global: { ...me.skills.global },
              weaponLevels: { ...me.skills.weaponLevels },
            }
          : createInitialSkillState(),
        credits: me?.stats.credits ?? 0,
        medkits: me?.inventory.medkits ?? 0,
        meleeUpgradeLevel: me?.meleeUpgradeLevel ?? 0,
        ownedWeapons: me ? [...me.ownedWeapons] : ['melee'],
        equippedWeapon: me?.equippedWeapon ?? 'melee',
        weaponAmmo: me
          ? {
              pistol: { ...me.weaponAmmo.pistol },
              shotgun: { ...me.weaponAmmo.shotgun },
              smg: { ...me.weaponAmmo.smg },
            }
          : createEmptyWeaponAmmo(),
        isReloading: me?.isReloading ?? false,
        damageBoostRemainingMs: me?.damageBoostRemainingMs ?? 0,
        staminaBoostRemainingMs: me?.staminaBoostRemainingMs ?? 0,
        isAlive: me?.isAlive ?? true,
        pointerLocked: false,
      });
      return;
    }

    if (room.phase === 'victory') {
      this.engine.setActive(false);
      this.engine.setStaminaBoostActive(false);
      this.engine.setWeaponVisualState('melee', false);
    } else if (me) {
      this.engine.setStaminaBoostActive(me.staminaBoostRemainingMs > 0);
      this.engine.setMobilityLevel(me.skills.global.mobility);
      this.engine.setWeaponVisualState(me.equippedWeapon, me.isReloading);
    }
    if (this.state.localPlayerId) {
      this.engine.syncRemotePlayers(this.state.localPlayerId, room.players);
    }

    this.updateState({
      roomCode: room.roomCode,
      phase: room.phase,
      hostId: room.hostId,
      players: room.players,
      difficultyScale: room.difficultyScale,
      portalUnlocked: room.portalUnlocked,
      victoryElapsedMs: room.elapsedMs ?? this.state.victoryElapsedMs,
      ...(me
        ? {
            hp: me.hp,
            maxHp: me.maxHp,
            xp: me.xp,
            level: me.level,
            skillPoints: me.skillPoints,
            skills: {
              global: { ...me.skills.global },
              weaponLevels: { ...me.skills.weaponLevels },
            },
            credits: me.stats.credits,
            medkits: me.inventory.medkits,
            meleeUpgradeLevel: me.meleeUpgradeLevel,
            ownedWeapons: [...me.ownedWeapons],
            equippedWeapon: me.equippedWeapon,
            weaponAmmo: {
              pistol: { ...me.weaponAmmo.pistol },
              shotgun: { ...me.weaponAmmo.shotgun },
              smg: { ...me.weaponAmmo.smg },
            },
            isReloading: me.isReloading,
            damageBoostRemainingMs: me.damageBoostRemainingMs,
            staminaBoostRemainingMs: me.staminaBoostRemainingMs,
            isAlive: me.isAlive,
          }
        : {}),
      ...(room.phase === 'victory'
        ? { pointerLocked: false, shopOpen: false, skillsOpen: false }
        : {}),
    });
  }

  private applyMatchStarted(room: RoomState): void {
    const level = LEVELS[room.sceneId];
    this.engine.loadLevel(room.sceneId, room.portalUnlocked);

    const localPlayer = room.players.find(
      (p) => p.id === this.state.localPlayerId
    );
    if (localPlayer) {
      this.engine.setLocalSpawn(
        localPlayer.position,
        localPlayer.yaw,
        localPlayer.pitch
      );
      this.engine.setLocalAlive(localPlayer.isAlive);
    }

    if (this.state.localPlayerId) {
      this.engine.syncRemotePlayers(this.state.localPlayerId, room.players);
    }
    this.recordEnemyKinds(room.enemies, true);
    this.engine.syncEnemies(room.enemies, true);
    this.engine.syncPickups(room.pickups);
    this.engine.syncCrates(room.crates);
    this.syncObjectivesState(room.objectives, true);
    this.engine.setActive(true);
    this.engine.setStaminaBoostActive(
      (localPlayer?.staminaBoostRemainingMs ?? 0) > 0
    );
    this.engine.setMobilityLevel(
      localPlayer?.skills.global.mobility ?? 0
    );
    this.engine.setWeaponVisualState(
      localPlayer?.equippedWeapon ?? 'melee',
      localPlayer?.isReloading ?? false
    );
    this.shownSceneHints.clear();
    this.clearContextHint();

    this.updateState({
      roomCode: room.roomCode,
      phase: 'playing',
      hostId: room.hostId,
      sceneId: room.sceneId,
      sceneName: level.name,
      sceneSubtitle: level.subtitle,
      players: room.players,
      enemyCount: room.enemies.length,
      objectives: room.objectives,
      difficultyScale: room.difficultyScale,
      portalUnlocked: room.portalUnlocked,
      victoryElapsedMs: 0,
      victoryTriggeredBy: null,
      kickReadyAt: 0,
      hp: localPlayer?.hp ?? MAX_PLAYER_HP,
      maxHp: localPlayer?.maxHp ?? MAX_PLAYER_HP,
      xp: localPlayer?.xp ?? 0,
      level: localPlayer?.level ?? 1,
      skillPoints: localPlayer?.skillPoints ?? 0,
      skills: localPlayer
        ? {
            global: { ...localPlayer.skills.global },
            weaponLevels: { ...localPlayer.skills.weaponLevels },
          }
        : createInitialSkillState(),
      credits: localPlayer?.stats.credits ?? 0,
      medkits: localPlayer?.inventory.medkits ?? 0,
      meleeUpgradeLevel: localPlayer?.meleeUpgradeLevel ?? 0,
      ownedWeapons: localPlayer ? [...localPlayer.ownedWeapons] : ['melee'],
      equippedWeapon: localPlayer?.equippedWeapon ?? 'melee',
      weaponAmmo: localPlayer
        ? {
            pistol: { ...localPlayer.weaponAmmo.pistol },
            shotgun: { ...localPlayer.weaponAmmo.shotgun },
            smg: { ...localPlayer.weaponAmmo.smg },
          }
        : createEmptyWeaponAmmo(),
      isReloading: localPlayer?.isReloading ?? false,
      damageBoostRemainingMs: localPlayer?.damageBoostRemainingMs ?? 0,
      staminaBoostRemainingMs: localPlayer?.staminaBoostRemainingMs ?? 0,
      isAlive: localPlayer?.isAlive ?? true,
      shopOpen: false,
      skillsOpen: false,
    });

    if (!room.portalUnlocked && room.enemies.length > 0) {
      this.showContextHint(
        'scene_start',
        'Elimina a los enemigos para abrir el portal',
        'scene',
        5500
      );
    }

    this.showToast(`¡Partida iniciada en ${level.name}!`);
  }

  private handleGlobalKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) return;

    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (event.code === 'Escape') {
      if (this.state.shopOpen || this.state.skillsOpen || this.state.optionsOpen) {
        this.updateState({ shopOpen: false, skillsOpen: false, optionsOpen: false });
      }
      return;
    }

    if (event.code === 'KeyO') {
      this.setOptionsOpen(!this.state.optionsOpen);
      return;
    }

    if (event.code === 'KeyB') {
      if (
        this.state.inRoom &&
        (this.state.phase === 'lobby' || this.state.phase === 'playing')
      ) {
        this.setShopOpen(!this.state.shopOpen);
      }
      return;
    }

    if (event.code === 'KeyK') {
      if (
        this.state.inRoom &&
        (this.state.phase === 'lobby' || this.state.phase === 'playing')
      ) {
        this.setSkillsOpen(!this.state.skillsOpen);
      }
      return;
    }

    if (event.code === 'KeyQ') {
      if (
        this.state.inRoom &&
        this.state.phase === 'playing' &&
        this.state.isAlive &&
        !this.state.shopOpen &&
        !this.state.skillsOpen &&
        !this.state.optionsOpen
      ) {
        this.useMedkit();
      }
      return;
    }

    if (
      this.state.inRoom &&
      this.state.phase === 'playing' &&
      this.state.isAlive &&
      !this.state.shopOpen &&
      !this.state.skillsOpen &&
      !this.state.optionsOpen
    ) {
      if (event.code === 'Digit1') {
        this.switchWeapon('melee');
        return;
      }
      if (event.code === 'Digit2') {
        this.switchWeapon('pistol');
        return;
      }
      if (event.code === 'Digit3') {
        this.switchWeapon('shotgun');
        return;
      }
      if (event.code === 'Digit4') {
        this.switchWeapon('smg');
        return;
      }
      if (event.code === 'KeyR') {
        this.reloadWeapon();
        return;
      }
    }

    if (
      event.code === 'KeyH' &&
      this.state.inRoom &&
      this.state.phase === 'playing'
    ) {
      this.toggleControlsHelp();
    }
  };

  private countCollectedItems(objectives: ObjectiveState[]): number {
    let count = 0;
    for (const obj of objectives) {
      if (obj.type === 'collect_items' && obj.items) {
        for (const item of obj.items) {
          if (item.collected) count += 1;
        }
      }
    }
    return count;
  }

  private syncObjectivesState(objectives: ObjectiveState[], resetCounter: boolean): void {
    this.engine.syncObjectives(objectives);
    const collectedCount = this.countCollectedItems(objectives);
    if (resetCounter) {
      this.prevCollectedObjectiveItems = collectedCount;
    } else if (collectedCount > this.prevCollectedObjectiveItems) {
      this.prevCollectedObjectiveItems = collectedCount;
      this.sound.playObjectivePickup();
    } else if (collectedCount < this.prevCollectedObjectiveItems) {
      this.prevCollectedObjectiveItems = collectedCount;
    }
  }

  private haveObjectivesChanged(prev: ObjectiveState[], next: ObjectiveState[]): boolean {
    if (prev.length !== next.length) return true;
    for (let i = 0; i < prev.length; i++) {
      const a = prev[i];
      const b = next[i];
      if (
        a.id !== b.id ||
        a.completed !== b.completed ||
        a.progress !== b.progress ||
        a.target !== b.target ||
        Boolean(a.isBeingHeld) !== Boolean(b.isBeingHeld) ||
        Math.round((a.holdRatio ?? 0) * 100) !== Math.round((b.holdRatio ?? 0) * 100)
      ) {
        return true;
      }
    }
    return false;
  }

  private recordEnemyKinds(enemies: EnemyState[], reset = false): void {
    if (reset) {
      this.enemyKinds.clear();
    }
    for (const enemy of enemies) {
      this.enemyKinds.set(enemy.id, enemy.kind);
    }
  }

  private checkBruteProximityHint(enemies: EnemyState[]): void {
    if (
      !this.state.inRoom ||
      !this.state.isAlive ||
      this.state.phase !== 'playing' ||
      this.shownSessionHints.has('brute_near')
    ) {
      return;
    }
    const localPos = this.engine.getLocalPosition();
    for (const enemy of enemies) {
      if (enemy.kind !== 'brute') continue;
      const dist = Math.hypot(
        enemy.position.x - localPos.x,
        enemy.position.y - localPos.y,
        enemy.position.z - localPos.z
      );
      if (dist <= 7.0) {
        this.showContextHint(
          'brute_near',
          'Usa Clic Der / E (Patada) para empujar al Brute',
          'session',
          6000
        );
        return;
      }
    }
  }

  private triggerHitmarker(kind: 'normal' | 'critical'): void {
    if (this.hitmarkerTimeout !== null) window.clearTimeout(this.hitmarkerTimeout);
    this.updateState({ hitmarker: kind });
    this.hitmarkerTimeout = window.setTimeout(
      () => {
        this.updateState({ hitmarker: 'none' });
        this.hitmarkerTimeout = null;
      },
      kind === 'critical' ? 220 : 140
    );
  }

  private showContextHint(
    id: ContextHintId,
    message: string,
    scope: 'session' | 'scene',
    durationMs = 5500
  ): void {
    const tracker = scope === 'session' ? this.shownSessionHints : this.shownSceneHints;
    if (tracker.has(id)) return;
    tracker.add(id);

    if (this.hintTimeout !== null) {
      window.clearTimeout(this.hintTimeout);
    }
    this.activeHintId = id;
    this.updateState({ contextHint: message });
    this.hintTimeout = window.setTimeout(() => {
      this.activeHintId = null;
      this.hintTimeout = null;
      this.updateState({ contextHint: null });
    }, durationMs);
  }

  private dismissContextHint(id: ContextHintId): void {
    if (this.activeHintId !== id) return;
    this.clearContextHint();
  }

  private clearContextHint(): void {
    if (this.hintTimeout !== null) {
      window.clearTimeout(this.hintTimeout);
      this.hintTimeout = null;
    }
    this.activeHintId = null;
    if (this.state.contextHint !== null) {
      this.updateState({ contextHint: null });
    }
  }

  private updateState(partial: Partial<HudSnapshot>): void {
    this.state = { ...this.state, ...partial };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private triggerDamageFlash(): void {
    if (this.damageTimeout !== null) window.clearTimeout(this.damageTimeout);
    this.updateState({ damageFlash: true });
    this.damageTimeout = window.setTimeout(() => {
      this.updateState({ damageFlash: false });
      this.damageTimeout = null;
    }, 320);
  }

  private triggerAttackFlash(): void {
    if (this.attackTimeout !== null) window.clearTimeout(this.attackTimeout);
    this.updateState({ attackFlash: true });
    this.attackTimeout = window.setTimeout(() => {
      this.updateState({ attackFlash: false });
      this.attackTimeout = null;
    }, 160);
  }

  private showToast(message: string): void {
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.updateState({ toastMessage: message });
    this.toastTimeout = window.setTimeout(() => {
      this.updateState({ toastMessage: null });
      this.toastTimeout = null;
    }, 3800);
  }
}
