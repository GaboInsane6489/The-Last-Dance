import {
  BONUS_ALL_CRATES_CREDITS,
  BONUS_NO_DEATH_CREDITS,
  BONUS_SPEED_CREDITS,
  BOOST_DAMAGE_MULTIPLIER,
  BOOST_DURATION_MS,
  CRATE_OPEN_RADIUS,
  CREDITS_PER_BRUTE,
  CREDITS_PER_OBJECTIVE,
  CREDITS_PER_RUNNER,
  ENEMY_KNOCKBACK_DIST,
  ENEMY_STATS,
  ENEMY_STUN_MS,
  HOLD_ZONE_DECAY_RATE,
  LEVELS,
  MAX_GLOBAL_SKILL_LEVEL,
  MAX_PLAYER_HP,
  MAX_PLAYERS_PER_ROOM,
  MAX_WEAPON_LEVEL,
  OBJECTIVE_ITEM_PICKUP_RADIUS,
  PICKUP_HEAL_AMOUNT,
  PICKUP_RADIUS,
  PLAYER_ATTACK_ARC_COS,
  PLAYER_ATTACK_COOLDOWN_MS,
  PLAYER_ATTACK_DAMAGE,
  PLAYER_ATTACK_RANGE,
  PLAYER_COLORS,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_KICK_COOLDOWN_MS,
  PLAYER_KICK_DAMAGE,
  PLAYER_KICK_KNOCKBACK_DIST,
  PLAYER_KICK_RANGE,
  PLAYER_KICK_STUN_MS,
  PLAYER_RADIUS,
  PLAYER_RESPAWN_MS,
  SERVER_TICK_MS,
  SHOP_DAMAGE_TONIC_DURATION_MS,
  SHOP_ITEMS,
  SHOP_MEDKIT_HEAL,
  SHOP_MEDKIT_MAX,
  SHOP_MELEE_UPGRADE_MAX,
  SHOP_MELEE_UPGRADE_STEP,
  SHOP_STAMINA_TONIC_DURATION_MS,
  TACTICS_CREDITS_STEP,
  VITALITY_HP_PER_LEVEL,
  XP_PER_BRUTE,
  XP_PER_OBJECTIVE,
  XP_PER_RUNNER,
  XP_PER_SCENE_CLEAR,
  createEmptyWeaponAmmo,
  createInitialSkillState,
  getCoopDifficultyScaling,
  getEffectiveFirearmStats,
  getMeleeWeaponBonus,
  getWeaponUpgradeCost,
  getXpToNextLevel,
  isFirearm,
  isPointInAABB,
  type AABBBox,
  type AttackType,
  type CrateOpenedEvent,
  type DifficultyScale,
  type EnemyHitEvent,
  type EnemyKind,
  type EnemyState,
  type FirearmId,
  type GlobalSkillBranch,
  type LevelBonusSummary,
  type LevelBounds,
  type ObjectiveCompletedEvent,
  type ObjectiveItemState,
  type ObjectiveState,
  type ObjectiveType,
  type ObjectiveZoneBox,
  type PickupConsumedEvent,
  type PickupState,
  type PlayerAttackPayload,
  type PlayerDamagedEvent,
  type PlayerLeveledUpEvent,
  type PlayerMatchStats,
  type PlayerMovedEvent,
  type PlayerRespawnedEvent,
  type PlayerShootPayload,
  type PlayerSkillState,
  type PlayerState,
  type PlayerTickSync,
  type PlayerTransformPayload,
  type PortalUnlockedEvent,
  type RoomPhase,
  type RoomState,
  type RunCompletedEvent,
  type SceneChangeEvent,
  type SceneId,
  type ShopItemId,
  type ShopPurchaseResultEvent,
  type ShotFiredEvent,
  type ShotHitInfo,
  type SkillUpgradeResultEvent,
  type SupplyCrateState,
  type TeamWipeEvent,
  type Vec3,
  type WeaponAmmoState,
  type WeaponId,
  type WorldTickEvent,
} from '@tld/shared';

interface EnemyInternal {
  id: string;
  kind: EnemyKind;
  position: Vec3;
  yaw: number;
  hp: number;
  maxHp: number;
  targetPlayerId: string | null;
  stunUntil: number;
  nextAttackAt: number;
}

interface ObjectiveInternal {
  id: string;
  type: ObjectiveType;
  label: string;
  progress: number;
  target: number;
  completed: boolean;
  totalEnemiesSpawned?: number;
  items?: ObjectiveItemState[];
  zone?: ObjectiveZoneBox;
  holdElapsedMs?: number;
  holdDurationMs?: number;
  isBeingHeld?: boolean;
}

interface RoomInternal {
  roomCode: string;
  sceneId: SceneId;
  phase: RoomPhase;
  hostId: string | null;
  portalUnlocked: boolean;
  runStartedAt: number;
  completedElapsedMs: number | null;
  roundGeneration: number;
  players: Map<string, PlayerState>;
  enemies: Map<string, EnemyInternal>;
  pickups: Map<string, PickupState>;
  crates: Map<string, SupplyCrateState>;
  objectives: ObjectiveInternal[];
  difficultyScale: DifficultyScale;
  totalEnemiesSpawned: number;
  lastSceneChangeAt: number;
  sceneStartedAt: number;
  deathsInCurrentScene: number;
  damageBoostUntilByPlayer: Map<string, number>;
  staminaBoostUntilByPlayer: Map<string, number>;
  lastLightAttackByPlayer: Map<string, number>;
  lastKickAttackByPlayer: Map<string, number>;
  lastFirearmShotByPlayer: Map<string, number>;
  reloadTimers: Map<string, ReturnType<typeof setTimeout>>;
  reloadGenByPlayer: Map<string, number>;
  respawnTimers: Map<string, ReturnType<typeof setTimeout>>;
  tickTimer: ReturnType<typeof setInterval> | null;
  enemySeq: number;
  pickupSeq: number;
  crateSeq: number;
}

export interface RoomManagerCallbacks {
  onWorldTick: (roomCode: string, event: WorldTickEvent) => void;
  onPlayerDamaged: (roomCode: string, event: PlayerDamagedEvent) => void;
  onPlayerRespawned: (roomCode: string, event: PlayerRespawnedEvent) => void;
  onPortalUnlocked: (roomCode: string, event: PortalUnlockedEvent) => void;
  onObjectiveCompleted: (roomCode: string, event: ObjectiveCompletedEvent) => void;
  onTeamWipe: (roomCode: string, event: TeamWipeEvent) => void;
  onPickupConsumed: (roomCode: string, event: PickupConsumedEvent) => void;
  onCrateOpened: (roomCode: string, event: CrateOpenedEvent) => void;
  onSceneBonusAwarded: (roomCode: string, summary: LevelBonusSummary) => void;
  onRunCompleted: (roomCode: string, event: RunCompletedEvent) => void;
  onPlayerLeveledUp: (roomCode: string, event: PlayerLeveledUpEvent) => void;
}

export interface JoinResult {
  ok: true;
  roomCode: string;
  player: PlayerState;
  roomState: RoomState;
}

export interface JoinError {
  ok: false;
  error: string;
}

export interface MoveResult {
  roomCode: string;
  moved: PlayerMovedEvent;
  sceneChange: SceneChangeEvent | null;
}

export interface AttackResult {
  roomCode: string;
  hits: EnemyHitEvent[];
  enemies: EnemyState[];
  objectives: ObjectiveState[];
  crates: SupplyCrateState[];
  playerSync: PlayerTickSync[];
  difficultyScale: DifficultyScale;
  portalJustUnlocked: PortalUnlockedEvent | null;
}

export interface RestartResult {
  roomCode: string;
  sceneChange: SceneChangeEvent;
}

export interface RoomUpdateResult {
  roomCode: string;
  roomState: RoomState;
}

export interface LeaveResult {
  roomCode: string;
  remainingCount: number;
  roomState: RoomState | null;
}

export interface BuyShopItemResult {
  roomCode: string;
  event: ShopPurchaseResultEvent;
  roomState: RoomState | null;
}

export interface SkillUpgradeResult {
  roomCode: string;
  event: SkillUpgradeResultEvent;
  roomState: RoomState | null;
}

export interface ShootResult {
  roomCode: string;
  shot: ShotFiredEvent;
  hits: EnemyHitEvent[];
  worldTick: WorldTickEvent;
}

function cloneSkills(skills: PlayerSkillState): PlayerSkillState {
  return {
    global: { ...skills.global },
    weaponLevels: { ...skills.weaponLevels },
  };
}

function cloneWeaponAmmo(ammo: WeaponAmmoState): WeaponAmmoState {
  return {
    pistol: { ...ammo.pistol },
    shotgun: { ...ammo.shotgun },
    smg: { ...ammo.smg },
  };
}

function applySpread(dir: Vec3, spreadRad: number): Vec3 {
  if (spreadRad <= 0) return dir;

  const ref: Vec3 = Math.abs(dir.y) < 0.99 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let ux = dir.y * ref.z - dir.z * ref.y;
  let uy = dir.z * ref.x - dir.x * ref.z;
  let uz = dir.x * ref.y - dir.y * ref.x;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;

  const vx = dir.y * uz - dir.z * uy;
  const vy = dir.z * ux - dir.x * uz;
  const vz = dir.x * uy - dir.y * ux;

  const r = Math.sqrt(Math.random()) * Math.tan(spreadRad);
  const theta = Math.random() * Math.PI * 2;
  const ox = r * Math.cos(theta);
  const oy = r * Math.sin(theta);

  const px = dir.x + ux * ox + vx * oy;
  const py = dir.y + uy * ox + vy * oy;
  const pz = dir.z + uz * ox + vz * oy;
  const pLen = Math.hypot(px, py, pz) || 1;

  return {
    x: px / pLen,
    y: py / pLen,
    z: pz / pLen,
  };
}

