import {
  PICKUP_HEAL_AMOUNT,
  type CrateRewardKind,
  type EnemyKind,
  type ObjectiveType,
  type ObjectiveZoneBox,
  type SceneId,
  type Vec3,
} from './types.js';

export interface AABBBox {
  id: string;
  /** Center X */
  x: number;
  /** Center Y */
  y: number;
  /** Center Z */
  z: number;
  /** Full width (X) */
  w: number;
  /** Full height (Y) */
  h: number;
  /** Full depth (Z) */
  d: number;
  color: string;
}

export interface TriggerZone {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  /** null indica extracción final (Victoria) */
  targetScene: SceneId | null;
  label: string;
  color: string;
}

export interface EnemySpawnDef {
  position: Vec3;
  kind: EnemyKind;
}

export interface PickupSpawnDef {
  position: Vec3;
  healAmount: number;
}

export interface SupplyCrateSpawnDef {
  position: Vec3;
  rewardKind: CrateRewardKind;
  creditAmount: number;
}

export interface ObjectiveDefinition {
  id: string;
  type: ObjectiveType;
  label: string;
  requiredCount?: number;
  itemPositions?: Vec3[];
  zone?: ObjectiveZoneBox;
  holdDurationMs?: number;
}

export interface LevelBounds {
  halfX: number;
  halfZ: number;
}

export interface LevelDefinition {
  id: SceneId;
  name: string;
  subtitle: string;
  skyColor: string;
  fogColor: string;
  fogNear?: number;
  fogFar?: number;
  floorColor: string;
  bounds: LevelBounds;
  parTimeSec: number;
  spawnPoints: Vec3[];
  enemySpawns: EnemySpawnDef[];
  pickupSpawns: PickupSpawnDef[];
  supplyCrates: SupplyCrateSpawnDef[];
  objectives: ObjectiveDefinition[];
  blocks: AABBBox[];
  trigger: TriggerZone;
}

