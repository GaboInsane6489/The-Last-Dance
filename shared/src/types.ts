export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type SceneId = 'scene_1' | 'scene_2' | 'scene_3' | 'scene_4' | 'scene_5';

export type EnemyKind = 'runner' | 'brute';

export type AttackType = 'light' | 'kick';

export type WeaponId = 'melee' | 'pistol';

export const PISTOL_STATS = {
  damage: 45,
  fireCooldownMs: 320,
  range: 28,
  magSize: 12,
  reserveMax: 48,
  initialReserve: 24,
  ammoPackAmount: 24,
  reloadDurationMs: 1350,
  headshotMultiplier: 1.5,
} as const;

export type RoomPhase = 'lobby' | 'playing' | 'victory';

export interface PlayerMatchStats {
  kills: number;
  damageDealt: number;
  deaths: number;
  healsUsed: number;
  credits: number;
  cratesOpened: number;
}

export type ShopItemId =
  | 'medkit_pack'
  | 'damage_tonic'
  | 'stamina_tonic'
  | 'boots_upgrade'
  | 'pistol'
  | 'ammo_pack';

export interface ShopItemDefinition {
  id: ShopItemId;
  name: string;
  description: string;
  cost: number;
  maxStack?: number;
}

export interface PlayerInventory {
  medkits: number;
}

export interface BuyShopItemPayload {
  itemId: ShopItemId;
}

export interface ShopPurchaseResultEvent {
  ok: boolean;
  itemId: ShopItemId;
  reason?: string;
  creditsRemaining: number;
}

export interface PlayerState {
  id: string;
  name: string;
  color: string;
  position: Vec3;
  yaw: number;
  pitch: number;
  hp: number;
  isAlive: boolean;
  isReady: boolean;
  isHost: boolean;
  damageBoostRemainingMs: number;
  staminaBoostRemainingMs: number;
  inventory: PlayerInventory;
  meleeUpgradeLevel: number;
  equippedWeapon: WeaponId;
  ownsPistol: boolean;
  pistolAmmoInMag: number;
  pistolReserveAmmo: number;
  isReloading: boolean;
  stats: PlayerMatchStats;
}

export interface EnemyState {
  id: string;
  kind: EnemyKind;
  position: Vec3;
  yaw: number;
  hp: number;
  maxHp: number;
  targetPlayerId: string | null;
  isStunned: boolean;
}

export interface PickupState {
  id: string;
  position: Vec3;
  healAmount: number;
  consumed: boolean;
}

export type CrateRewardKind = 'credits' | 'medkit_and_credits' | 'bonus_boost';

export interface SupplyCrateState {
  id: string;
  position: Vec3;
  opened: boolean;
  rewardKind: CrateRewardKind;
  creditAmount: number;
}

export interface CrateOpenedEvent {
  crateId: string;
  playerId: string;
  playerName: string;
  rewardKind: CrateRewardKind;
  creditAmount: number;
  healAmount?: number;
  boostDurationMs?: number;
  playerHp: number;
  playerCredits: number;
}

export interface LevelBonusSummary {
  sceneId: SceneId;
  noDeathBonus: boolean;
  speedBonus: boolean;
  allCratesBonus: boolean;
  creditsAwarded: number;
}

export interface PlayerTickSync {
  id: string;
  hp: number;
  credits: number;
  cratesOpened: number;
  damageBoostRemainingMs: number;
  staminaBoostRemainingMs: number;
  medkits: number;
  meleeUpgradeLevel: number;
  equippedWeapon: WeaponId;
  ownsPistol: boolean;
  pistolAmmoInMag: number;
  pistolReserveAmmo: number;
  isReloading: boolean;
}

export type ObjectiveType = 'eliminate_enemies' | 'collect_items' | 'hold_zone';

export interface ObjectiveItemState {
  id: string;
  position: Vec3;
  collected: boolean;
}