function createZeroStats(): PlayerMatchStats {
  return {
    kills: 0,
    damageDealt: 0,
    deaths: 0,
    healsUsed: 0,
    credits: 0,
    cratesOpened: 0,
  };
}

const SCENE_CHANGE_COOLDOWN_MS = 1500;
const MAX_COORD = 200;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function rayIntersectAABB(
  origin: Vec3,
  dir: Vec3,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  maxDist: number
): number | null {
  let tMin = 0;
  let tMax = maxDist;

  const axes: Array<[number, number, number, number]> = [
    [origin.x, dir.x, minX, maxX],
    [origin.y, dir.y, minY, maxY],
    [origin.z, dir.z, minZ, maxZ],
  ];

  for (const [o, d, minB, maxB] of axes) {
    if (Math.abs(d) < 1e-8) {
      if (o < minB || o > maxB) return null;
    } else {
      const invD = 1 / d;
      let t1 = (minB - o) * invD;
      let t2 = (maxB - o) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
  }

  return tMin >= 0 && tMin <= maxDist ? tMin : null;
}

function resolveEnemyObstacles(
  pos: Vec3,
  radius: number,
  height: number,
  blocks: AABBBox[],
  bounds: LevelBounds
): void {
  pos.x = clamp(pos.x, -bounds.halfX, bounds.halfX);
  pos.z = clamp(pos.z, -bounds.halfZ, bounds.halfZ);

  for (const box of blocks) {
    const boxTop = box.y + box.h / 2;
    const boxBottom = box.y - box.h / 2;
    if (boxTop <= 0.1 || boxBottom >= height) continue;

    if (!isPointInAABB(pos, box, radius, height)) continue;

    const halfW = box.w / 2 + radius;
    const halfD = box.d / 2 + radius;
    const dx = pos.x - box.x;
    const dz = pos.z - box.z;
    const penX = halfW - Math.abs(dx);
    const penZ = halfD - Math.abs(dz);

    if (penX < penZ) {
      pos.x += dx >= 0 ? penX : -penX;
    } else {
      pos.z += dz >= 0 ? penZ : -penZ;
    }
  }
}

export class RoomManager {
  private rooms = new Map<string, RoomInternal>();
  private socketToRoom = new Map<string, string>();
  private callbacks: RoomManagerCallbacks;

  constructor(callbacks: RoomManagerCallbacks) {
    this.callbacks = callbacks;
  }

  getActiveRoomCount(): number {
    return this.rooms.size;
  }

  joinRoom(socketId: string, rawRoomCode: string, rawPlayerName: string): JoinResult | JoinError {
    const roomCode = rawRoomCode.trim().toUpperCase().slice(0, 16);
    const playerName = rawPlayerName.trim().slice(0, 20);

    if (!roomCode) {
      return { ok: false, error: 'Ingresa un código de sala válido.' };
    }
    if (!playerName) {
      return { ok: false, error: 'Ingresa un nombre de jugador.' };
    }

    if (this.socketToRoom.has(socketId)) {
      this.leaveRoom(socketId);
    }

    let room = this.rooms.get(roomCode);
    if (!room) {
      room = {
        roomCode,
        sceneId: 'scene_1',
        phase: 'lobby',
        hostId: null,
        portalUnlocked: false,
        runStartedAt: Date.now(),
        completedElapsedMs: null,
        roundGeneration: 0,
        players: new Map(),
        enemies: new Map(),
        pickups: new Map(),
        crates: new Map(),
        objectives: [],
        difficultyScale: getCoopDifficultyScaling(1),
        totalEnemiesSpawned: 0,
        lastSceneChangeAt: 0,
        sceneStartedAt: Date.now(),
        deathsInCurrentScene: 0,
        damageBoostUntilByPlayer: new Map(),
        staminaBoostUntilByPlayer: new Map(),
        lastLightAttackByPlayer: new Map(),
        lastKickAttackByPlayer: new Map(),
        lastFirearmShotByPlayer: new Map(),
        reloadTimers: new Map(),
        reloadGenByPlayer: new Map(),
        respawnTimers: new Map(),
        tickTimer: null,
        enemySeq: 0,
        pickupSeq: 0,
        crateSeq: 0,
      };
      this.rooms.set(roomCode, room);
    }

    if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
      return {
        ok: false,
        error: `La sala ${roomCode} está llena (máximo ${MAX_PLAYERS_PER_ROOM} jugadores).`,
      };
    }

    const usedColors = new Set(Array.from(room.players.values()).map((p) => p.color));
    const color = PLAYER_COLORS.find((c) => !usedColors.has(c)) ?? PLAYER_COLORS[0];

    const level = LEVELS[room.sceneId];
    const spawnIndex = room.players.size % level.spawnPoints.length;
    const spawn = level.spawnPoints[spawnIndex];
    const isHost = room.hostId === null;
    if (isHost) {
      room.hostId = socketId;
    }

    const player: PlayerState = {
      id: socketId,
      name: playerName,
      color,
      position: { ...spawn },
      yaw: 0,
      pitch: 0,
      hp: MAX_PLAYER_HP,
      maxHp: MAX_PLAYER_HP,
      xp: 0,
      level: 1,
      skillPoints: 0,
      skills: createInitialSkillState(),
      isAlive: true,
      isReady: false,
      isHost,
      damageBoostRemainingMs: 0,
      staminaBoostRemainingMs: 0,
      inventory: { medkits: 0 },
      meleeUpgradeLevel: 0,
      ownedWeapons: ['melee'],
      equippedWeapon: 'melee',
      weaponAmmo: createEmptyWeaponAmmo(),
      isReloading: false,
      stats: createZeroStats(),
    };

    room.players.set(socketId, player);
    room.difficultyScale = getCoopDifficultyScaling(room.players.size);
    this.socketToRoom.set(socketId, roomCode);
    if (room.phase === 'playing') {
      this.ensureRoomTickLoop(room);
    }

    return {
      ok: true,
      roomCode,
      player: {
        ...player,
        position: { ...player.position },
        skills: cloneSkills(player.skills),
        inventory: { ...player.inventory },
        ownedWeapons: [...player.ownedWeapons],
        weaponAmmo: cloneWeaponAmmo(player.weaponAmmo),
        stats: { ...player.stats },
      },
      roomState: this.toRoomState(room),
    };
  }

  leaveRoom(socketId: string): LeaveResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    this.socketToRoom.delete(socketId);
    const room = this.rooms.get(roomCode);
    if (!room) return null;

    const respawnTimer = room.respawnTimers.get(socketId);
    if (respawnTimer) {
      clearTimeout(respawnTimer);
      room.respawnTimers.delete(socketId);
    }

    this.cancelPlayerReload(room, socketId);
    room.reloadGenByPlayer.delete(socketId);
    room.lastLightAttackByPlayer.delete(socketId);
    room.lastKickAttackByPlayer.delete(socketId);
    room.lastFirearmShotByPlayer.delete(socketId);
    room.damageBoostUntilByPlayer.delete(socketId);
    room.staminaBoostUntilByPlayer.delete(socketId);
    room.players.delete(socketId);
    const remainingCount = room.players.size;

    if (remainingCount === 0) {
      this.destroyRoom(room);
      return { roomCode, remainingCount: 0, roomState: null };
    }

    room.difficultyScale = getCoopDifficultyScaling(remainingCount);

    // Transferir host al siguiente jugador más antiguo si el host salió
    if (room.hostId === socketId) {
      const nextHost = room.players.values().next().value as PlayerState | undefined;
      if (nextHost) {
        room.hostId = nextHost.id;
        nextHost.isHost = true;
      } else {
        room.hostId = null;
      }
    }

    if (room.phase === 'playing') {
      const anyAlive = Array.from(room.players.values()).some((p) => p.isAlive);
      if (!anyAlive) {
        this.triggerTeamWipe(room);
      }
    }

    return {
      roomCode,
      remainingCount,
      roomState: this.toRoomState(room),
    };
  }

  setReady(socketId: string, ready: boolean): RoomUpdateResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'lobby') return null;

    const player = room.players.get(socketId);
    if (!player) return null;

    player.isReady = Boolean(ready);
    return {
      roomCode: room.roomCode,
      roomState: this.toRoomState(room),
    };
  }

  startMatch(socketId: string, startingScene?: SceneId): RoomUpdateResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'lobby' || room.hostId !== socketId) return null;

    const allReady =
      room.players.size === 1 ||
      Array.from(room.players.values()).every((p) => p.isHost || p.isReady);
    if (!allReady) return null;

    const sceneId: SceneId =
      startingScene && Object.prototype.hasOwnProperty.call(LEVELS, startingScene)
        ? startingScene
        : 'scene_1';
    const level = LEVELS[sceneId];
    const now = Date.now();

    room.roundGeneration += 1;
    this.clearAllRespawnTimers(room);
    this.clearAllReloadTimers(room);
    room.lastLightAttackByPlayer.clear();
    room.lastKickAttackByPlayer.clear();
    room.lastFirearmShotByPlayer.clear();
    room.damageBoostUntilByPlayer.clear();
    room.staminaBoostUntilByPlayer.clear();
    room.sceneId = sceneId;
    room.portalUnlocked = false;
    room.phase = 'playing';
    room.runStartedAt = now;
    room.completedElapsedMs = null;
    room.lastSceneChangeAt = now;

    let idx = 0;
    for (const p of room.players.values()) {
      const spawn = level.spawnPoints[idx % level.spawnPoints.length];
      p.position = { ...spawn };
      p.yaw = 0;
      p.pitch = 0;
      p.maxHp = MAX_PLAYER_HP;
      p.hp = MAX_PLAYER_HP;
      p.xp = 0;
      p.level = 1;
      p.skillPoints = 0;
      p.skills = createInitialSkillState();
      p.isAlive = true;
      p.isReady = false;
      p.damageBoostRemainingMs = 0;
      p.staminaBoostRemainingMs = 0;
      p.inventory = { medkits: 0 };
      p.meleeUpgradeLevel = 0;
      p.ownedWeapons = ['melee'];
      p.equippedWeapon = 'melee';
      p.weaponAmmo = createEmptyWeaponAmmo();
      p.isReloading = false;
      p.stats = createZeroStats();
      idx++;
    }

    this.spawnLevelEntities(room, sceneId);
    this.ensureRoomTickLoop(room);

    return {
      roomCode: room.roomCode,
      roomState: this.toRoomState(room),
    };
  }

  returnToLobby(socketId: string): RoomUpdateResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || room.phase === 'lobby') return null;

    if (room.phase !== 'victory' && room.hostId !== socketId) {
      return null;
    }

    room.roundGeneration += 1;
    this.clearAllRespawnTimers(room);
    this.clearAllReloadTimers(room);
    this.stopRoomTickLoop(room);
    room.enemies.clear();
    room.pickups.clear();
    room.crates.clear();
    room.objectives = [];
    room.totalEnemiesSpawned = 0;
    room.deathsInCurrentScene = 0;
    room.damageBoostUntilByPlayer.clear();
    room.staminaBoostUntilByPlayer.clear();
    room.lastLightAttackByPlayer.clear();
    room.lastKickAttackByPlayer.clear();
    room.lastFirearmShotByPlayer.clear();
    room.phase = 'lobby';
    room.portalUnlocked = false;
    room.completedElapsedMs = null;

    for (const p of room.players.values()) {
      p.isReady = false;
      p.maxHp = MAX_PLAYER_HP;
      p.hp = MAX_PLAYER_HP;
      p.xp = 0;
      p.level = 1;
      p.skillPoints = 0;
      p.skills = createInitialSkillState();
      p.isAlive = true;
      p.damageBoostRemainingMs = 0;
      p.staminaBoostRemainingMs = 0;
      p.inventory = { medkits: 0 };
      p.meleeUpgradeLevel = 0;
      p.ownedWeapons = ['melee'];
      p.equippedWeapon = 'melee';
      p.weaponAmmo = createEmptyWeaponAmmo();
      p.isReloading = false;
    }

    return {
      roomCode: room.roomCode,
      roomState: this.toRoomState(room),
    };
  }

  updatePlayerTransform(socketId: string, payload: PlayerTransformPayload): MoveResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'playing') return null;

    const player = room.players.get(socketId);
    if (!player || !player.isAlive) return null;

    if (
      !payload ||
      !payload.position ||
      !isFiniteNumber(payload.position.x) ||
      !isFiniteNumber(payload.position.y) ||
      !isFiniteNumber(payload.position.z) ||
      !isFiniteNumber(payload.yaw) ||
      !isFiniteNumber(payload.pitch)
    ) {
      return null;
    }

    player.position = {
      x: clamp(payload.position.x, -MAX_COORD, MAX_COORD),
      y: clamp(payload.position.y, -20, MAX_COORD),
      z: clamp(payload.position.z, -MAX_COORD, MAX_COORD),
    };
    player.yaw = payload.yaw;
    player.pitch = clamp(payload.pitch, -Math.PI / 2, Math.PI / 2);

    const moved: PlayerMovedEvent = {
      id: player.id,
      position: { ...player.position },
      yaw: player.yaw,
      pitch: player.pitch,
    };

    // Comprobar recolección de botiquines si al jugador le falta vida
    if (player.hp < player.maxHp) {
      for (const pickup of room.pickups.values()) {
        if (pickup.consumed) continue;
        const dx = player.position.x - pickup.position.x;
        const dz = player.position.z - pickup.position.z;
        const dy = Math.abs(player.position.y - pickup.position.y);
        if (Math.hypot(dx, dz) <= PICKUP_RADIUS && dy <= 1.8) {
          pickup.consumed = true;
          const prevHp = player.hp;
          player.hp = Math.min(player.maxHp, player.hp + pickup.healAmount);
          player.stats.healsUsed += 1;
          this.callbacks.onPickupConsumed(room.roomCode, {
            pickupId: pickup.id,
            playerId: player.id,
            playerName: player.name,
            playerHp: player.hp,
            healAmount: player.hp - prevHp,
          });
          break;
        }
      }
    }

    const now = Date.now();
    this.checkCratePickup(room, player, now);

    let sceneChange: SceneChangeEvent | null = null;
    const currentLevel = LEVELS[room.sceneId];

    if (
      room.portalUnlocked &&
      now - room.lastSceneChangeAt >= SCENE_CHANGE_COOLDOWN_MS &&
      isPointInAABB(player.position, currentLevel.trigger, PLAYER_RADIUS, PLAYER_HEIGHT)
    ) {
      const nextSceneId = currentLevel.trigger.targetScene;

      // Extracción final (targetScene === null -> Victoria)
      if (nextSceneId === null) {
        this.completeRun(room, player.name);
        return { roomCode, moved, sceneChange: null };
      }

      this.awardSceneBonus(room, now);

      const nextLevel = LEVELS[nextSceneId];
      room.sceneId = nextSceneId;
      room.portalUnlocked = false;
      room.lastSceneChangeAt = now;
      room.roundGeneration += 1;

      this.clearAllRespawnTimers(room);
      this.clearAllReloadTimers(room);

      let idx = 0;
      for (const p of room.players.values()) {
        const spawn = nextLevel.spawnPoints[idx % nextLevel.spawnPoints.length];
        p.position = { ...spawn };
        p.yaw = 0;
        p.pitch = 0;
        p.hp = p.maxHp;
        p.isAlive = true;
        idx++;
      }

      this.spawnLevelEntities(room, nextSceneId);

      sceneChange = {
        sceneId: nextSceneId,
        triggeredBy: player.name,
        players: this.serializePlayers(room, now),
        enemies: this.serializeEnemies(room, now),
        pickups: this.serializePickups(room),
        crates: this.serializeCrates(room),
        objectives: this.serializeObjectives(room),
        portalUnlocked: false,
        difficultyScale: { ...room.difficultyScale },
      };
    }

    return { roomCode, moved, sceneChange };
  }

  handlePlayerAttack(socketId: string, payload: PlayerAttackPayload): AttackResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'playing') return null;

    const player = room.players.get(socketId);
    if (!player || !player.isAlive) return null;

    const attackType: AttackType = payload?.attackType === 'kick' ? 'kick' : 'light';
    const now = Date.now();

    const cooldownMap =
      attackType === 'kick' ? room.lastKickAttackByPlayer : room.lastLightAttackByPlayer;
    const cooldownMs =
      attackType === 'kick' ? PLAYER_KICK_COOLDOWN_MS : PLAYER_ATTACK_COOLDOWN_MS;

    const lastAttackAt = cooldownMap.get(socketId) ?? 0;
    if (now - lastAttackAt < cooldownMs) {
      return null;
    }
    cooldownMap.set(socketId, now);

    const attackRange = attackType === 'kick' ? PLAYER_KICK_RANGE : PLAYER_ATTACK_RANGE;
    const baseDamage = attackType === 'kick' ? PLAYER_KICK_DAMAGE : PLAYER_ATTACK_DAMAGE;
    const isBoosted = now < (room.damageBoostUntilByPlayer.get(player.id) ?? 0);
    const upgradeMult = 1 + player.meleeUpgradeLevel * SHOP_MELEE_UPGRADE_STEP;
    const meleeBonus = getMeleeWeaponBonus(player.skills.weaponLevels.melee);
    const boostMult = isBoosted ? BOOST_DAMAGE_MULTIPLIER : 1;
    const attackDamage = Math.round(
      baseDamage * upgradeMult * meleeBonus.damageMult * boostMult
    );
    const baseKnockback =
      attackType === 'kick' ? PLAYER_KICK_KNOCKBACK_DIST : ENEMY_KNOCKBACK_DIST;
    const stunDuration = attackType === 'kick' ? PLAYER_KICK_STUN_MS : ENEMY_STUN_MS;

    const yaw = isFiniteNumber(payload?.yaw) ? payload.yaw : player.yaw;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);

    const level = LEVELS[room.sceneId];
    const hits: EnemyHitEvent[] = [];

    for (const enemy of Array.from(room.enemies.values())) {
      const stats = ENEMY_STATS[enemy.kind];
      const dx = enemy.position.x - player.position.x;
      const dz = enemy.position.z - player.position.z;
      const dy = Math.abs(enemy.position.y - player.position.y);
      const distXZ = Math.hypot(dx, dz);

      if (distXZ > attackRange + stats.radius * 0.5 || dy > 2.4) continue;

      if (distXZ > 0.9) {
        const dot = (dx / distXZ) * forwardX + (dz / distXZ) * forwardZ;
        if (dot < PLAYER_ATTACK_ARC_COS) continue;
      }

      const prevHp = enemy.hp;
      enemy.hp = Math.max(0, enemy.hp - attackDamage);
      player.stats.damageDealt += prevHp - enemy.hp;
      enemy.stunUntil = now + stunDuration;

      const knockScale =
        attackType === 'kick' ? stats.kickKnockbackScale : stats.lightKnockbackScale;
      const pushDist = baseKnockback * knockScale * meleeBonus.knockbackMult;
      const pushDirX = distXZ > 0.01 ? dx / distXZ : forwardX;
      const pushDirZ = distXZ > 0.01 ? dz / distXZ : forwardZ;
      enemy.position.x += pushDirX * pushDist;
      enemy.position.z += pushDirZ * pushDist;
      resolveEnemyObstacles(enemy.position, stats.radius, stats.height, level.blocks, level.bounds);

      const killed = enemy.hp <= 0;
      if (killed) {
        player.stats.kills += 1;
        this.awardCredits(
          player,
          enemy.kind === 'brute' ? CREDITS_PER_BRUTE : CREDITS_PER_RUNNER
        );
        this.grantPlayerXp(
          room,
          player,
          enemy.kind === 'brute' ? XP_PER_BRUTE : XP_PER_RUNNER
        );
        room.enemies.delete(enemy.id);
      }

      hits.push({
        enemyId: enemy.id,
        attackerId: player.id,
        attackType,
        hp: enemy.hp,
        killed,
        position: { ...enemy.position },
        damage: attackDamage,
      });
    }

    if (hits.length === 0) return null;

    const portalJustUnlocked = this.evaluateObjectives(room, 0);

    return {
      roomCode,
      hits,
      enemies: this.serializeEnemies(room, now),
      objectives: this.serializeObjectives(room),
      crates: this.serializeCrates(room),
      playerSync: this.serializePlayerSync(room, now),
      difficultyScale: { ...room.difficultyScale },
      portalJustUnlocked,
    };
  }

  restartRun(socketId: string): RestartResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room) return null;

    const player = room.players.get(socketId);
    if (!player) return null;

    const now = Date.now();
    const firstLevel = LEVELS.scene_1;

    room.roundGeneration += 1;
    this.clearAllRespawnTimers(room);
    this.clearAllReloadTimers(room);
    room.phase = 'playing';
    room.completedElapsedMs = null;
    room.runStartedAt = now;
    room.sceneId = 'scene_1';
    room.portalUnlocked = false;
    room.lastSceneChangeAt = now;
    room.lastLightAttackByPlayer.clear();
    room.lastKickAttackByPlayer.clear();
    room.lastFirearmShotByPlayer.clear();
    room.damageBoostUntilByPlayer.clear();
    room.staminaBoostUntilByPlayer.clear();

    let idx = 0;
    for (const p of room.players.values()) {
      const spawn = firstLevel.spawnPoints[idx % firstLevel.spawnPoints.length];
      p.position = { ...spawn };
      p.yaw = 0;
      p.pitch = 0;
      p.maxHp = MAX_PLAYER_HP;
      p.hp = MAX_PLAYER_HP;
      p.xp = 0;
      p.level = 1;
      p.skillPoints = 0;
      p.skills = createInitialSkillState();
      p.isAlive = true;
      p.isReady = false;
      p.damageBoostRemainingMs = 0;
      p.staminaBoostRemainingMs = 0;
      p.inventory = { medkits: 0 };
      p.meleeUpgradeLevel = 0;
      p.ownedWeapons = ['melee'];
      p.equippedWeapon = 'melee';
      p.weaponAmmo = createEmptyWeaponAmmo();
      p.isReloading = false;
      p.stats = createZeroStats();
      idx++;
    }

    this.spawnLevelEntities(room, 'scene_1');
    this.ensureRoomTickLoop(room);

    return {
      roomCode: room.roomCode,
      sceneChange: {
        sceneId: 'scene_1',
        triggeredBy: player.name,
        players: this.serializePlayers(room, now),
        enemies: this.serializeEnemies(room, now),
        pickups: this.serializePickups(room),
        crates: this.serializeCrates(room),
        objectives: this.serializeObjectives(room),
        portalUnlocked: false,
        difficultyScale: { ...room.difficultyScale },
      },
    };
  }

  buyShopItem(socketId: string, itemId: ShopItemId): BuyShopItemResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || (room.phase !== 'lobby' && room.phase !== 'playing')) return null;

    const player = room.players.get(socketId);
    if (!player) return null;

    if (!itemId || !Object.prototype.hasOwnProperty.call(SHOP_ITEMS, itemId)) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          itemId,
          reason: 'Objeto de tienda no válido',
          creditsRemaining: player.stats.credits,
        },
        roomState: null,
      };
    }

    const isFirearmItem =
      itemId === 'pistol' || itemId === 'shotgun' || itemId === 'smg';
    const ammoTargetWeapon: FirearmId | null =
      itemId === 'ammo_pack'
        ? 'pistol'
        : itemId === 'shotgun_ammo'
          ? 'shotgun'
          : itemId === 'smg_ammo'
            ? 'smg'
            : null;

    if (isFirearmItem && player.ownedWeapons.includes(itemId)) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          itemId,
          reason: `Ya tienes ${SHOP_ITEMS[itemId].name}`,
          creditsRemaining: player.stats.credits,
        },
        roomState: null,
      };
    }

    if (ammoTargetWeapon !== null) {
      if (!player.ownedWeapons.includes(ammoTargetWeapon)) {
        return {
          roomCode: room.roomCode,
          event: {
            ok: false,
            itemId,
            reason: `Compra primero ${SHOP_ITEMS[ammoTargetWeapon].name}`,
            creditsRemaining: player.stats.credits,
          },
          roomState: null,
        };
      }
      const weaponStats = getEffectiveFirearmStats(
        ammoTargetWeapon,
        player.skills.weaponLevels[ammoTargetWeapon]
      );
      if (player.weaponAmmo[ammoTargetWeapon].reserve >= weaponStats.reserveMax) {
        return {
          roomCode: room.roomCode,
          event: {
            ok: false,
            itemId,
            reason: 'Munición de reserva al máximo',
            creditsRemaining: player.stats.credits,
          },
          roomState: null,
        };
      }
    }

    const item = SHOP_ITEMS[itemId];
    if (player.stats.credits < item.cost) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          itemId,
          reason: 'Créditos insuficientes',
          creditsRemaining: player.stats.credits,
        },
        roomState: null,
      };
    }

    if (itemId === 'medkit_pack' && player.inventory.medkits >= SHOP_MEDKIT_MAX) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          itemId,
          reason: `Inventario de botiquines lleno (máx. ${SHOP_MEDKIT_MAX})`,
          creditsRemaining: player.stats.credits,
        },
        roomState: null,
      };
    }

    if (itemId === 'boots_upgrade' && player.meleeUpgradeLevel >= SHOP_MELEE_UPGRADE_MAX) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          itemId,
          reason: `Mejora melee al nivel máximo (${SHOP_MELEE_UPGRADE_MAX})`,
          creditsRemaining: player.stats.credits,
        },
        roomState: null,
      };
    }

    const now = Date.now();
    player.stats.credits -= item.cost;

    if (itemId === 'medkit_pack') {
      player.inventory.medkits += 1;
    } else if (itemId === 'damage_tonic') {
      const prev = room.damageBoostUntilByPlayer.get(socketId) ?? 0;
      room.damageBoostUntilByPlayer.set(
        socketId,
        Math.max(now, prev) + SHOP_DAMAGE_TONIC_DURATION_MS
      );
    } else if (itemId === 'stamina_tonic') {
      const prev = room.staminaBoostUntilByPlayer.get(socketId) ?? 0;
      room.staminaBoostUntilByPlayer.set(
        socketId,
        Math.max(now, prev) + SHOP_STAMINA_TONIC_DURATION_MS
      );
    } else if (itemId === 'boots_upgrade') {
      player.meleeUpgradeLevel += 1;
    } else if (isFirearmItem) {
      this.cancelPlayerReload(room, socketId);
      const weaponStats = getEffectiveFirearmStats(
        itemId,
        player.skills.weaponLevels[itemId]
      );
      player.ownedWeapons.push(itemId);
      player.weaponAmmo[itemId] = {
        inMag: weaponStats.magSize,
        reserve: weaponStats.initialReserve,
      };
      player.equippedWeapon = itemId;
    } else if (ammoTargetWeapon !== null) {
      const weaponStats = getEffectiveFirearmStats(
        ammoTargetWeapon,
        player.skills.weaponLevels[ammoTargetWeapon]
      );
      player.weaponAmmo[ammoTargetWeapon].reserve = Math.min(
        weaponStats.reserveMax,
        player.weaponAmmo[ammoTargetWeapon].reserve + weaponStats.ammoPackAmount
      );
    }

    return {
      roomCode: room.roomCode,
      event: {
        ok: true,
        itemId,
        creditsRemaining: player.stats.credits,
      },
      roomState: this.toRoomState(room),
    };
  }

  useMedkit(socketId: string): RoomUpdateResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'playing') return null;

    const player = room.players.get(socketId);
    if (!player || !player.isAlive) return null;
    if (player.inventory.medkits <= 0 || player.hp >= player.maxHp) return null;

    const prevHp = player.hp;
    player.inventory.medkits -= 1;
    player.hp = Math.min(player.maxHp, player.hp + SHOP_MEDKIT_HEAL);
    player.stats.healsUsed += 1;

    this.callbacks.onPickupConsumed(room.roomCode, {
      pickupId: 'portable-medkit',
      playerId: player.id,
      playerName: player.name,
      playerHp: player.hp,
      healAmount: player.hp - prevHp,
    });

    return {
      roomCode: room.roomCode,
      roomState: this.toRoomState(room),
    };
  }

  switchWeapon(socketId: string, weapon: WeaponId): RoomUpdateResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'playing') return null;

    const player = room.players.get(socketId);
    if (!player || !player.isAlive) return null;

    if (
      weapon !== 'melee' &&
      weapon !== 'pistol' &&
      weapon !== 'shotgun' &&
      weapon !== 'smg'
    ) {
      return null;
    }
    if (!player.ownedWeapons.includes(weapon)) return null;

    if (player.equippedWeapon !== weapon) {
      this.cancelPlayerReload(room, socketId);
      player.equippedWeapon = weapon;
    }

    return {
      roomCode: room.roomCode,
      roomState: this.toRoomState(room),
    };
  }

  reloadWeapon(socketId: string): RoomUpdateResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'playing') return null;

    const player = room.players.get(socketId);
    if (!player || !player.isAlive || !isFirearm(player.equippedWeapon)) {
      return null;
    }

    const weaponId: FirearmId = player.equippedWeapon;
    const stats = getEffectiveFirearmStats(
      weaponId,
      player.skills.weaponLevels[weaponId]
    );
    const ammo = player.weaponAmmo[weaponId];

    if (
      !player.ownedWeapons.includes(weaponId) ||
      player.isReloading ||
      ammo.inMag >= stats.magSize ||
      ammo.reserve <= 0
    ) {
      return null;
    }

    const existingTimer = room.reloadTimers.get(socketId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      room.reloadTimers.delete(socketId);
    }

    player.isReloading = true;
    const expectedRoomGen = room.roundGeneration;
    const expectedReloadGen = (room.reloadGenByPlayer.get(socketId) ?? 0) + 1;
    room.reloadGenByPlayer.set(socketId, expectedReloadGen);

    const timer = setTimeout(() => {
      room.reloadTimers.delete(socketId);
      const currentRoom = this.rooms.get(room.roomCode);
      if (
        !currentRoom ||
        currentRoom.phase !== 'playing' ||
        currentRoom.roundGeneration !== expectedRoomGen ||
        currentRoom.reloadGenByPlayer.get(socketId) !== expectedReloadGen
      ) {
        return;
      }

      const currentPlayer = currentRoom.players.get(socketId);
      if (
        !currentPlayer ||
        !currentPlayer.isAlive ||
        currentPlayer.equippedWeapon !== weaponId
      ) {
        return;
      }

      const currentAmmo = currentPlayer.weaponAmmo[weaponId];
      const currentStats = getEffectiveFirearmStats(
        weaponId,
        currentPlayer.skills.weaponLevels[weaponId]
      );
      const needed = Math.min(
        currentStats.magSize - currentAmmo.inMag,
        currentAmmo.reserve
      );
      currentAmmo.inMag += needed;
      currentAmmo.reserve -= needed;
      currentPlayer.isReloading = false;

      const now = Date.now();
      this.callbacks.onWorldTick(currentRoom.roomCode, {
        enemies: this.serializeEnemies(currentRoom, now),
        objectives: this.serializeObjectives(currentRoom),
        crates: this.serializeCrates(currentRoom),
        playerSync: this.serializePlayerSync(currentRoom, now),
        difficultyScale: { ...currentRoom.difficultyScale },
      });
    }, stats.reloadDurationMs);

    room.reloadTimers.set(socketId, timer);

    return {
      roomCode: room.roomCode,
      roomState: this.toRoomState(room),
    };
  }

  handlePlayerShoot(socketId: string, payload: PlayerShootPayload): ShootResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'playing') return null;

    const player = room.players.get(socketId);
    if (!player || !player.isAlive || !isFirearm(player.equippedWeapon)) {
      return null;
    }

    const weaponId: FirearmId = player.equippedWeapon;
    if (!player.ownedWeapons.includes(weaponId)) return null;

    const stats = getEffectiveFirearmStats(
      weaponId,
      player.skills.weaponLevels[weaponId]
    );
    const ammo = player.weaponAmmo[weaponId];

    if (player.isReloading || ammo.inMag <= 0) {
      return null;
    }

    const now = Date.now();
    const lastShotAt = room.lastFirearmShotByPlayer.get(socketId) ?? 0;
    if (now - lastShotAt < stats.fireCooldownMs) {
      return null;
    }

    if (
      !payload ||
      !payload.direction ||
      !isFiniteNumber(payload.direction.x) ||
      !isFiniteNumber(payload.direction.y) ||
      !isFiniteNumber(payload.direction.z)
    ) {
      return null;
    }

    const dirLen = Math.hypot(
      payload.direction.x,
      payload.direction.y,
      payload.direction.z
    );
    if (dirLen < 1e-6) return null;

    const dir: Vec3 = {
      x: payload.direction.x / dirLen,
      y: payload.direction.y / dirLen,
      z: payload.direction.z / dirLen,
    };

    const origin: Vec3 = {
      x: player.position.x,
      y: player.position.y + PLAYER_EYE_HEIGHT,
      z: player.position.z,
    };

    ammo.inMag -= 1;
    room.lastFirearmShotByPlayer.set(socketId, now);

    const level = LEVELS[room.sceneId];
    const boostMult =
      now < (room.damageBoostUntilByPlayer.get(player.id) ?? 0)
        ? BOOST_DAMAGE_MULTIPLIER
        : 1;

    const shotHits: ShotHitInfo[] = [];
    const damageByEnemy = new Map<
      string,
      {
        enemy: EnemyInternal;
        totalDamage: number;
        anyHeadshot: boolean;
        pelletsHit: number;
      }
    >();

    for (let pelletIdx = 0; pelletIdx < stats.pellets; pelletIdx++) {
      const pelletDir = applySpread(dir, stats.spreadRad);
      let closestWallDist: number = stats.range;

      for (const box of level.blocks) {
        const t = rayIntersectAABB(
          origin,
          pelletDir,
          box.x - box.w / 2,
          box.x + box.w / 2,
          box.y - box.h / 2,
          box.y + box.h / 2,
          box.z - box.d / 2,
          box.z + box.d / 2,
          closestWallDist
        );
        if (t !== null && t < closestWallDist) {
          closestWallDist = t;
        }
      }

      let closestEnemy: EnemyInternal | null = null;
      let closestEnemyT = closestWallDist;

      for (const enemy of room.enemies.values()) {
        const enemyStats = ENEMY_STATS[enemy.kind];
        const t = rayIntersectAABB(
          origin,
          pelletDir,
          enemy.position.x - enemyStats.radius,
          enemy.position.x + enemyStats.radius,
          enemy.position.y,
          enemy.position.y + enemyStats.height,
          enemy.position.z - enemyStats.radius,
          enemy.position.z + enemyStats.radius,
          closestEnemyT
        );
        if (t !== null && t < closestEnemyT) {
          closestEnemyT = t;
          closestEnemy = enemy;
        }
      }

      if (closestEnemy && closestEnemyT < closestWallDist) {
        const hitPoint: Vec3 = {
          x: origin.x + pelletDir.x * closestEnemyT,
          y: origin.y + pelletDir.y * closestEnemyT,
          z: origin.z + pelletDir.z * closestEnemyT,
        };
        const enemyStats = ENEMY_STATS[closestEnemy.kind];
        const isHeadshot =
          hitPoint.y >= closestEnemy.position.y + enemyStats.height * (2 / 3);
        const pelletDamage = Math.round(
          stats.damage * boostMult * (isHeadshot ? stats.headshotMultiplier : 1)
        );

        shotHits.push({
          hitPoint,
          hitEnemyId: closestEnemy.id,
          isHeadshot,
        });

        const existing = damageByEnemy.get(closestEnemy.id);
        if (existing) {
          existing.totalDamage += pelletDamage;
          existing.anyHeadshot = existing.anyHeadshot || isHeadshot;
          existing.pelletsHit += 1;
        } else {
          damageByEnemy.set(closestEnemy.id, {
            enemy: closestEnemy,
            totalDamage: pelletDamage,
            anyHeadshot: isHeadshot,
            pelletsHit: 1,
          });
        }
      } else {
        shotHits.push({
          hitPoint: {
            x: origin.x + pelletDir.x * closestWallDist,
            y: origin.y + pelletDir.y * closestWallDist,
            z: origin.z + pelletDir.z * closestWallDist,
          },
          hitEnemyId: null,
          isHeadshot: false,
        });
      }
    }

    const hits: EnemyHitEvent[] = [];

    for (const acc of damageByEnemy.values()) {
      const enemy = acc.enemy;
      const enemyStats = ENEMY_STATS[enemy.kind];
      const prevHp = enemy.hp;
      enemy.hp = Math.max(0, enemy.hp - acc.totalDamage);
      player.stats.damageDealt += Math.min(prevHp, acc.totalDamage);

      const killed = enemy.hp <= 0;
      if (killed) {
        player.stats.kills += 1;
        this.awardCredits(
          player,
          enemy.kind === 'brute' ? CREDITS_PER_BRUTE : CREDITS_PER_RUNNER
        );
        this.grantPlayerXp(
          room,
          player,
          enemy.kind === 'brute' ? XP_PER_BRUTE : XP_PER_RUNNER
        );
        room.enemies.delete(enemy.id);
      } else if (weaponId === 'shotgun' && stats.knockbackDist > 0) {
        const pushDist =
          stats.knockbackDist *
          Math.min(1, acc.pelletsHit / 3) *
          enemyStats.lightKnockbackScale;
        const dx = enemy.position.x - player.position.x;
        const dz = enemy.position.z - player.position.z;
        const distXZ = Math.hypot(dx, dz);
        const dirXZ = Math.hypot(dir.x, dir.z) || 1;
        const pushDirX = distXZ > 0.01 ? dx / distXZ : dir.x / dirXZ;
        const pushDirZ = distXZ > 0.01 ? dz / distXZ : dir.z / dirXZ;
        enemy.position.x += pushDirX * pushDist;
        enemy.position.z += pushDirZ * pushDist;
        resolveEnemyObstacles(
          enemy.position,
          enemyStats.radius,
          enemyStats.height,
          level.blocks,
          level.bounds
        );
      }

      hits.push({
        enemyId: enemy.id,
        attackerId: player.id,
        attackType: weaponId,
        hp: enemy.hp,
        killed,
        position: { ...enemy.position },
        isHeadshot: acc.anyHeadshot,
        damage: acc.totalDamage,
      });
    }

    if (hits.length > 0) {
      this.evaluateObjectives(room, 0);
    }

    const shot: ShotFiredEvent = {
      shooterId: player.id,
      weaponId,
      origin,
      hits: shotHits,
    };

    const worldTick: WorldTickEvent = {
      enemies: this.serializeEnemies(room, now),
      objectives: this.serializeObjectives(room),
      crates: this.serializeCrates(room),
      playerSync: this.serializePlayerSync(room, now),
      difficultyScale: { ...room.difficultyScale },
    };

    return {
      roomCode,
      shot,
      hits,
      worldTick,
    };
  }

  upgradeGlobalSkill(
    socketId: string,
    branch: GlobalSkillBranch
  ): SkillUpgradeResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || (room.phase !== 'lobby' && room.phase !== 'playing')) return null;

    const player = room.players.get(socketId);
    if (!player) return null;

    if (branch !== 'vitality' && branch !== 'mobility' && branch !== 'tactics') {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          kind: 'global',
          id: String(branch ?? ''),
          reason: 'Rama de habilidad no válida',
        },
        roomState: null,
      };
    }

    if (player.skills.global[branch] >= MAX_GLOBAL_SKILL_LEVEL) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          kind: 'global',
          id: branch,
          reason: `Habilidad ya al nivel máximo (${MAX_GLOBAL_SKILL_LEVEL})`,
        },
        roomState: null,
      };
    }

    if (player.skillPoints < 1) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          kind: 'global',
          id: branch,
          reason: 'No tienes puntos de habilidad disponibles',
        },
        roomState: null,
      };
    }

    player.skillPoints -= 1;
    player.skills.global[branch] += 1;

    if (branch === 'vitality') {
      player.maxHp =
        MAX_PLAYER_HP + player.skills.global.vitality * VITALITY_HP_PER_LEVEL;
      if (player.isAlive) {
        player.hp = Math.min(player.maxHp, player.hp + VITALITY_HP_PER_LEVEL);
      }
    }

    return {
      roomCode: room.roomCode,
      event: {
        ok: true,
        kind: 'global',
        id: branch,
      },
      roomState: this.toRoomState(room),
    };
  }

  upgradeWeapon(
    socketId: string,
    weaponId: WeaponId
  ): SkillUpgradeResult | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room || (room.phase !== 'lobby' && room.phase !== 'playing')) return null;

    const player = room.players.get(socketId);
    if (!player) return null;

    if (
      weaponId !== 'melee' &&
      weaponId !== 'pistol' &&
      weaponId !== 'shotgun' &&
      weaponId !== 'smg'
    ) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          kind: 'weapon',
          id: String(weaponId ?? ''),
          reason: 'Arma no válida',
        },
        roomState: null,
      };
    }

    if (!player.ownedWeapons.includes(weaponId)) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          kind: 'weapon',
          id: weaponId,
          reason: 'Primero compra el arma en la Tienda',
        },
        roomState: null,
      };
    }

    const currentLevel = player.skills.weaponLevels[weaponId];
    const cost = getWeaponUpgradeCost(currentLevel);
    if (currentLevel >= MAX_WEAPON_LEVEL || cost === null) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          kind: 'weapon',
          id: weaponId,
          reason: `Arma ya al nivel máximo (${MAX_WEAPON_LEVEL})`,
        },
        roomState: null,
      };
    }

    if (player.stats.credits < cost) {
      return {
        roomCode: room.roomCode,
        event: {
          ok: false,
          kind: 'weapon',
          id: weaponId,
          reason: 'Créditos insuficientes',
        },
        roomState: null,
      };
    }

    player.stats.credits -= cost;
    player.skills.weaponLevels[weaponId] = currentLevel + 1;

    if (isFirearm(weaponId)) {
      const magBonus = weaponId === 'smg' ? 6 : 2;
      player.weaponAmmo[weaponId].inMag += magBonus;
    }

    return {
      roomCode: room.roomCode,
      event: {
        ok: true,
        kind: 'weapon',
        id: weaponId,
      },
      roomState: this.toRoomState(room),
    };
  }

  disposeAll(): void {
    for (const room of Array.from(this.rooms.values())) {
      this.destroyRoom(room);
    }
    this.socketToRoom.clear();
  }

  private ensureRoomTickLoop(room: RoomInternal): void {
    if (room.tickTimer !== null) return;
    room.tickTimer = setInterval(() => {
      this.tickRoom(room);
    }, SERVER_TICK_MS);
  }

  private stopRoomTickLoop(room: RoomInternal): void {
    if (room.tickTimer !== null) {
      clearInterval(room.tickTimer);
      room.tickTimer = null;
    }
  }

  private clearAllRespawnTimers(room: RoomInternal): void {
    for (const timer of room.respawnTimers.values()) {
      clearTimeout(timer);
    }
    room.respawnTimers.clear();
  }

  private cancelPlayerReload(room: RoomInternal, playerId: string): void {
    const timer = room.reloadTimers.get(playerId);
    if (timer) {
      clearTimeout(timer);
      room.reloadTimers.delete(playerId);
    }
    room.reloadGenByPlayer.set(
      playerId,
      (room.reloadGenByPlayer.get(playerId) ?? 0) + 1
    );
    const player = room.players.get(playerId);
    if (player) {
      player.isReloading = false;
    }
  }

  private clearAllReloadTimers(room: RoomInternal): void {
    for (const [playerId, timer] of room.reloadTimers.entries()) {
      clearTimeout(timer);
      room.reloadGenByPlayer.set(
        playerId,
        (room.reloadGenByPlayer.get(playerId) ?? 0) + 1
      );
    }
    room.reloadTimers.clear();
    for (const player of room.players.values()) {
      player.isReloading = false;
    }
  }

  private destroyRoom(room: RoomInternal): void {
    this.stopRoomTickLoop(room);
    this.clearAllRespawnTimers(room);
    this.clearAllReloadTimers(room);
    room.enemies.clear();
    room.pickups.clear();
    room.crates.clear();
    room.objectives = [];
    room.totalEnemiesSpawned = 0;
    room.deathsInCurrentScene = 0;
    room.damageBoostUntilByPlayer.clear();
    room.staminaBoostUntilByPlayer.clear();
    room.lastLightAttackByPlayer.clear();
    room.lastKickAttackByPlayer.clear();
    room.lastFirearmShotByPlayer.clear();
    room.reloadGenByPlayer.clear();
    this.rooms.delete(room.roomCode);
  }

  private completeRun(room: RoomInternal, triggeredBy: string): void {
    if (room.phase === 'victory') return;
    const now = Date.now();
    this.awardSceneBonus(room, now);

    room.phase = 'victory';
    room.roundGeneration += 1;
    this.clearAllRespawnTimers(room);
    this.clearAllReloadTimers(room);
    this.stopRoomTickLoop(room);

    const elapsedMs = Math.max(0, now - room.runStartedAt);
    room.completedElapsedMs = elapsedMs;

    this.callbacks.onRunCompleted(room.roomCode, {
      sceneId: room.sceneId,
      elapsedMs,
      triggeredBy,
      players: this.serializePlayers(room, now),
    });
  }

  private grantPlayerXp(room: RoomInternal, player: PlayerState, amount: number): void {
    if (amount <= 0) return;
    player.xp += amount;
    let leveledUp = false;
    while (player.xp >= getXpToNextLevel(player.level)) {
      player.xp -= getXpToNextLevel(player.level);
      player.level += 1;
      player.skillPoints += 1;
      leveledUp = true;
    }
    if (leveledUp) {
      this.callbacks.onPlayerLeveledUp(room.roomCode, {
        playerId: player.id,
        level: player.level,
        skillPoints: player.skillPoints,
      });
    }
  }

  private awardCredits(player: PlayerState, baseAmount: number): number {
    if (baseAmount <= 0) return 0;
    const total = Math.round(
      baseAmount * (1 + player.skills.global.tactics * TACTICS_CREDITS_STEP)
    );
    player.stats.credits += total;
    return total;
  }

  private checkCratePickup(room: RoomInternal, player: PlayerState, now: number): void {
    for (const crate of room.crates.values()) {
      if (crate.opened) continue;
      const dx = player.position.x - crate.position.x;
      const dz = player.position.z - crate.position.z;
      const dy = Math.abs(player.position.y - crate.position.y);
      if (Math.hypot(dx, dz) <= CRATE_OPEN_RADIUS && dy <= 1.8) {
        crate.opened = true;
        player.stats.cratesOpened += 1;
        const awardedCredits = this.awardCredits(player, crate.creditAmount);

        let healAmount: number | undefined;
        let boostDurationMs: number | undefined;

        if (crate.rewardKind === 'medkit_and_credits') {
          const prevHp = player.hp;
          player.hp = Math.min(player.maxHp, player.hp + PICKUP_HEAL_AMOUNT);
          healAmount = player.hp - prevHp;
        } else if (crate.rewardKind === 'bonus_boost') {
          room.damageBoostUntilByPlayer.set(player.id, now + BOOST_DURATION_MS);
          boostDurationMs = BOOST_DURATION_MS;
        }

        this.callbacks.onCrateOpened(room.roomCode, {
          crateId: crate.id,
          playerId: player.id,
          playerName: player.name,
          rewardKind: crate.rewardKind,
          creditAmount: awardedCredits,
          ...(healAmount !== undefined ? { healAmount } : {}),
          ...(boostDurationMs !== undefined ? { boostDurationMs } : {}),
          playerHp: player.hp,
          playerCredits: player.stats.credits,
        });
        break;
      }
    }
  }

  private awardSceneBonus(room: RoomInternal, now: number): void {
    const level = LEVELS[room.sceneId];
    const noDeathBonus = room.deathsInCurrentScene === 0;
    const speedBonus = now - room.sceneStartedAt <= level.parTimeSec * 1000;
    const allCratesBonus =
      room.crates.size > 0 && Array.from(room.crates.values()).every((c) => c.opened);
    const creditsAwarded =
      (noDeathBonus ? BONUS_NO_DEATH_CREDITS : 0) +
      (speedBonus ? BONUS_SPEED_CREDITS : 0) +
      (allCratesBonus ? BONUS_ALL_CRATES_CREDITS : 0);

    for (const p of room.players.values()) {
      if (creditsAwarded > 0) {
        this.awardCredits(p, creditsAwarded);
      }
      this.grantPlayerXp(room, p, XP_PER_SCENE_CLEAR);
    }

    this.callbacks.onSceneBonusAwarded(room.roomCode, {
      sceneId: room.sceneId,
      noDeathBonus,
      speedBonus,
      allCratesBonus,
      creditsAwarded,
    });
  }

  private spawnLevelEntities(room: RoomInternal, sceneId: SceneId): void {
    room.enemies.clear();
    room.pickups.clear();
    room.crates.clear();
    room.sceneStartedAt = Date.now();
    room.deathsInCurrentScene = 0;
    room.damageBoostUntilByPlayer.clear();
    room.staminaBoostUntilByPlayer.clear();
    const level = LEVELS[sceneId];
    const scale = getCoopDifficultyScaling(Math.max(1, room.players.size));
    room.difficultyScale = scale;

    for (const spawn of level.enemySpawns) {
      room.enemySeq += 1;
      const stats = ENEMY_STATS[spawn.kind];
      const scaledMaxHp = Math.round(stats.maxHp * scale.hpMultiplier);
      const id = `enemy-${sceneId}-${spawn.kind}-${room.enemySeq}`;
      room.enemies.set(id, {
        id,
        kind: spawn.kind,
        position: { ...spawn.position },
        yaw: 0,
        hp: scaledMaxHp,
        maxHp: scaledMaxHp,
        targetPlayerId: null,
        stunUntil: 0,
        nextAttackAt: 0,
      });
    }

    const runnerSpawns = level.enemySpawns.filter((s) => s.kind === 'runner');
    const extraSpawnPool = runnerSpawns.length > 0 ? runnerSpawns : level.enemySpawns;
    if (extraSpawnPool.length > 0 && scale.extraRunners > 0) {
      const runnerStats = ENEMY_STATS.runner;
      const scaledRunnerMaxHp = Math.round(runnerStats.maxHp * scale.hpMultiplier);
      for (let i = 0; i < scale.extraRunners; i++) {
        const baseSpawn = extraSpawnPool[i % extraSpawnPool.length];
        const offsetX = (i % 2 === 0 ? 1 : -1) * 1.4;
        const offsetZ = i >= 2 ? 1.2 : 0;
        const pos: Vec3 = {
          x: clamp(baseSpawn.position.x + offsetX, -level.bounds.halfX, level.bounds.halfX),
          y: baseSpawn.position.y,
          z: clamp(baseSpawn.position.z + offsetZ, -level.bounds.halfZ, level.bounds.halfZ),
        };
        resolveEnemyObstacles(
          pos,
          runnerStats.radius,
          runnerStats.height,
          level.blocks,
          level.bounds
        );
        room.enemySeq += 1;
        const id = `enemy-${sceneId}-runner-extra-${room.enemySeq}`;
        room.enemies.set(id, {
          id,
          kind: 'runner',
          position: pos,
          yaw: 0,
          hp: scaledRunnerMaxHp,
          maxHp: scaledRunnerMaxHp,
          targetPlayerId: null,
          stunUntil: 0,
          nextAttackAt: 0,
        });
      }
    }

    room.totalEnemiesSpawned = room.enemies.size;

    for (const pickupSpawn of level.pickupSpawns) {
      room.pickupSeq += 1;
      const id = `pickup-${sceneId}-${room.pickupSeq}`;
      room.pickups.set(id, {
        id,
        position: { ...pickupSpawn.position },
        healAmount: pickupSpawn.healAmount,
        consumed: false,
      });
    }

    for (const crateSpawn of level.supplyCrates) {
      room.crateSeq += 1;
      const id = `crate-${sceneId}-${room.crateSeq}`;
      room.crates.set(id, {
        id,
        position: { ...crateSpawn.position },
        opened: false,
        rewardKind: crateSpawn.rewardKind,
        creditAmount: crateSpawn.creditAmount,
      });
    }

    room.objectives = level.objectives.map((def): ObjectiveInternal => {
      if (def.type === 'eliminate_enemies') {
        const target = room.totalEnemiesSpawned;
        return {
          id: def.id,
          type: def.type,
          label: def.label,
          progress: 0,
          target,
          completed: false,
          totalEnemiesSpawned: room.totalEnemiesSpawned,
        };
      }

      if (def.type === 'collect_items') {
        const items: ObjectiveItemState[] = (def.itemPositions ?? []).map((pos, idx) => ({
          id: `${def.id}-item-${idx + 1}`,
          position: { ...pos },
          collected: false,
        }));
        return {
          id: def.id,
          type: def.type,
          label: def.label,
          progress: 0,
          target: items.length,
          completed: false,
          items,
        };
      }

      const holdDurationMs = def.holdDurationMs ?? 8000;
      return {
        id: def.id,
        type: def.type,
        label: def.label,
        progress: 0,
        target: holdDurationMs,
        completed: false,
        zone: def.zone ? { ...def.zone } : undefined,
        holdElapsedMs: 0,
        holdDurationMs,
        isBeingHeld: false,
      };
    });
  }

  private evaluateObjectives(room: RoomInternal, dtMs: number): PortalUnlockedEvent | null {
    const alivePlayers = Array.from(room.players.values()).filter((p) => p.isAlive);

    for (const obj of room.objectives) {
      if (obj.completed) continue;

      if (obj.type === 'eliminate_enemies') {
        const totalSpawned = obj.totalEnemiesSpawned ?? obj.target;
        const killedCount = Math.max(0, totalSpawned - room.enemies.size);
        obj.progress = Math.min(obj.target, killedCount);
      } else if (obj.type === 'collect_items' && obj.items) {
        for (const item of obj.items) {
          if (item.collected) continue;
          const pickedUp = alivePlayers.some((p) => {
            const dx = p.position.x - item.position.x;
            const dz = p.position.z - item.position.z;
            const dy = Math.abs(p.position.y - item.position.y);
            return Math.hypot(dx, dz) <= OBJECTIVE_ITEM_PICKUP_RADIUS && dy <= 1.8;
          });
          if (pickedUp) {
            item.collected = true;
          }
        }
        obj.progress = obj.items.filter((i) => i.collected).length;
      } else if (obj.type === 'hold_zone' && obj.zone && dtMs > 0) {
        const zone = obj.zone;
        const held = alivePlayers.some((p) =>
          isPointInAABB(p.position, zone, PLAYER_RADIUS, PLAYER_HEIGHT)
        );
        obj.isBeingHeld = held;
        const duration = obj.holdDurationMs ?? obj.target;
        const currentElapsed = obj.holdElapsedMs ?? 0;
        obj.holdElapsedMs = held
          ? Math.min(duration, currentElapsed + dtMs)
          : Math.max(0, currentElapsed - dtMs * HOLD_ZONE_DECAY_RATE);
        obj.progress = Math.round(obj.holdElapsedMs);
      }

      if (obj.progress >= obj.target) {
        obj.completed = true;
        obj.isBeingHeld = false;
        for (const p of room.players.values()) {
          this.awardCredits(p, CREDITS_PER_OBJECTIVE);
          this.grantPlayerXp(room, p, XP_PER_OBJECTIVE);
        }
        this.callbacks.onObjectiveCompleted(room.roomCode, {
          objectiveId: obj.id,
          label: obj.label,
        });
      }
    }

    if (
      !room.portalUnlocked &&
      room.objectives.length > 0 &&
      room.objectives.every((o) => o.completed)
    ) {
      room.portalUnlocked = true;
      const level = LEVELS[room.sceneId];
      const event: PortalUnlockedEvent = {
        sceneId: room.sceneId,
        label: level.trigger.label,
      };
      this.callbacks.onPortalUnlocked(room.roomCode, event);
      return event;
    }

    return null;
  }

  private triggerTeamWipe(room: RoomInternal): void {
    const now = Date.now();
    const level = LEVELS[room.sceneId];

    room.roundGeneration += 1;
    this.clearAllRespawnTimers(room);
    this.clearAllReloadTimers(room);
    room.portalUnlocked = false;
    room.lastSceneChangeAt = now;

    let idx = 0;
    for (const p of room.players.values()) {
      const spawn = level.spawnPoints[idx % level.spawnPoints.length];
      p.position = { ...spawn };
      p.yaw = 0;
      p.pitch = 0;
      p.hp = p.maxHp;
      p.isAlive = true;
      idx++;
    }

    this.spawnLevelEntities(room, room.sceneId);

    this.callbacks.onTeamWipe(room.roomCode, {
      sceneId: room.sceneId,
      players: this.serializePlayers(room, now),
      enemies: this.serializeEnemies(room, now),
      pickups: this.serializePickups(room),
      crates: this.serializeCrates(room),
      objectives: this.serializeObjectives(room),
      portalUnlocked: false,
      difficultyScale: { ...room.difficultyScale },
    });
  }

  private tickRoom(room: RoomInternal): void {
    if (room.players.size === 0) {
      this.destroyRoom(room);
      return;
    }
    if (room.phase !== 'playing') {
      this.stopRoomTickLoop(room);
      return;
    }

    const now = Date.now();
    const dt = SERVER_TICK_MS / 1000;
    const level = LEVELS[room.sceneId];
    const alivePlayers = Array.from(room.players.values()).filter((p) => p.isAlive);
    const enemyList = Array.from(room.enemies.values());

    for (const enemy of enemyList) {
      const stats = ENEMY_STATS[enemy.kind];
      const isStunned = now < enemy.stunUntil;
      if (isStunned || alivePlayers.length === 0) {
        enemy.targetPlayerId = null;
        continue;
      }

      let nearest: PlayerState | null = null;
      let nearestDistSq = Infinity;
      for (const p of alivePlayers) {
        if (!p.isAlive) continue;
        const dx = p.position.x - enemy.position.x;
        const dz = p.position.z - enemy.position.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < nearestDistSq) {
          nearestDistSq = distSq;
          nearest = p;
        }
      }

      if (!nearest) continue;
      enemy.targetPlayerId = nearest.id;

      const dx = nearest.position.x - enemy.position.x;
      const dz = nearest.position.z - enemy.position.z;
      const distXZ = Math.hypot(dx, dz);
      const distY = Math.abs(nearest.position.y - enemy.position.y);

      if (distXZ > 0.05) {
        enemy.yaw = Math.atan2(-dx, -dz);
      }

      if (distXZ > stats.attackRange * 0.78) {
        const step = Math.min(stats.speed * dt, distXZ);
        enemy.position.x += (dx / distXZ) * step;
        enemy.position.z += (dz / distXZ) * step;
      }

      for (const other of enemyList) {
        if (other.id === enemy.id) continue;
        const otherStats = ENEMY_STATS[other.kind];
        const ox = enemy.position.x - other.position.x;
        const oz = enemy.position.z - other.position.z;
        const odist = Math.hypot(ox, oz);
        const minSep = (stats.radius + otherStats.radius) * 1.05;
        if (odist > 0.001 && odist < minSep) {
          const push = (minSep - odist) * 0.5;
          enemy.position.x += (ox / odist) * push;
          enemy.position.z += (oz / odist) * push;
        }
      }

      resolveEnemyObstacles(enemy.position, stats.radius, stats.height, level.blocks, level.bounds);

      if (
        distXZ <= stats.attackRange &&
        distY <= 1.9 &&
        now >= enemy.nextAttackAt &&
        nearest.isAlive
      ) {
        enemy.nextAttackAt = now + stats.attackCooldownMs;
        const scaledDamage = Math.round(
          stats.attackDamage * room.difficultyScale.damageMultiplier
        );
        nearest.hp = Math.max(0, nearest.hp - scaledDamage);

        if (nearest.hp <= 0) {
          nearest.isAlive = false;
          nearest.stats.deaths += 1;
          room.deathsInCurrentScene += 1;
          this.cancelPlayerReload(room, nearest.id);
        }

        this.callbacks.onPlayerDamaged(room.roomCode, {
          playerId: nearest.id,
          hp: nearest.hp,
          isAlive: nearest.isAlive,
          damage: scaledDamage,
          attackerId: enemy.id,
        });

        if (!nearest.isAlive) {
          const anyStillAlive = Array.from(room.players.values()).some((p) => p.isAlive);
          if (!anyStillAlive) {
            this.triggerTeamWipe(room);
            return;
          }
          this.schedulePlayerRespawn(room, nearest.id);
        }
      }
    }

    this.evaluateObjectives(room, SERVER_TICK_MS);

    this.callbacks.onWorldTick(room.roomCode, {
      enemies: this.serializeEnemies(room, now),
      objectives: this.serializeObjectives(room),
      crates: this.serializeCrates(room),
      playerSync: this.serializePlayerSync(room, now),
      difficultyScale: { ...room.difficultyScale },
    });
  }

  private schedulePlayerRespawn(room: RoomInternal, playerId: string): void {
    const existing = room.respawnTimers.get(playerId);
    if (existing) clearTimeout(existing);

    const expectedGeneration = room.roundGeneration;
    const timer = setTimeout(() => {
      room.respawnTimers.delete(playerId);
      const currentRoom = this.rooms.get(room.roomCode);
      if (
        !currentRoom ||
        currentRoom.phase !== 'playing' ||
        currentRoom.roundGeneration !== expectedGeneration
      ) {
        return;
      }

      const player = currentRoom.players.get(playerId);
      if (!player || player.isAlive) return;

      const level = LEVELS[currentRoom.sceneId];
      const spawn =
        level.spawnPoints[Math.floor(Math.random() * level.spawnPoints.length)];

      player.hp = player.maxHp;
      player.isAlive = true;
      player.position = { ...spawn };
      player.yaw = 0;
      player.pitch = 0;

      this.callbacks.onPlayerRespawned(currentRoom.roomCode, {
        playerId: player.id,
        hp: player.hp,
        position: { ...player.position },
      });
    }, PLAYER_RESPAWN_MS);

    room.respawnTimers.set(playerId, timer);
  }

  private serializePlayers(room: RoomInternal, now = Date.now()): PlayerState[] {
    return Array.from(room.players.values()).map((p) => ({
      ...p,
      position: { ...p.position },
      skills: cloneSkills(p.skills),
      inventory: { ...p.inventory },
      ownedWeapons: [...p.ownedWeapons],
      weaponAmmo: cloneWeaponAmmo(p.weaponAmmo),
      damageBoostRemainingMs: Math.max(
        0,
        (room.damageBoostUntilByPlayer.get(p.id) ?? 0) - now
      ),
      staminaBoostRemainingMs: Math.max(
        0,
        (room.staminaBoostUntilByPlayer.get(p.id) ?? 0) - now
      ),
      stats: { ...p.stats },
    }));
  }

  private serializePlayerSync(room: RoomInternal, now: number): PlayerTickSync[] {
    return Array.from(room.players.values()).map((p) => ({
      id: p.id,
      hp: p.hp,
      maxHp: p.maxHp,
      xp: p.xp,
      level: p.level,
      skillPoints: p.skillPoints,
      skills: cloneSkills(p.skills),
      credits: p.stats.credits,
      cratesOpened: p.stats.cratesOpened,
      damageBoostRemainingMs: Math.max(
        0,
        (room.damageBoostUntilByPlayer.get(p.id) ?? 0) - now
      ),
      staminaBoostRemainingMs: Math.max(
        0,
        (room.staminaBoostUntilByPlayer.get(p.id) ?? 0) - now
      ),
      medkits: p.inventory.medkits,
      meleeUpgradeLevel: p.meleeUpgradeLevel,
      ownedWeapons: [...p.ownedWeapons],
      equippedWeapon: p.equippedWeapon,
      weaponAmmo: cloneWeaponAmmo(p.weaponAmmo),
      isReloading: p.isReloading,
    }));
  }

  private serializeCrates(room: RoomInternal): SupplyCrateState[] {
    return Array.from(room.crates.values()).map((c) => ({
      ...c,
      position: { ...c.position },
    }));
  }

  private serializeEnemies(room: RoomInternal, now: number): EnemyState[] {
    return Array.from(room.enemies.values()).map((e) => ({
      id: e.id,
      kind: e.kind,
      position: { ...e.position },
      yaw: e.yaw,
      hp: e.hp,
      maxHp: e.maxHp,
      targetPlayerId: e.targetPlayerId,
      isStunned: now < e.stunUntil,
    }));
  }

  private serializePickups(room: RoomInternal): PickupState[] {
    return Array.from(room.pickups.values()).map((p) => ({
      ...p,
      position: { ...p.position },
    }));
  }

  private serializeObjectives(room: RoomInternal): ObjectiveState[] {
    return room.objectives.map((o) => {
      const state: ObjectiveState = {
        id: o.id,
        type: o.type,
        label: o.label,
        progress: o.progress,
        target: o.target,
        completed: o.completed,
      };
      if (o.items) {
        state.items = o.items.map((item) => ({
          id: item.id,
          position: { ...item.position },
          collected: item.collected,
        }));
      }
      if (o.zone) {
        state.zone = { ...o.zone };
      }
      if (o.type === 'hold_zone') {
        const duration = Math.max(1, o.holdDurationMs ?? o.target);
        state.holdRatio = o.completed
          ? 1
          : Math.max(0, Math.min(1, (o.holdElapsedMs ?? 0) / duration));
        state.isBeingHeld = Boolean(o.isBeingHeld && !o.completed);
      }
      return state;
    });
  }

  private toRoomState(room: RoomInternal): RoomState {
    const now = Date.now();
    return {
      roomCode: room.roomCode,
      sceneId: room.sceneId,
      phase: room.phase,
      hostId: room.hostId,
      players: this.serializePlayers(room, now),
      enemies: this.serializeEnemies(room, now),
      pickups: this.serializePickups(room),
      crates: this.serializeCrates(room),
      objectives: this.serializeObjectives(room),
      portalUnlocked: room.portalUnlocked,
      elapsedMs: room.completedElapsedMs,
      difficultyScale: { ...room.difficultyScale },
    };
  }
}