export const LEVELS: Record<SceneId, LevelDefinition> = {
  scene_1: {
    id: 'scene_1',
    name: 'Escenario 1: Patio Vertical',
    subtitle: 'Elimina a los 5 corredores usando las rutas laterales y cruza el portal verde',
    skyColor: '#8fa3b8',
    fogColor: '#8fa3b8',
    fogNear: 24,
    fogFar: 95,
    floorColor: '#4b5563',
    bounds: { halfX: 17.2, halfZ: 17.2 },
    parTimeSec: 75,
    spawnPoints: [
      { x: -3, y: 3.2, z: 13 },
      { x: -1, y: 3.2, z: 13 },
      { x: 1, y: 3.2, z: 13 },
      { x: 3, y: 3.2, z: 13 },
    ],
    enemySpawns: [
      { position: { x: -11, y: 0, z: 4.5 }, kind: 'runner' },
      { position: { x: 1.5, y: 0, z: 3 }, kind: 'runner' },
      { position: { x: 14.5, y: 0, z: 2.5 }, kind: 'runner' },
      { position: { x: -6, y: 0, z: -15 }, kind: 'runner' },
      { position: { x: 7, y: 0, z: -14.5 }, kind: 'runner' },
    ],
    pickupSpawns: [
      { position: { x: -11, y: 2.1, z: -3.5 }, healAmount: PICKUP_HEAL_AMOUNT },
      { position: { x: 11, y: 1.1, z: -2.5 }, healAmount: PICKUP_HEAL_AMOUNT },
    ],
    supplyCrates: [
      { position: { x: -6.5, y: 2.2, z: -9.5 }, rewardKind: 'credits', creditAmount: 35 },
      { position: { x: 4.5, y: 2.2, z: -3.5 }, rewardKind: 'bonus_boost', creditAmount: 30 },
    ],
    objectives: [
      {
        id: 's1-elim',
        type: 'eliminate_enemies',
        label: 'Elimina a los 5 infectados',
        requiredCount: 5,
      },
    ],
    blocks: [
      // Suelo principal (tope en y = 0)
      { id: 's1-floor', x: 0, y: -0.5, z: 0, w: 36, h: 1, d: 36, color: '#4b5563' },

      // Plataforma segura de spawn elevada (tope y = 3.2)
      { id: 's1-spawn-pad', x: 0, y: 1.6, z: 13, w: 10, h: 3.2, d: 5, color: '#334155' },

      // Ruta izquierda: escalón auto-climb -> torre lateral -> puente oeste
      { id: 's1-step-1', x: -4.5, y: 0.55, z: 3, w: 5, h: 1.1, d: 5, color: '#6b7280' },
      { id: 's1-side-tower', x: -11, y: 1.05, z: -3.5, w: 4.5, h: 2.1, d: 6, color: '#64748b' },
      { id: 's1-west-bridge', x: -6.5, y: 1.1, z: -9.5, w: 4.5, h: 2.2, d: 4, color: '#7c8594' },

      // Ruta derecha: cobertura vaultable -> pasarela este -> plataforma intermedia
      { id: 's1-cover', x: 9.5, y: 0.55, z: 4.5, w: 4.5, h: 1.1, d: 2.2, color: '#52525b' },
      { id: 's1-east-walkway', x: 11, y: 0.55, z: -2.5, w: 4.5, h: 1.1, d: 7, color: '#64748b' },
      { id: 's1-step-2', x: 4.5, y: 1.1, z: -3.5, w: 5, h: 2.2, d: 5, color: '#7c8594' },

      // Azotea final elevada con el portal (tope y = 3.2)
      { id: 's1-rooftop', x: 0, y: 1.6, z: -10.5, w: 8, h: 3.2, d: 6, color: '#9ca3af' },
    ],
    trigger: {
      x: 0,
      y: 4.4,
      z: -10.5,
      w: 3.2,
      h: 2.4,
      d: 3.2,
      targetScene: 'scene_2',
      label: 'Portal -> Azoteas al Atardecer',
      color: '#10b981',
    },
  },

  scene_2: {
    id: 'scene_2',
    name: 'Escenario 2: Azoteas al Atardecer',
    subtitle: 'Recoge las 3 baterías en las plataformas elevadas y repele al Brute con la Patada',
    skyColor: '#3b2d4a',
    fogColor: '#3b2d4a',
    fogNear: 26,
    fogFar: 105,
    floorColor: '#374151',
    bounds: { halfX: 21.2, halfZ: 19.2 },
    parTimeSec: 110,
    spawnPoints: [
      { x: -3, y: 3.4, z: 15 },
      { x: -1, y: 3.4, z: 15 },
      { x: 1, y: 3.4, z: 15 },
      { x: 3, y: 3.4, z: 15 },
    ],
    enemySpawns: [
      { position: { x: -6.5, y: 0, z: 2.5 }, kind: 'runner' },
      { position: { x: 6.5, y: 0, z: 2.5 }, kind: 'runner' },
      { position: { x: -18, y: 0, z: -2 }, kind: 'runner' },
      { position: { x: 18, y: 0, z: -2 }, kind: 'runner' },
      { position: { x: 0, y: 0, z: -17.5 }, kind: 'runner' },
      { position: { x: 0, y: 0, z: -6.5 }, kind: 'brute' },
    ],
    pickupSpawns: [
      { position: { x: -11, y: 1.1, z: 6.5 }, healAmount: PICKUP_HEAL_AMOUNT },
      { position: { x: 13, y: 2.2, z: -1.5 }, healAmount: PICKUP_HEAL_AMOUNT },
    ],
    supplyCrates: [
      { position: { x: -9, y: 3.3, z: -9 }, rewardKind: 'medkit_and_credits', creditAmount: 35 },
      { position: { x: 11, y: 1.1, z: 6.5 }, rewardKind: 'bonus_boost', creditAmount: 35 },
    ],
    objectives: [
      {
        id: 's2-elim',
        type: 'eliminate_enemies',
        label: 'Elimina a los 6 infectados',
        requiredCount: 6,
      },
      {
        id: 's2-batteries',
        type: 'collect_items',
        label: 'Recoge las 3 baterías',
        requiredCount: 3,
        itemPositions: [
          { x: -13, y: 2.2, z: -1.5 },
          { x: 0, y: 2.2, z: -1 },
          { x: 9, y: 3.3, z: -8.5 },
        ],
      },
    ],
    blocks: [
      // Suelo principal (tope en y = 0)
      { id: 's2-floor', x: 0, y: -0.5, z: 0, w: 44, h: 1, d: 40, color: '#374151' },

      // Plataforma segura de spawn elevada (tope y = 3.4)
      { id: 's2-spawn-pad', x: 0, y: 1.7, z: 15, w: 10, h: 3.4, d: 5, color: '#4c3b63' },

      // Ruta izquierda: escalón -> torre izquierda (batería 1) -> plataforma alta oeste
      { id: 's2-left-step', x: -11, y: 0.55, z: 6.5, w: 5, h: 1.1, d: 4.5, color: '#6d597a' },
      { id: 's2-left-tower', x: -13, y: 1.1, z: -1.5, w: 5.5, h: 2.2, d: 6, color: '#846a94' },
      { id: 's2-left-high', x: -9, y: 1.65, z: -9, w: 5, h: 3.3, d: 5, color: '#9c7fb0' },

      // Ruta central: escalón -> puente central (batería 2)
      { id: 's2-center-step', x: 0, y: 0.55, z: 5.5, w: 5, h: 1.1, d: 4, color: '#6d597a' },
      { id: 's2-bridge', x: 0, y: 1.1, z: -1, w: 6.5, h: 2.2, d: 5, color: '#846a94' },

      // Ruta derecha: escalón -> plataforma este -> torre alta derecha (batería 3)
      { id: 's2-right-step', x: 11, y: 0.55, z: 6.5, w: 5, h: 1.1, d: 4.5, color: '#6d597a' },
      { id: 's2-right-mid', x: 13, y: 1.1, z: -1.5, w: 5.5, h: 2.2, d: 6, color: '#846a94' },
      { id: 's2-pad-2', x: 9, y: 1.65, z: -8.5, w: 5.5, h: 3.3, d: 5.5, color: '#9c7fb0' },

      // Azotea final con portal hacia Escenario 3 (tope y = 4.2)
      { id: 's2-final-roof', x: 0, y: 2.1, z: -13, w: 8.5, h: 4.2, d: 6, color: '#b594c9' },
    ],
    trigger: {
      x: 0,
      y: 5.4,
      z: -13,
      w: 3.2,
      h: 2.4,
      d: 3.2,
      targetScene: 'scene_3',
      label: 'Portal -> Torre de Extracción',
      color: '#f59e0b',
    },
  },

  scene_3: {
    id: 'scene_3',
    name: 'Escenario 3: Torre de Extracción',
    subtitle: 'Rodea la torre por ambos flancos, asegura la plataforma central y avanza al estacionamiento',
    skyColor: '#1e293b',
    fogColor: '#1e293b',
    fogNear: 28,
    fogFar: 115,
    floorColor: '#334155',
    bounds: { halfX: 22.2, halfZ: 22.2 },
    parTimeSec: 130,
    spawnPoints: [
      { x: -3, y: 3.6, z: 18 },
      { x: -1, y: 3.6, z: 18 },
      { x: 1, y: 3.6, z: 18 },
      { x: 3, y: 3.6, z: 18 },
    ],
    enemySpawns: [
      { position: { x: -16, y: 0, z: 7 }, kind: 'runner' },
      { position: { x: 16, y: 0, z: 7 }, kind: 'runner' },
      { position: { x: 0, y: 0, z: 7 }, kind: 'runner' },
      { position: { x: -16, y: 0, z: -10 }, kind: 'runner' },
      { position: { x: 16, y: 0, z: -10 }, kind: 'runner' },
      { position: { x: -6, y: 0, z: -16 }, kind: 'brute' },
      { position: { x: 6, y: 0, z: -16 }, kind: 'brute' },
    ],
    pickupSpawns: [
      { position: { x: -12, y: 2.2, z: -1 }, healAmount: PICKUP_HEAL_AMOUNT },
      { position: { x: 12, y: 2.2, z: -1 }, healAmount: PICKUP_HEAL_AMOUNT },
    ],
    supplyCrates: [
      { position: { x: -8.5, y: 3.3, z: -8.5 }, rewardKind: 'credits', creditAmount: 40 },
      { position: { x: 8.5, y: 3.3, z: -8.5 }, rewardKind: 'medkit_and_credits', creditAmount: 35 },
      { position: { x: 0, y: 4.2, z: -9.5 }, rewardKind: 'bonus_boost', creditAmount: 40 },
    ],
    objectives: [
      {
        id: 's3-elim',
        type: 'eliminate_enemies',
        label: 'Elimina a los 7 infectados',
        requiredCount: 7,
      },
      {
        id: 's3-hold',
        type: 'hold_zone',
        label: 'Asegura la plataforma central',
        holdDurationMs: 8000,
        zone: { x: 0, y: 4.2, z: -2, w: 5.6, h: 2.4, d: 4.6 },
      },
    ],
    blocks: [
      // Suelo principal (tope en y = 0)
      { id: 's3-floor', x: 0, y: -0.5, z: 0, w: 46, h: 1, d: 46, color: '#334155' },

      // Plataforma segura de spawn elevada (tope y = 3.6)
      { id: 's3-spawn-pad', x: 0, y: 1.8, z: 18, w: 10, h: 3.6, d: 5, color: '#1e3a5f' },

      // Ruta envolvente oeste (1.1 -> 2.2 -> 3.3)
      { id: 's3-west-1', x: -8, y: 0.55, z: 7, w: 5.5, h: 1.1, d: 5, color: '#475569' },
      { id: 's3-west-2', x: -12, y: 1.1, z: -1, w: 5.5, h: 2.2, d: 6, color: '#64748b' },
      { id: 's3-west-3', x: -8.5, y: 1.65, z: -8.5, w: 5, h: 3.3, d: 5, color: '#7c8ea6' },

      // Ruta envolvente este (1.1 -> 2.2 -> 3.3)
      { id: 's3-east-1', x: 8, y: 0.55, z: 7, w: 5.5, h: 1.1, d: 5, color: '#475569' },
      { id: 's3-east-2', x: 12, y: 1.1, z: -1, w: 5.5, h: 2.2, d: 6, color: '#64748b' },
      { id: 's3-east-3', x: 8.5, y: 1.65, z: -8.5, w: 5, h: 3.3, d: 5, color: '#7c8ea6' },

      // Plataforma central de control (tope y = 3.0)
      { id: 's3-central', x: 0, y: 1.5, z: -2, w: 7, h: 3.0, d: 6, color: '#64748b' },

      // Ascenso norte y cima de la torre (4.2 -> 5.2)
      { id: 's3-north-step', x: 0, y: 2.1, z: -9.5, w: 6, h: 4.2, d: 4.5, color: '#94a3b8' },
      { id: 's3-summit', x: 0, y: 2.6, z: -16, w: 8, h: 5.2, d: 6, color: '#cbd5e1' },
    ],
    trigger: {
      x: 0,
      y: 6.4,
      z: -16,
      w: 3.4,
      h: 2.4,
      d: 3.4,
      targetScene: 'scene_4',
      label: 'Portal -> Estacionamiento',
      color: '#a855f7',
    },
  },

  scene_4: {
    id: 'scene_4',
    name: 'Escenario 4: Estacionamiento Subterráneo',
    subtitle: 'Recupera los 3 fusibles entre las columnas y abre la compuerta hacia el puente',
    skyColor: '#1a2230',
    fogColor: '#1a2230',
    fogNear: 18,
    fogFar: 82,
    floorColor: '#27303f',
    bounds: { halfX: 25.2, halfZ: 20.2 },
    parTimeSec: 160,
    spawnPoints: [
      { x: -3, y: 3.2, z: 16.5 },
      { x: -1, y: 3.2, z: 16.5 },
      { x: 1, y: 3.2, z: 16.5 },
      { x: 3, y: 3.2, z: 16.5 },
    ],
    enemySpawns: [
      { position: { x: -20, y: 0, z: 3 }, kind: 'runner' },
      { position: { x: 20, y: 0, z: 3 }, kind: 'runner' },
      { position: { x: -6.5, y: 0, z: 0 }, kind: 'runner' },
      { position: { x: 6.5, y: 0, z: 0 }, kind: 'runner' },
      { position: { x: -19, y: 0, z: -12 }, kind: 'runner' },
      { position: { x: 19, y: 0, z: -12 }, kind: 'runner' },
      { position: { x: -11, y: 0, z: -14 }, kind: 'brute' },
      { position: { x: 11, y: 0, z: -14 }, kind: 'brute' },
    ],
    pickupSpawns: [
      { position: { x: -12, y: 1.1, z: 4 }, healAmount: PICKUP_HEAL_AMOUNT },
      { position: { x: 12, y: 1.1, z: 4 }, healAmount: PICKUP_HEAL_AMOUNT },
      { position: { x: 0, y: 1.1, z: 2.5 }, healAmount: PICKUP_HEAL_AMOUNT },
    ],
    supplyCrates: [
      { position: { x: -20.5, y: 0, z: -8 }, rewardKind: 'credits', creditAmount: 45 },
      { position: { x: -6.5, y: 1.1, z: -11 }, rewardKind: 'medkit_and_credits', creditAmount: 40 },
      { position: { x: 6.5, y: 1.1, z: -11 }, rewardKind: 'bonus_boost', creditAmount: 45 },
    ],
    objectives: [
      {
        id: 's4-elim',
        type: 'eliminate_enemies',
        label: 'Elimina a los 8 infectados',
        requiredCount: 8,
      },
      {
        id: 's4-fuses',
        type: 'collect_items',
        label: 'Recoge los 3 fusibles',
        requiredCount: 3,
        itemPositions: [
          { x: -12, y: 2.2, z: -2.5 },
          { x: 0, y: 2.2, z: -3.5 },
          { x: 12, y: 2.2, z: -2.5 },
        ],
      },
      {
        id: 's4-hold',
        type: 'hold_zone',
        label: 'Abre la compuerta de salida',
        holdDurationMs: 6000,
        zone: { x: 0, y: 3.4, z: -13.5, w: 5.2, h: 2.4, d: 3.6 },
      },
    ],
    blocks: [
      // Suelo industrial principal (tope y = 0)
      { id: 's4-floor', x: 0, y: -0.5, z: 0, w: 52, h: 1, d: 42, color: '#27303f' },

      // Plataforma segura de spawn elevada (tope y = 3.2)
      { id: 's4-spawn-pad', x: 0, y: 1.6, z: 16.5, w: 10, h: 3.2, d: 5, color: '#1e293b' },

      // Columnas estructurales de concreto
      { id: 's4-col-nw', x: -16, y: 3, z: -8, w: 2.2, h: 6, d: 2.2, color: '#475569' },
      { id: 's4-col-sw', x: -16, y: 3, z: 7, w: 2.2, h: 6, d: 2.2, color: '#475569' },
      { id: 's4-col-ne', x: 16, y: 3, z: -8, w: 2.2, h: 6, d: 2.2, color: '#475569' },
      { id: 's4-col-se', x: 16, y: 3, z: 7, w: 2.2, h: 6, d: 2.2, color: '#475569' },

      // Barreras bajas vaultables para carril de deslizamiento
      { id: 's4-barrier-w', x: -5.5, y: 0.55, z: 6.5, w: 4, h: 1.1, d: 1.8, color: '#64748b' },
      { id: 's4-barrier-e', x: 5.5, y: 0.55, z: 6.5, w: 4, h: 1.1, d: 1.8, color: '#64748b' },

      // Rampa/plataforma de servicio oeste (fusible 1)
      { id: 's4-west-step', x: -12, y: 0.55, z: 4, w: 4.5, h: 1.1, d: 4.5, color: '#3b4a61' },
      { id: 's4-west-deck', x: -12, y: 1.1, z: -2.5, w: 5, h: 2.2, d: 6, color: '#4b5e7a' },

      // Plataforma central de servicio (fusible 2)
      { id: 's4-center-step', x: 0, y: 0.55, z: 2.5, w: 5, h: 1.1, d: 4, color: '#3b4a61' },
      { id: 's4-center-deck', x: 0, y: 1.1, z: -3.5, w: 6, h: 2.2, d: 5, color: '#4b5e7a' },

      // Rampa/plataforma de servicio este (fusible 3)
      { id: 's4-east-step', x: 12, y: 0.55, z: 4, w: 4.5, h: 1.1, d: 4.5, color: '#3b4a61' },
      { id: 's4-east-deck', x: 12, y: 1.1, z: -2.5, w: 5, h: 2.2, d: 6, color: '#4b5e7a' },

      // Acceso y plataforma de compuerta de salida (tope y = 2.2)
      { id: 's4-gate-step-w', x: -6.5, y: 0.55, z: -11, w: 4, h: 1.1, d: 4, color: '#475569' },
      { id: 's4-gate-step-e', x: 6.5, y: 0.55, z: -11, w: 4, h: 1.1, d: 4, color: '#475569' },
      { id: 's4-exit-gate', x: 0, y: 1.1, z: -14.5, w: 11, h: 2.2, d: 6.5, color: '#64748b' },
    ],
    trigger: {
      x: 0,
      y: 3.4,
      z: -16.5,
      w: 3.2,
      h: 2.4,
      d: 2.6,
      targetScene: 'scene_5',
      label: 'Portal -> Puente de Evacuación',
      color: '#38bdf8',
    },
  },

  scene_5: {
    id: 'scene_5',
    name: 'Escenario 5: Puente de Evacuación',
    subtitle: 'Cruza el puente entre vehículos y pasarelas, activa las 2 balizas y defiende el helipuerto',
    skyColor: '#2c2538',
    fogColor: '#2c2538',
    fogNear: 28,
    fogFar: 120,
    floorColor: '#374151',
    bounds: { halfX: 16.2, halfZ: 33.2 },
    parTimeSec: 190,
    spawnPoints: [
      { x: -3, y: 3.4, z: 28.5 },
      { x: -1, y: 3.4, z: 28.5 },
      { x: 1, y: 3.4, z: 28.5 },
      { x: 3, y: 3.4, z: 28.5 },
    ],
    enemySpawns: [
      { position: { x: 2.5, y: 0, z: 16.5 }, kind: 'runner' },
      { position: { x: -8.5, y: 0, z: 11 }, kind: 'runner' },
      { position: { x: 8.5, y: 0, z: 3 }, kind: 'runner' },
      { position: { x: -8.5, y: 0, z: -3 }, kind: 'runner' },
      { position: { x: 0, y: 0, z: -9 }, kind: 'runner' },
      { position: { x: 8.5, y: 0, z: -15 }, kind: 'runner' },
      { position: { x: -9.5, y: 0, z: -23 }, kind: 'runner' },
      { position: { x: 1.5, y: 0, z: 5 }, kind: 'brute' },
      { position: { x: -1, y: 0, z: -5.5 }, kind: 'brute' },
      { position: { x: 9.5, y: 0, z: -23 }, kind: 'brute' },
    ],
    pickupSpawns: [
      { position: { x: -4.5, y: 1.1, z: 16 }, healAmount: PICKUP_HEAL_AMOUNT },
      { position: { x: 13, y: 2.2, z: 6 }, healAmount: PICKUP_HEAL_AMOUNT },
      { position: { x: -4, y: 1.2, z: -14.5 }, healAmount: PICKUP_HEAL_AMOUNT },
    ],
    supplyCrates: [
      { position: { x: 5, y: 1.1, z: 10 }, rewardKind: 'credits', creditAmount: 50 },
      { position: { x: -13, y: 2.2, z: -12 }, rewardKind: 'medkit_and_credits', creditAmount: 45 },
      { position: { x: -3.5, y: 1.2, z: 0 }, rewardKind: 'bonus_boost', creditAmount: 50 },
    ],
    objectives: [
      {
        id: 's5-elim',
        type: 'eliminate_enemies',
        label: 'Elimina a los 10 infectados',
        requiredCount: 10,
      },
      {
        id: 's5-beacons',
        type: 'collect_items',
        label: 'Activa las 2 balizas de evacuación',
        requiredCount: 2,
        itemPositions: [
          { x: -13, y: 2.2, z: 4 },
          { x: 13, y: 2.2, z: -10 },
        ],
      },
      {
        id: 's5-hold',
        type: 'hold_zone',
        label: 'Defiende el helipuerto de extracción',
        holdDurationMs: 10000,
        zone: { x: 0, y: 3.4, z: -24, w: 6.4, h: 2.4, d: 4.4 },
      },
    ],
    blocks: [
      // Calzada larga del puente (tope y = 0, de z = +34 a -34)
      { id: 's5-floor', x: 0, y: -0.5, z: 0, w: 34, h: 1, d: 68, color: '#374151' },

      // Plataforma segura de spawn elevada (tope y = 3.4)
      { id: 's5-spawn-pad', x: 0, y: 1.7, z: 28.5, w: 10, h: 3.4, d: 5, color: '#3f3454' },

      // Vehículos y contenedores bajos (h = 1.1-1.2m) para vault y carriles de slide
      { id: 's5-car-1', x: -4.5, y: 0.55, z: 16, w: 3.6, h: 1.1, d: 5.5, color: '#6b7280' },
      { id: 's5-car-2', x: 5, y: 0.55, z: 10, w: 3.6, h: 1.1, d: 5.5, color: '#78716c' },
      { id: 's5-container-1', x: -3.5, y: 0.6, z: 0, w: 4, h: 1.2, d: 6.5, color: '#b45309' },
      { id: 's5-car-3', x: 4.5, y: 0.55, z: -7, w: 3.6, h: 1.1, d: 5.5, color: '#6b7280' },
      { id: 's5-container-2', x: -4, y: 0.6, z: -14.5, w: 4.2, h: 1.2, d: 5, color: '#0f766e' },

      // Pasarela lateral oeste elevada (ruta alta 1, baliza 1)
      { id: 's5-catwalk-w-step', x: -13, y: 0.55, z: 18, w: 4, h: 1.1, d: 5, color: '#4b5563' },
      { id: 's5-catwalk-w-1', x: -13, y: 1.1, z: 6, w: 4, h: 2.2, d: 16, color: '#64748b' },
      { id: 's5-catwalk-w-2', x: -13, y: 1.1, z: -11.5, w: 4, h: 2.2, d: 15, color: '#64748b' },

      // Pasarela lateral este elevada (ruta alta 2, baliza 2)
      { id: 's5-catwalk-e-step', x: 13, y: 0.55, z: 18, w: 4, h: 1.1, d: 5, color: '#4b5563' },
      { id: 's5-catwalk-e-1', x: 13, y: 1.1, z: 6, w: 4, h: 2.2, d: 16, color: '#64748b' },
      { id: 's5-catwalk-e-2', x: 13, y: 1.1, z: -11.5, w: 4, h: 2.2, d: 15, color: '#64748b' },

      // Acceso y helipuerto final de extracción (tope y = 2.2)
      { id: 's5-heli-step', x: 0, y: 0.55, z: -19.5, w: 9, h: 1.1, d: 3.5, color: '#475569' },
      { id: 's5-helipad', x: 0, y: 1.1, z: -26, w: 14, h: 2.2, d: 10, color: '#94a3b8' },
    ],
    trigger: {
      x: 0,
      y: 3.4,
      z: -28.5,
      w: 3.6,
      h: 2.4,
      d: 3.2,
      targetScene: null,
      label: 'Extracción Final',
      color: '#38bdf8',
    },
  },
};

export function isPointInAABB(
  point: Vec3,
  box: { x: number; y: number; z: number; w: number; h: number; d: number },
  horizontalMargin = 0,
  verticalHeight = 0
): boolean {
  const halfW = box.w / 2 + horizontalMargin;
  const halfD = box.d / 2 + horizontalMargin;
  const minY = box.y - box.h / 2;
  const maxY = box.y + box.h / 2;

  const playerMinY = point.y;
  const playerMaxY = point.y + verticalHeight;

  return (
    point.x >= box.x - halfW &&
    point.x <= box.x + halfW &&
    point.z >= box.z - halfD &&
    point.z <= box.z + halfD &&
    playerMaxY >= minY &&
    playerMinY <= maxY
  );
}