export interface ObjectiveZoneBox {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export interface ObjectiveState {
  id: string;
  type: ObjectiveType;
  label: string;
  progress: number;
  target: number;
  completed: boolean;
  items?: ObjectiveItemState[];
  zone?: ObjectiveZoneBox;
  holdRatio?: number;
  isBeingHeld?: boolean;
}

export interface ObjectiveCompletedEvent {
  objectiveId: string;
  label: string;
}

export interface DifficultyScale {
  playerCount: number;
  hpMultiplier: number;
  damageMultiplier: number;
  extraRunners: number;
  label: string;
}

export interface RoomState {
  roomCode: string;
  sceneId: SceneId;
  phase: RoomPhase;
  hostId: string | null;
  players: PlayerState[];
  enemies: EnemyState[];
  pickups: PickupState[];
  crates: SupplyCrateState[];
  objectives: ObjectiveState[];
  portalUnlocked: boolean;
  elapsedMs: number | null;
  difficultyScale: DifficultyScale;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName: string;
}

export interface SetReadyPayload {
  ready: boolean;
}

export interface StartMatchPayload {
  startingScene?: SceneId;
}

export type JoinRoomAck =
  | {
      ok: true;
      playerId: string;
      room: RoomState;
    }
  | {
      ok: false;
      error: string;
    };

export interface PlayerTransformPayload {
  position: Vec3;
  yaw: number;
  pitch: number;
}

export interface PlayerAttackPayload {
  yaw: number;
  timestamp: number;
  attackType: AttackType;
}

export interface SwitchWeaponPayload {
  weapon: WeaponId;
}

export interface PlayerShootPayload {
  origin: Vec3;
  direction: Vec3;
}

export interface ShotFiredEvent {
  shooterId: string;
  origin: Vec3;
  hitPoint: Vec3;
  hitEnemyId: string | null;
  isHeadshot: boolean;
}

export interface PlayerMovedEvent {
  id: string;
  position: Vec3;
  yaw: number;
  pitch: number;
}

export interface SceneChangeEvent {
  sceneId: SceneId;
  triggeredBy: string;
  players: PlayerState[];
  enemies: EnemyState[];
  pickups: PickupState[];
  crates: SupplyCrateState[];
  objectives: ObjectiveState[];
  portalUnlocked: boolean;
  difficultyScale: DifficultyScale;
}

export interface WorldTickEvent {
  enemies: EnemyState[];
  objectives: ObjectiveState[];
  crates: SupplyCrateState[];
  playerSync: PlayerTickSync[];
  difficultyScale: DifficultyScale;
}

export interface PlayerDamagedEvent {
  playerId: string;
  hp: number;
  isAlive: boolean;
  damage: number;
  attackerId: string;
}

export interface PlayerRespawnedEvent {
  playerId: string;
  hp: number;
  position: Vec3;
}

export interface EnemyHitEvent {
  enemyId: string;
  attackerId: string;
  attackType: AttackType | 'pistol';
  hp: number;
  killed: boolean;
  position: Vec3;
  isHeadshot?: boolean;
  damage?: number;
}

export interface PortalUnlockedEvent {
  sceneId: SceneId;
  label: string;
}

export interface TeamWipeEvent {
  sceneId: SceneId;
  players: PlayerState[];
  enemies: EnemyState[];
  pickups: PickupState[];
  crates: SupplyCrateState[];
  objectives: ObjectiveState[];
  portalUnlocked: boolean;
  difficultyScale: DifficultyScale;
}

export interface PickupConsumedEvent {
  pickupId: string;
  playerId: string;
  playerName: string;
  playerHp: number;
  healAmount: number;
}

export interface RunCompletedEvent {
  sceneId: SceneId;
  elapsedMs: number;
  triggeredBy: string;
  players: PlayerState[];
}

export interface ClientToServerEvents {
  join_room: (payload: JoinRoomPayload, ack: (response: JoinRoomAck) => void) => void;
  set_ready: (payload: SetReadyPayload) => void;
  start_match: (payload?: StartMatchPayload) => void;
  leave_room: () => void;
  return_to_lobby: () => void;
  player_move: (payload: PlayerTransformPayload) => void;
  player_attack: (payload: PlayerAttackPayload) => void;
  restart_run: () => void;
  buy_shop_item: (payload: BuyShopItemPayload) => void;
  use_medkit: () => void;
  switch_weapon: (payload: SwitchWeaponPayload) => void;
  player_shoot: (payload: PlayerShootPayload) => void;
  reload_weapon: () => void;
}

export interface ServerToClientEvents {
  room_state_updated: (room: RoomState) => void;
  match_started: (room: RoomState) => void;
  player_joined: (player: PlayerState) => void;
  player_left: (playerId: string) => void;
  player_moved: (event: PlayerMovedEvent) => void;
  scene_changed: (event: SceneChangeEvent) => void;
  world_tick: (event: WorldTickEvent) => void;
  player_damaged: (event: PlayerDamagedEvent) => void;
  player_respawned: (event: PlayerRespawnedEvent) => void;
  enemy_hit: (event: EnemyHitEvent) => void;
  portal_unlocked: (event: PortalUnlockedEvent) => void;
  objective_completed: (event: ObjectiveCompletedEvent) => void;
  team_wipe: (event: TeamWipeEvent) => void;
  pickup_consumed: (event: PickupConsumedEvent) => void;
  crate_opened: (event: CrateOpenedEvent) => void;
  scene_bonus_awarded: (summary: LevelBonusSummary) => void;
  run_completed: (event: RunCompletedEvent) => void;
  shop_purchase_result: (event: ShopPurchaseResultEvent) => void;
  shot_fired: (event: ShotFiredEvent) => void;
}

export const MAX_PLAYERS_PER_ROOM = 4;

export function getCoopDifficultyScaling(playerCount: number): DifficultyScale {
  const count = Math.max(1, Math.min(MAX_PLAYERS_PER_ROOM, Math.floor(playerCount)));
  switch (count) {
    case 1:
      return {
        playerCount: 1,
        hpMultiplier: 1.0,
        damageMultiplier: 1.0,
        extraRunners: 0,
        label: 'Solo (1x)',
      };
    case 2:
      return {
        playerCount: 2,
        hpMultiplier: 1.15,
        damageMultiplier: 1.08,
        extraRunners: 1,
        label: 'Dúo (1.15x)',
      };
    case 3:
      return {
        playerCount: 3,
        hpMultiplier: 1.3,
        damageMultiplier: 1.15,
        extraRunners: 2,
        label: 'Trío (1.3x)',
      };
    default:
      return {
        playerCount: 4,
        hpMultiplier: 1.45,
        damageMultiplier: 1.22,
        extraRunners: 3,
        label: 'Escuadrón (1.45x)',
      };
  }
}

export const PLAYER_COLORS = [
  '#ef4444', // Rojo
  '#3b82f6', // Azul
  '#22c55e', // Verde
  '#f59e0b', // Ámbar
] as const;

export const PLAYER_RADIUS = 0.4;
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_EYE_HEIGHT = 1.6;
export const NETWORK_SEND_INTERVAL_MS = 50; // 20 Hz

// Constantes de combate y balance
export const MAX_PLAYER_HP = 100;
export const PLAYER_RESPAWN_MS = 5000;
export const PLAYER_ATTACK_ARC_COS = 0.35;

export const PLAYER_ATTACK_COOLDOWN_MS = 500;
export const PLAYER_ATTACK_RANGE = 2.8;
export const PLAYER_ATTACK_DAMAGE = 35;
export const ENEMY_KNOCKBACK_DIST = 2.6;
export const ENEMY_STUN_MS = 450;

export const PLAYER_KICK_COOLDOWN_MS = 2500;
export const PLAYER_KICK_RANGE = 3.1;
export const PLAYER_KICK_DAMAGE = 20;
export const PLAYER_KICK_KNOCKBACK_DIST = 5.5;
export const PLAYER_KICK_STUN_MS = 900;

export const PICKUP_HEAL_AMOUNT = 40;
export const PICKUP_RADIUS = 1.35;
export const OBJECTIVE_ITEM_PICKUP_RADIUS = 1.6;
export const HOLD_ZONE_DECAY_RATE = 0.25;

// Constantes de economía, cajas de suministros y bonificaciones
export const CREDITS_PER_RUNNER = 15;
export const CREDITS_PER_BRUTE = 40;
export const CREDITS_PER_OBJECTIVE = 30;
export const BONUS_NO_DEATH_CREDITS = 50;
export const BONUS_SPEED_CREDITS = 40;
export const BONUS_ALL_CRATES_CREDITS = 35;
export const CRATE_OPEN_RADIUS = 1.7;
export const BOOST_DURATION_MS = 12000;
export const BOOST_DAMAGE_MULTIPLIER = 1.25;

// Constantes de Tienda de Suministros e Inventario de Sesión
export const SHOP_MEDKIT_HEAL = 45;
export const SHOP_MEDKIT_MAX = 2;
export const SHOP_DAMAGE_TONIC_DURATION_MS = 20000;
export const SHOP_STAMINA_TONIC_DURATION_MS = 25000;
export const SHOP_MELEE_UPGRADE_MAX = 2;
export const SHOP_MELEE_UPGRADE_STEP = 0.1;

export const SHOP_ITEMS: Record<ShopItemId, ShopItemDefinition> = {
  medkit_pack: {
    id: 'medkit_pack',
    name: 'Botiquín portátil',
    description: 'Guarda 1 botiquín portátil (+45 HP con Q). Máx. 2.',
    cost: 40,
    maxStack: SHOP_MEDKIT_MAX,
  },
  damage_tonic: {
    id: 'damage_tonic',
    name: 'Tónico de daño',
    description: 'Activa +25% de daño cuerpo a cuerpo durante 20s.',
    cost: 55,
  },
  stamina_tonic: {
    id: 'stamina_tonic',
    name: 'Tónico de adrenalina',
    description: 'Adrenalina: stamina x1.5 (menor consumo y +50% regen) durante 25s.',
    cost: 45,
  },
  boots_upgrade: {
    id: 'boots_upgrade',
    name: 'Mejora melee',
    description: 'Mejora melee: +10% daño permanente en esta sesión. Máx. nivel 2.',
    cost: 120,
    maxStack: SHOP_MELEE_UPGRADE_MAX,
  },
  pistol: {
    id: 'pistol',
    name: 'Pistola Táctica',
    description: 'Desbloquea arma [2] hitscan (12/24 balas). Compra única en la sesión.',
    cost: 60,
    maxStack: 1,
  },
  ammo_pack: {
    id: 'ammo_pack',
    name: 'Caja de Munición (+24)',
    description: 'Añade +24 balas a la reserva de la Pistola (máx. 48).',
    cost: 35,
  },
};

// Constantes de resistencia (Stamina) y parkour avanzado
export const MAX_STAMINA = 100;
export const STAMINA_SPRINT_COST_PER_SEC = 24;
export const STAMINA_SLIDE_COST = 24;
export const STAMINA_VAULT_COST = 18;
export const STAMINA_KICK_COST = 22;
export const STAMINA_REGEN_DELAY_MS = 700;
export const STAMINA_REGEN_PER_SEC = 28;
export const STAMINA_MIN_RESUME = 20;

export interface EnemyKindStats {
  maxHp: number;
  radius: number;
  height: number;
  speed: number;
  attackRange: number;
  attackDamage: number;
  attackCooldownMs: number;
  lightKnockbackScale: number;
  kickKnockbackScale: number;
}

export const ENEMY_STATS: Record<EnemyKind, EnemyKindStats> = {
  runner: {
    maxHp: 100,
    radius: 0.45,
    height: 1.8,
    speed: 3.6,
    attackRange: 1.6,
    attackDamage: 20,
    attackCooldownMs: 1100,
    lightKnockbackScale: 1.0,
    kickKnockbackScale: 1.0,
  },
  brute: {
    maxHp: 220,
    radius: 0.68,
    height: 2.35,
    speed: 2.35,
    attackRange: 2.05,
    attackDamage: 34,
    attackCooldownMs: 1450,
    lightKnockbackScale: 0.3,
    kickKnockbackScale: 0.85,
  },
};

export const SERVER_TICK_MS = 100; // 10 Hz
