import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import {
  ENEMY_STATS,
  LEVELS,
  MAX_STAMINA,
  NETWORK_SEND_INTERVAL_MS,
  PLAYER_ATTACK_COOLDOWN_MS,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_KICK_COOLDOWN_MS,
  PLAYER_RADIUS,
  STAMINA_KICK_COST,
  WEAPON_STATS,
  isFirearm,
  type AttackType,
  type EnemyKind,
  type EnemyState,
  type FirearmId,
  type LevelDefinition,
  type ObjectiveItemState,
  type ObjectiveState,
  type ObjectiveZoneBox,
  type PickupState,
  type PlayerAttackPayload,
  type PlayerMovedEvent,
  type PlayerShootPayload,
  type PlayerState,
  type PlayerTransformPayload,
  type SceneId,
  type ShotHitInfo,
  type SupplyCrateState,
  type Vec3,
  type WeaponId,
} from '@tld/shared';
import {
  consumeBodyStamina,
  createInitialBodyState,
  stepPlayerPhysics,
  type PlayerBodyState,
} from './physics.js';
import type { UserSettings } from './userSettings.js';

interface RemotePlayerVisual {
  group: THREE.Group;
  targetPos: THREE.Vector3;
  targetYaw: number;
}

interface EnemyVisual {
  kind: EnemyKind;
  baseColor: THREE.Color;
  group: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  hpBarFill: THREE.Mesh;
  barWidth: number;
  targetPos: THREE.Vector3;
  targetYaw: number;
  hitFlashUntil: number;
}

interface PickupVisual {
  group: THREE.Group;
  baseY: number;
}

interface CrateVisual {
  group: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  lidMesh: THREE.Mesh;
  lidMaterial: THREE.MeshStandardMaterial;
  stripeMaterial: THREE.MeshStandardMaterial;
  beamMesh: THREE.Mesh;
  opened: boolean;
}

interface ObjectiveItemVisual {
  group: THREE.Group;
  meshGroup: THREE.Group;
  baseY: number;
  phase: number;
}

interface ObjectiveZoneVisual {
  group: THREE.Group;
  boxMaterial: THREE.MeshStandardMaterial;
  ringMaterial: THREE.MeshStandardMaterial;
  beamMesh: THREE.Mesh;
  beamMaterial: THREE.MeshBasicMaterial;
  isBeingHeld: boolean;
  completed: boolean;
}

interface FloatingText {
  sprite: THREE.Sprite;
  createdAt: number;
  durationMs: number;
  startY: number;
}

interface ShotTracer {
  line: THREE.Line;
  createdAt: number;
  durationMs: number;
}

export interface GameEngineCallbacks {
  onLocalTransform: (payload: PlayerTransformPayload) => void;
  onLocalAttack: (payload: PlayerAttackPayload) => void;
  onLocalShoot: (payload: PlayerShootPayload) => void;
  onWheelWeaponCycle: (direction: 1 | -1) => void;
  onEmptyTrigger: () => void;
  onJumpOrMantle: (isMantle: boolean) => void;
  onSlide: () => void;
  onVault: () => void;
  onStaminaChange: (stamina: number, exhausted: boolean) => void;
  onNearClimbableLedge: () => void;
  onPointerLockChange: (locked: boolean) => void;
  onFpsSample?: (fps: number) => void;
}

const RUNNER_BASE_COLOR = new THREE.Color('#7f1d1d');
const BRUTE_BASE_COLOR = new THREE.Color('#312e81');
const ENEMY_HIT_FLASH_COLOR = new THREE.Color('#ffffff');
const ENEMY_HIT_EMISSIVE = new THREE.Color('#fb923c');
const BLACK_COLOR = new THREE.Color('#000000');
const ENEMY_STUN_COLOR = new THREE.Color('#b45309');
const PORTAL_LOCKED_COLOR = new THREE.Color('#991b1b');
const ZONE_IDLE_COLOR = new THREE.Color('#38bdf8');
const ZONE_HELD_COLOR = new THREE.Color('#4ade80');
const ZONE_COMPLETED_COLOR = new THREE.Color('#10b981');
const CRATE_OPENED_COLOR = new THREE.Color('#475569');
const CRATE_OPENED_LID_COLOR = new THREE.Color('#334155');
const BASE_FOV = 75;

function createConcreteTexture(baseHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 420; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function createTagTexture(text: string, accentColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.beginPath();
    ctx.roundRect(8, 10, 304, 52, 12);
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 26), 160, 36);
  }

  return new THREE.CanvasTexture(canvas);
}

function createNameTagSprite(name: string, accentColor: string): THREE.Sprite {
  const texture = createTagTexture(name, accentColor);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.8, 0.42, 1);
  sprite.position.set(0, PLAYER_HEIGHT + 0.35, 0);
  return sprite;
}

function createFloatingDamageSprite(text: string, isKill: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.font = isKill
      ? '900 38px system-ui, -apple-system, sans-serif'
      : '800 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(9, 9, 11, 0.92)';
    ctx.strokeText(text, 96, 36);
    ctx.fillStyle = isKill ? '#f87171' : '#fef08a';
    ctx.fillText(text, 96, 36);
  }

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(isKill ? 1.55 : 1.25, isKill ? 0.58 : 0.48, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function createRemoteCapsule(player: PlayerState): THREE.Group {
  const group = new THREE.Group();

  const capsuleGeo = new THREE.CapsuleGeometry(PLAYER_RADIUS * 0.88, 1.0, 8, 16);
  const capsuleMat = new THREE.MeshStandardMaterial({
    color: player.color,
    roughness: 0.45,
    metalness: 0.1,
  });
  const bodyMesh = new THREE.Mesh(capsuleGeo, capsuleMat);
  bodyMesh.position.y = PLAYER_HEIGHT / 2;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const visorGeo = new THREE.BoxGeometry(0.42, 0.16, 0.14);
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.2,
    metalness: 0.6,
  });
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.position.set(0, PLAYER_EYE_HEIGHT - 0.12, -PLAYER_RADIUS * 0.85);
  group.add(visorMesh);

  const label = createNameTagSprite(player.name, player.color);
  group.add(label);

  group.position.set(player.position.x, player.position.y, player.position.z);
  group.rotation.y = player.yaw;

  return group;
}

function createEnemyVisual(enemy: EnemyState): EnemyVisual {
  const group = new THREE.Group();
  const stats = ENEMY_STATS[enemy.kind];
  const isBrute = enemy.kind === 'brute';

  const baseColor = isBrute ? BRUTE_BASE_COLOR.clone() : RUNNER_BASE_COLOR.clone();
  const capsuleRadius = stats.radius * 0.88;
  const cylinderLen = Math.max(0.5, stats.height - capsuleRadius * 2);

  const bodyGeo = new THREE.CapsuleGeometry(capsuleRadius, cylinderLen, 8, 16);
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: baseColor.clone(),
    roughness: isBrute ? 0.55 : 0.7,
    metalness: isBrute ? 0.25 : 0.08,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial);
  bodyMesh.position.y = stats.height / 2;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Hombros blindados simples para silueta inconfundible del Brute
  if (isBrute) {
    const shoulderGeo = new THREE.BoxGeometry(stats.radius * 2.1, 0.34, stats.radius * 1.15);
    const shoulderMat = new THREE.MeshStandardMaterial({
      color: '#1e1b4b',
      roughness: 0.5,
      metalness: 0.4,
    });
    const shoulders = new THREE.Mesh(shoulderGeo, shoulderMat);
    shoulders.position.set(0, stats.height * 0.72, 0);
    shoulders.castShadow = true;
    group.add(shoulders);
  }

  // Ojos brillantes (amarillos para runner, rojos intensos para brute)
  const eyeGeo = new THREE.BoxGeometry(isBrute ? 0.16 : 0.11, isBrute ? 0.1 : 0.08, 0.08);
  const eyeMat = new THREE.MeshStandardMaterial({
    color: isBrute ? '#fca5a5' : '#fef08a',
    emissive: isBrute ? '#ef4444' : '#facc15',
    emissiveIntensity: isBrute ? 1.8 : 1.4,
  });

  const eyeOffsetX = isBrute ? 0.19 : 0.13;
  const eyeY = stats.height - (isBrute ? 0.44 : 0.35);
  const eyeZ = -stats.radius * 0.84;

  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-eyeOffsetX, eyeY, eyeZ);
  group.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(eyeOffsetX, eyeY, eyeZ);
  group.add(rightEye);

  const barWidth = isBrute ? 1.35 : 0.9;
  const barBgGeo = new THREE.PlaneGeometry(barWidth + 0.06, 0.12);
  const barBgMat = new THREE.MeshBasicMaterial({
    color: '#09090b',
    side: THREE.DoubleSide,
  });
  const barBg = new THREE.Mesh(barBgGeo, barBgMat);
  barBg.position.set(0, stats.height + 0.35, 0);
  group.add(barBg);

  const barFillGeo = new THREE.PlaneGeometry(barWidth, 0.08);
  const barFillMat = new THREE.MeshBasicMaterial({
    color: isBrute ? '#a855f7' : '#ef4444',
    side: THREE.DoubleSide,
  });
  const hpBarFill = new THREE.Mesh(barFillGeo, barFillMat);
  hpBarFill.position.set(0, stats.height + 0.35, 0.005);
  group.add(hpBarFill);

  group.position.set(enemy.position.x, enemy.position.y, enemy.position.z);
  group.rotation.y = enemy.yaw;

  return {
    kind: enemy.kind,
    baseColor,
    group,
    bodyMaterial,
    hpBarFill,
    barWidth,
    targetPos: new THREE.Vector3(enemy.position.x, enemy.position.y, enemy.position.z),
    targetYaw: enemy.yaw,
    hitFlashUntil: 0,
  };
}

function createPickupVisual(pickup: PickupState): PickupVisual {
  const group = new THREE.Group();

  const boxGeo = new THREE.BoxGeometry(0.62, 0.42, 0.62);
  const boxMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.35,
    metalness: 0.1,
  });
  const boxMesh = new THREE.Mesh(boxGeo, boxMat);
  boxMesh.castShadow = true;
  group.add(boxMesh);

  const crossMat = new THREE.MeshStandardMaterial({
    color: '#22c55e',
    emissive: '#22c55e',
    emissiveIntensity: 0.9,
  });

  // Cruz verde brillante arriba y en caras
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.12), crossMat);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.36), crossMat);
  group.add(crossH);
  group.add(crossV);

  const baseY = pickup.position.y + 0.55;
  group.position.set(pickup.position.x, baseY, pickup.position.z);

  return { group, baseY };
}

function applyCrateOpenedState(visual: CrateVisual): void {
  visual.opened = true;
  visual.bodyMaterial.color.copy(CRATE_OPENED_COLOR);
  visual.bodyMaterial.emissive.copy(BLACK_COLOR);
  visual.bodyMaterial.emissiveIntensity = 0;
  visual.lidMaterial.color.copy(CRATE_OPENED_LID_COLOR);
  visual.stripeMaterial.color.copy(CRATE_OPENED_COLOR);
  visual.stripeMaterial.emissive.copy(BLACK_COLOR);
  visual.stripeMaterial.emissiveIntensity = 0;
  visual.beamMesh.visible = false;
  visual.lidMesh.position.set(0, 0.52, -0.14);
  visual.lidMesh.rotation.x = -0.32;
}

function createCrateVisual(crate: SupplyCrateState): CrateVisual {
  const group = new THREE.Group();

  const bodyGeo = new THREE.BoxGeometry(0.84, 0.5, 0.64);
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: '#d97706',
    roughness: 0.35,
    metalness: 0.55,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial);
  bodyMesh.position.y = 0.25;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const stripeGeo = new THREE.BoxGeometry(0.87, 0.1, 0.67);
  const stripeMaterial = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#f59e0b',
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.4,
  });
  const stripeMesh = new THREE.Mesh(stripeGeo, stripeMaterial);
  stripeMesh.position.y = 0.3;
  group.add(stripeMesh);

  const lidGeo = new THREE.BoxGeometry(0.88, 0.14, 0.68);
  const lidMaterial = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    roughness: 0.3,
    metalness: 0.6,
  });
  const lidMesh = new THREE.Mesh(lidGeo, lidMaterial);
  lidMesh.position.set(0, 0.57, 0);
  lidMesh.castShadow = true;
  group.add(lidMesh);

  const beamGeo = new THREE.CylinderGeometry(0.14, 0.24, 10, 10, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#f59e0b',
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.y = 5;
  group.add(beamMesh);

  group.position.set(crate.position.x, crate.position.y, crate.position.z);

  const visual: CrateVisual = {
    group,
    bodyMaterial,
    lidMesh,
    lidMaterial,
    stripeMaterial,
    beamMesh,
    opened: false,
  };

  if (crate.opened) {
    applyCrateOpenedState(visual);
  }

  return visual;
}

function createObjectiveItemVisual(item: ObjectiveItemState, phase: number): ObjectiveItemVisual {
  const group = new THREE.Group();
  const meshGroup = new THREE.Group();

  const coreGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.56, 16);
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#06b6d4',
    emissiveIntensity: 1.3,
    roughness: 0.25,
    metalness: 0.3,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.castShadow = true;
  meshGroup.add(coreMesh);

  const capGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.1, 16);
  const capMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#d97706',
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.45,
  });
  const topCap = new THREE.Mesh(capGeo, capMat);
  topCap.position.y = 0.3;
  meshGroup.add(topCap);

  const bottomCap = new THREE.Mesh(capGeo, capMat);
  bottomCap.position.y = -0.3;
  meshGroup.add(bottomCap);

  const nubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.08, 12);
  const nubMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#facc15',
    emissiveIntensity: 1.1,
  });
  const nubMesh = new THREE.Mesh(nubGeo, nubMat);
  nubMesh.position.y = 0.38;
  meshGroup.add(nubMesh);

  meshGroup.rotation.z = 0.16;
  const baseY = 0.65;
  meshGroup.position.y = baseY;
  group.add(meshGroup);

  const beamGeo = new THREE.CylinderGeometry(0.14, 0.24, 14, 10, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#22d3ee',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.y = 7;
  group.add(beamMesh);

  group.position.set(item.position.x, item.position.y, item.position.z);

  return { group, meshGroup, baseY, phase };
}

function createObjectiveZoneVisual(zone: ObjectiveZoneBox): ObjectiveZoneVisual {
  const group = new THREE.Group();

  const boxGeo = new THREE.BoxGeometry(zone.w, zone.h, zone.d);
  const boxMaterial = new THREE.MeshStandardMaterial({
    color: ZONE_IDLE_COLOR.clone(),
    emissive: ZONE_IDLE_COLOR.clone(),
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });
  const boxMesh = new THREE.Mesh(boxGeo, boxMaterial);
  boxMesh.position.set(zone.x, zone.y, zone.z);
  group.add(boxMesh);

  const ringMaterial = new THREE.MeshStandardMaterial({
    color: ZONE_IDLE_COLOR.clone(),
    emissive: ZONE_IDLE_COLOR.clone(),
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  const floorY = zone.y - zone.h / 2 + 0.04;
  const barThickness = 0.14;
  const barHeight = 0.06;

  const northBar = new THREE.Mesh(
    new THREE.BoxGeometry(zone.w + barThickness, barHeight, barThickness),
    ringMaterial
  );
  northBar.position.set(zone.x, floorY, zone.z - zone.d / 2);
  group.add(northBar);

  const southBar = new THREE.Mesh(
    new THREE.BoxGeometry(zone.w + barThickness, barHeight, barThickness),
    ringMaterial
  );
  southBar.position.set(zone.x, floorY, zone.z + zone.d / 2);
  group.add(southBar);

  const westBar = new THREE.Mesh(
    new THREE.BoxGeometry(barThickness, barHeight, zone.d),
    ringMaterial
  );
  westBar.position.set(zone.x - zone.w / 2, floorY, zone.z);
  group.add(westBar);

  const eastBar = new THREE.Mesh(
    new THREE.BoxGeometry(barThickness, barHeight, zone.d),
    ringMaterial
  );
  eastBar.position.set(zone.x + zone.w / 2, floorY, zone.z);
  group.add(eastBar);

  const innerRadius = Math.min(zone.w, zone.d) * 0.32;
  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(0.2, innerRadius - 0.1), innerRadius, 32),
    ringMaterial
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.set(zone.x, floorY + 0.01, zone.z);
  group.add(floorRing);

  const beamGeo = new THREE.CylinderGeometry(0.14, 0.24, 14, 10, 1, true);
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: ZONE_IDLE_COLOR.clone(),
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMaterial);
  beamMesh.position.set(zone.x, floorY + 7, zone.z);
  group.add(beamMesh);

  return {
    group,
    boxMaterial,
    ringMaterial,
    beamMesh,
    beamMaterial,
    isBeingHeld: false,
    completed: false,
  };
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: PointerLockControls;
  private sunLight: THREE.DirectionalLight | null = null;

  private levelGroup = new THREE.Group();
  private playersGroup = new THREE.Group();
  private enemiesGroup = new THREE.Group();
  private pickupsGroup = new THREE.Group();
  private cratesGroup = new THREE.Group();
  private objectivesGroup = new THREE.Group();
  private effectsGroup = new THREE.Group();
  private triggerMesh: THREE.Mesh | null = null;
  private triggerRing: THREE.Mesh | null = null;
  private triggerLabel: THREE.Sprite | null = null;
  private triggerBeam: THREE.Mesh | null = null;
  private portalUnlocked = false;

  private currentLevel: LevelDefinition = LEVELS.scene_1;
  private active = false;
  private localAlive = true;

  private localBody: PlayerBodyState = createInitialBodyState({ x: 0, y: 3.2, z: 12.5 });

  private keys = new Set<string>();
  private remotePlayers = new Map<string, RemotePlayerVisual>();
  private enemies = new Map<string, EnemyVisual>();
  private pickups = new Map<string, PickupVisual>();
  private crates = new Map<string, CrateVisual>();
  private objectiveItems = new Map<string, ObjectiveItemVisual>();
  private objectiveZones = new Map<string, ObjectiveZoneVisual>();
  private floatingTexts: FloatingText[] = [];
  private shotTracers: ShotTracer[] = [];

  private pistolGroup = new THREE.Group();
  private shotgunGroup = new THREE.Group();
  private smgGroup = new THREE.Group();
  private weaponGroups: Record<FirearmId, THREE.Group>;
  private muzzleFlashes: Record<FirearmId, THREE.Mesh>;
  private equippedWeapon: WeaponId = 'melee';
  private isReloading = false;
  private weaponRecoil = 0;
  private recoilWeapon: FirearmId = 'pistol';
  private muzzleFlashTimer = 0;
  private weaponReloadTilt = 0;
  private lastFirearmShotTime = 0;
  private leftMouseDown = false;
  private lastWheelCycleTime = 0;
  private shootDirHelper = new THREE.Vector3();

  private rafId: number | null = null;
  private lastFrameTime = performance.now();
  private lastSendTime = 0;
  private lastLightAttackTime = 0;
  private lastKickAttackTime = 0;
  private lastClimbHintTime = 0;
  private lastSentTransform: PlayerTransformPayload | null = null;
  private eulerHelper = new THREE.Euler(0, 0, 0, 'YXZ');

  private attackKick = 0;
  private fovPunch = 0;
  private slideFovBoost = 0;
  private baseFov = BASE_FOV;
  private invertY = false;
  private preMovePitch = 0;
  private staminaBoostActive = false;
  private mobilityLevel = 0;
  private fpsFrames = 0;
  private fpsWindowStart = performance.now();
  private currentEyeHeight = PLAYER_EYE_HEIGHT;
  private damageShake = 0;
  private lastReportedStamina = MAX_STAMINA;
  private lastReportedExhausted = false;
  private lastStaminaReportTime = 0;

  constructor(container: HTMLElement, callbacks: GameEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      BASE_FOV,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      260
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.controls = new PointerLockControls(this.camera, this.renderer.domElement);
    this.controls.addEventListener('lock', () => this.callbacks.onPointerLockChange(true));
    this.controls.addEventListener('unlock', () => {
      this.keys.clear();
      this.leftMouseDown = false;
      this.callbacks.onPointerLockChange(false);
    });

    this.setupLighting();
    const pistolFlash = this.buildPistolViewmodel();
    const shotgunFlash = this.buildShotgunViewmodel();
    const smgFlash = this.buildSmgViewmodel();
    this.weaponGroups = {
      pistol: this.pistolGroup,
      shotgun: this.shotgunGroup,
      smg: this.smgGroup,
    };
    this.muzzleFlashes = {
      pistol: pistolFlash,
      shotgun: shotgunFlash,
      smg: smgFlash,
    };
    this.camera.add(this.pistolGroup);
    this.camera.add(this.shotgunGroup);
    this.camera.add(this.smgGroup);
    this.scene.add(this.camera);
    this.scene.add(this.levelGroup);
    this.scene.add(this.playersGroup);
    this.scene.add(this.enemiesGroup);
    this.scene.add(this.pickupsGroup);
    this.scene.add(this.cratesGroup);
    this.scene.add(this.objectivesGroup);
    this.scene.add(this.effectsGroup);

    this.loadLevel('scene_1', false);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('mousemove', this.handleMouseMoveCapture, true);
    document.addEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);

    this.lastFrameTime = performance.now();
    this.animate();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#ffffff', '#334155', 0.85);
    hemi.position.set(0, 30, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 1.15);
    sun.position.set(18, 28, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 120;
    const d = 42;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.sunLight = sun;
    this.scene.add(sun);
  }

  private buildPistolViewmodel(): THREE.Mesh {
    this.pistolGroup.position.set(0.26, -0.22, -0.45);
    this.pistolGroup.visible = false;

    const gripMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.75,
      metalness: 0.15,
    });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.13, 0.068), gripMat);
    grip.position.set(0, -0.062, 0.045);
    grip.rotation.x = 0.22;
    this.pistolGroup.add(grip);

    const slideMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.35,
      metalness: 0.7,
    });
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.064, 0.28), slideMat);
    slide.position.set(0, 0.015, -0.045);
    this.pistolGroup.add(slide);

    const sightMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.018), sightMat);
    frontSight.position.set(0, 0.054, -0.17);
    this.pistolGroup.add(frontSight);

    const flashMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.92,
    });
    const muzzleFlash = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.095), flashMat);
    muzzleFlash.position.set(0, 0.015, -0.225);
    muzzleFlash.visible = false;
    this.pistolGroup.add(muzzleFlash);

    return muzzleFlash;
  }

  private buildShotgunViewmodel(): THREE.Mesh {
    this.shotgunGroup.position.set(0.29, -0.25, -0.52);
    this.shotgunGroup.visible = false;

    const receiverMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.4,
      metalness: 0.65,
    });
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.088, 0.28), receiverMat);
    receiver.position.set(0, 0.0, 0.04);
    this.shotgunGroup.add(receiver);

    const stockMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.78,
      metalness: 0.15,
    });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.13, 0.095), stockMat);
    grip.position.set(0, -0.075, 0.14);
    grip.rotation.x = 0.28;
    this.shotgunGroup.add(grip);

    const barrelMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.3,
      metalness: 0.8,
    });
    const barrelGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.44, 10);
    barrelGeo.rotateX(Math.PI / 2);
    const upperBarrel = new THREE.Mesh(barrelGeo, barrelMat);
    upperBarrel.position.set(0, 0.024, -0.26);
    this.shotgunGroup.add(upperBarrel);

    const lowerTubeGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.38, 10);
    lowerTubeGeo.rotateX(Math.PI / 2);
    const lowerTube = new THREE.Mesh(lowerTubeGeo, barrelMat);
    lowerTube.position.set(0, -0.016, -0.23);
    this.shotgunGroup.add(lowerTube);

    const pumpMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.85,
      metalness: 0.1,
    });
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.058, 0.17), pumpMat);
    pump.position.set(0, -0.025, -0.2);
    this.shotgunGroup.add(pump);

    const sightMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: '#f97316',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.018), sightMat);
    frontSight.position.set(0, 0.052, -0.45);
    this.shotgunGroup.add(frontSight);

    const flashMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.94,
    });
    const muzzleFlash = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.14), flashMat);
    muzzleFlash.position.set(0, 0.02, -0.52);
    muzzleFlash.visible = false;
    this.shotgunGroup.add(muzzleFlash);

    return muzzleFlash;
  }

  private buildSmgViewmodel(): THREE.Mesh {
    this.smgGroup.position.set(0.27, -0.23, -0.48);
    this.smgGroup.visible = false;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#1f2937',
      roughness: 0.55,
      metalness: 0.45,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.34), bodyMat);
    body.position.set(0, 0.01, -0.04);
    this.smgGroup.add(body);

    const railMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.35,
      metalness: 0.72,
    });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.28), railMat);
    topRail.position.set(0, 0.058, -0.05);
    this.smgGroup.add(topRail);

    const gripMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.8,
      metalness: 0.15,
    });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.125, 0.065), gripMat);
    grip.position.set(0, -0.072, 0.07);
    grip.rotation.x = 0.2;
    this.smgGroup.add(grip);

    // Vertical magazine underneath
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.175, 0.058), railMat);
    mag.position.set(0, -0.105, -0.08);
    mag.rotation.x = -0.12;
    this.smgGroup.add(mag);

    const barrelGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.14, 10);
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, railMat);
    barrel.position.set(0, 0.012, -0.27);
    this.smgGroup.add(barrel);

    const sightMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#22d3ee',
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.016), sightMat);
    frontSight.position.set(0, 0.078, -0.17);
    this.smgGroup.add(frontSight);

    const flashMat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.92,
    });
    const muzzleFlash = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.085), flashMat);
    muzzleFlash.position.set(0, 0.012, -0.36);
    muzzleFlash.visible = false;
    this.smgGroup.add(muzzleFlash);

    return muzzleFlash;
  }

  setWeaponVisualState(equippedWeapon: WeaponId, isReloading: boolean): void {
    if (this.equippedWeapon !== equippedWeapon) {
      this.leftMouseDown = false;
      this.weaponRecoil = 0;
      this.muzzleFlashTimer = 0;
    }
    this.equippedWeapon = equippedWeapon;
    this.isReloading = isReloading;
  }

  triggerWeaponRecoil(weaponId: FirearmId): void {
    this.recoilWeapon = weaponId;
    if (weaponId === 'shotgun') {
      this.weaponRecoil = 1.6;
      this.muzzleFlashTimer = 0.08;
    } else if (weaponId === 'smg') {
      this.weaponRecoil = 0.55;
      this.muzzleFlashTimer = 0.04;
    } else {
      this.weaponRecoil = 1.0;
      this.muzzleFlashTimer = 0.055;
    }
    const flash = this.muzzleFlashes[weaponId];
    flash.visible = true;
    flash.rotation.z = Math.random() * Math.PI;
  }

  spawnShotTracers(origin: Vec3, hits: ShotHitInfo[], weaponId: FirearmId): void {
    const now = performance.now();
    const defaultColor =
      weaponId === 'shotgun'
        ? '#fbbf24'
        : weaponId === 'smg'
          ? '#fef08a'
          : '#fde047';

    for (const hit of hits) {
      const start = new THREE.Vector3(origin.x, origin.y - 0.08, origin.z);
      const end = new THREE.Vector3(hit.hitPoint.x, hit.hitPoint.y, hit.hitPoint.z);
      const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
      const mat = new THREE.LineBasicMaterial({
        color: hit.isHeadshot ? '#f43f5e' : defaultColor,
        transparent: true,
        opacity: 0.92,
      });
      const line = new THREE.Line(geo, mat);
      this.effectsGroup.add(line);
      this.shotTracers.push({
        line,
        createdAt: now,
        durationMs: 110,
      });
    }
  }

  private clearShotTracers(): void {
    for (const tracer of this.shotTracers) {
      this.effectsGroup.remove(tracer.line);
      tracer.line.geometry.dispose();
      const mat = tracer.line.material as THREE.LineBasicMaterial;
      mat.dispose();
    }
    this.shotTracers = [];
  }

  applySettings(settings: UserSettings): void {
    this.controls.pointerSpeed = settings.mouseSensitivity;
    this.invertY = settings.invertY;
    this.baseFov = settings.baseFov;
    this.camera.fov = this.baseFov + this.fovPunch + this.slideFovBoost;
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.enabled = settings.highShadows;
    if (this.sunLight) {
      this.sunLight.castShadow = settings.highShadows;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  setStaminaBoostActive(active: boolean): void {
    this.staminaBoostActive = active;
  }

  setMobilityLevel(level: number): void {
    this.mobilityLevel = Math.max(0, Math.floor(level));
  }

  unlockPointer(): void {
    if (this.controls.isLocked) {
      this.controls.unlock();
    }
  }

  setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.leftMouseDown = false;
      if (this.controls.isLocked) {
        this.controls.unlock();
      }
    }
  }

  setLocalAlive(alive: boolean): void {
    this.localAlive = alive;
    if (!alive) {
      this.leftMouseDown = false;
      this.localBody.velocity = { x: 0, y: 0, z: 0 };
      this.localBody.mantleTarget = null;
      this.localBody.slideTimer = 0;
      this.localBody.isVaulting = false;
      this.localBody.vaultBoostTimer = 0;
    }
  }

  triggerDamageFeedback(): void {
    this.damageShake = 0.22;
  }

  lockPointer(): void {
    if (!this.active) return;
    try {
      this.controls.lock();
    } catch {
      // Algunos navegadores bloquean PointerLock fuera de un gesto síncrono
    }
  }

  setPortalUnlocked(unlocked: boolean): void {
    this.portalUnlocked = unlocked;
    const t = this.currentLevel.trigger;
    const color = unlocked ? new THREE.Color(t.color) : PORTAL_LOCKED_COLOR;

    if (this.triggerMesh) {
      const mat = this.triggerMesh.material as THREE.MeshStandardMaterial;
      mat.color.copy(color);
      mat.emissive.copy(color);
      mat.emissiveIntensity = unlocked ? 0.75 : 0.25;
      mat.opacity = unlocked ? 0.34 : 0.16;
    }

    if (this.triggerRing) {
      const mat = this.triggerRing.material as THREE.MeshStandardMaterial;
      mat.color.copy(color);
      mat.emissive.copy(color);
      mat.emissiveIntensity = unlocked ? 1.25 : 0.35;
    }

    if (this.triggerBeam) {
      this.triggerBeam.visible = unlocked;
    }

    if (this.triggerLabel) {
      const mat = this.triggerLabel.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.map = createTagTexture(
        unlocked ? t.label : 'Completa los objetivos',
        unlocked ? t.color : '#ef4444'
      );
      mat.needsUpdate = true;
    }
  }

  loadLevel(sceneId: SceneId, portalUnlocked = false): void {
    this.currentLevel = LEVELS[sceneId];
    this.portalUnlocked = portalUnlocked;
    this.clearFloatingTexts();
    this.clearShotTracers();
    this.clearObjectives();

    while (this.levelGroup.children.length > 0) {
      const child = this.levelGroup.children[0];
      this.levelGroup.remove(child);
    }
    this.triggerMesh = null;
    this.triggerRing = null;
    this.triggerLabel = null;
    this.triggerBeam = null;

    this.scene.background = new THREE.Color(this.currentLevel.skyColor);
    this.scene.fog = new THREE.Fog(
      this.currentLevel.fogColor,
      this.currentLevel.fogNear ?? 26,
      this.currentLevel.fogFar ?? 110
    );

    for (const box of this.currentLevel.blocks) {
      const geo = new THREE.BoxGeometry(box.w, box.h, box.d);
      const tex = createConcreteTexture(box.color);
      tex.repeat.set(Math.max(1, Math.round(box.w / 2)), Math.max(1, Math.round(box.d / 2)));

      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.85,
        metalness: 0.04,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(box.x, box.y, box.z);
      mesh.castShadow = box.h > 0.5 && box.w < 30;
      mesh.receiveShadow = true;
      this.levelGroup.add(mesh);

      const edges = new THREE.EdgesGeometry(geo);
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.45 })
      );
      line.position.copy(mesh.position);
      this.levelGroup.add(line);
    }

    const gridSize = Math.ceil(
      Math.max(this.currentLevel.bounds.halfX, this.currentLevel.bounds.halfZ) * 2 + 4
    );
    const grid = new THREE.GridHelper(gridSize, gridSize, '#1f2937', '#374151');
    grid.position.y = 0.01;
    this.levelGroup.add(grid);

    const t = this.currentLevel.trigger;
    const triggerGeo = new THREE.BoxGeometry(t.w, t.h, t.d);
    const triggerMat = new THREE.MeshStandardMaterial({
      color: PORTAL_LOCKED_COLOR.clone(),
      emissive: PORTAL_LOCKED_COLOR.clone(),
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.16,
      roughness: 0.2,
    });
    const triggerMesh = new THREE.Mesh(triggerGeo, triggerMat);
    triggerMesh.position.set(t.x, t.y, t.z);
    this.levelGroup.add(triggerMesh);
    this.triggerMesh = triggerMesh;

    const ringGeo = new THREE.TorusGeometry(0.9, 0.08, 12, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: PORTAL_LOCKED_COLOR.clone(),
      emissive: PORTAL_LOCKED_COLOR.clone(),
      emissiveIntensity: 0.35,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(t.x, t.y, t.z);
    this.levelGroup.add(ring);
    this.triggerRing = ring;

    const portalTag = createNameTagSprite('Completa los objetivos', '#ef4444');
    portalTag.scale.set(3.2, 0.72, 1);
    portalTag.position.set(t.x, t.y + t.h / 2 + 0.65, t.z);
    this.levelGroup.add(portalTag);
    this.triggerLabel = portalTag;

    const triggerBeamGeo = new THREE.CylinderGeometry(0.14, 0.24, 18, 10, 1, true);
    const triggerBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(t.color),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const triggerBeam = new THREE.Mesh(triggerBeamGeo, triggerBeamMat);
    triggerBeam.position.set(t.x, t.y - t.h / 2 + 9, t.z);
    triggerBeam.visible = false;
    this.levelGroup.add(triggerBeam);
    this.triggerBeam = triggerBeam;

    this.setPortalUnlocked(portalUnlocked);
  }

  setLocalSpawn(pos: Vec3, yaw = 0, pitch = 0): void {
    this.localBody = createInitialBodyState(pos);
    this.currentEyeHeight = PLAYER_EYE_HEIGHT;
    this.slideFovBoost = 0;
    this.lastReportedStamina = MAX_STAMINA;
    this.lastReportedExhausted = false;
    this.lastStaminaReportTime = performance.now();
    this.callbacks.onStaminaChange(MAX_STAMINA, false);

    this.camera.position.set(pos.x, pos.y + PLAYER_EYE_HEIGHT, pos.z);
    this.eulerHelper.set(pitch, yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this.eulerHelper);
    this.lastSentTransform = null;
  }

  syncRemotePlayers(localPlayerId: string, players: PlayerState[]): void {
    const activeIds = new Set<string>();

    for (const p of players) {
      if (p.id === localPlayerId) continue;
      activeIds.add(p.id);
      const existing = this.remotePlayers.get(p.id);
      if (existing) {
        existing.targetPos.set(p.position.x, p.position.y, p.position.z);
        existing.targetYaw = p.yaw;
        existing.group.position.copy(existing.targetPos);
        existing.group.rotation.y = p.yaw;
      } else {
        this.upsertRemotePlayer(p);
      }
    }

    for (const existingId of Array.from(this.remotePlayers.keys())) {
      if (!activeIds.has(existingId)) {
        this.removeRemotePlayer(existingId);
      }
    }
  }

  upsertRemotePlayer(player: PlayerState): void {
    if (this.remotePlayers.has(player.id)) {
      this.removeRemotePlayer(player.id);
    }

    const group = createRemoteCapsule(player);
    this.playersGroup.add(group);
    this.remotePlayers.set(player.id, {
      group,
      targetPos: new THREE.Vector3(player.position.x, player.position.y, player.position.z),
      targetYaw: player.yaw,
    });
  }

  updateRemotePlayer(event: PlayerMovedEvent): void {
    const remote = this.remotePlayers.get(event.id);
    if (!remote) return;
    remote.targetPos.set(event.position.x, event.position.y, event.position.z);
    remote.targetYaw = event.yaw;
  }

  removeRemotePlayer(playerId: string): void {
    const remote = this.remotePlayers.get(playerId);
    if (!remote) return;
    this.playersGroup.remove(remote.group);
    this.remotePlayers.delete(playerId);
  }

  clearRemotePlayers(): void {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  syncEnemies(enemyStates: EnemyState[], snap = false): void {
    const activeIds = new Set<string>();
    const now = performance.now();

    for (const state of enemyStates) {
      activeIds.add(state.id);
      let visual = this.enemies.get(state.id);
      if (!visual || visual.kind !== state.kind) {
        if (visual) {
          this.enemiesGroup.remove(visual.group);
        }
        visual = createEnemyVisual(state);
        this.enemiesGroup.add(visual.group);
        this.enemies.set(state.id, visual);
      }

      visual.targetPos.set(state.position.x, state.position.y, state.position.z);
      visual.targetYaw = state.yaw;
      if (snap) {
        visual.group.position.copy(visual.targetPos);
        visual.group.rotation.y = state.yaw;
      }

      const hpRatio = Math.max(0.01, state.hp / Math.max(1, state.maxHp));
      visual.hpBarFill.scale.x = hpRatio;
      visual.hpBarFill.position.x = -(1 - hpRatio) * (visual.barWidth / 2);

      if (now >= visual.hitFlashUntil) {
        visual.bodyMaterial.color.copy(
          state.isStunned ? ENEMY_STUN_COLOR : visual.baseColor
        );
        visual.bodyMaterial.emissive.copy(BLACK_COLOR);
        visual.bodyMaterial.emissiveIntensity = 0;
      }
    }

    for (const existingId of Array.from(this.enemies.keys())) {
      if (!activeIds.has(existingId)) {
        const visual = this.enemies.get(existingId);
        if (visual) {
          this.enemiesGroup.remove(visual.group);
        }
        this.enemies.delete(existingId);
      }
    }
  }

  getEnemyKind(enemyId: string): EnemyKind | null {
    return this.enemies.get(enemyId)?.kind ?? null;
  }

  getLocalPosition(): Vec3 {
    return { ...this.localBody.position };
  }

  flashEnemyHit(enemyId: string, damageText?: string, fallbackPosition?: Vec3): void {
    const visual = this.enemies.get(enemyId);
    let spawnPos: Vec3 | null = null;

    if (visual) {
      visual.hitFlashUntil = performance.now() + 200;
      visual.bodyMaterial.color.copy(ENEMY_HIT_FLASH_COLOR);
      visual.bodyMaterial.emissive.copy(ENEMY_HIT_EMISSIVE);
      visual.bodyMaterial.emissiveIntensity = 1.4;
      const height = ENEMY_STATS[visual.kind].height;
      spawnPos = {
        x: visual.group.position.x,
        y: visual.group.position.y + height + 0.55,
        z: visual.group.position.z,
      };
    } else if (fallbackPosition) {
      spawnPos = {
        x: fallbackPosition.x,
        y: fallbackPosition.y + 2.05,
        z: fallbackPosition.z,
      };
    }

    if (damageText && spawnPos) {
      const isKill =
        damageText.toUpperCase().includes('KILL') ||
        damageText.toUpperCase().includes('HEADSHOT') ||
        damageText.endsWith('!');
      const sprite = createFloatingDamageSprite(damageText, isKill);
      const jitterX = (Math.random() - 0.5) * 0.35;
      const jitterZ = (Math.random() - 0.5) * 0.35;
      sprite.position.set(spawnPos.x + jitterX, spawnPos.y, spawnPos.z + jitterZ);
      this.effectsGroup.add(sprite);
      this.floatingTexts.push({
        sprite,
        createdAt: performance.now(),
        durationMs: 550,
        startY: spawnPos.y,
      });
    }
  }

  private clearFloatingTexts(): void {
    for (const item of this.floatingTexts) {
      this.effectsGroup.remove(item.sprite);
      const mat = item.sprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
    this.floatingTexts = [];
  }

  clearEnemies(): void {
    for (const visual of this.enemies.values()) {
      this.enemiesGroup.remove(visual.group);
    }
    this.enemies.clear();
    this.clearFloatingTexts();
  }

  syncPickups(pickupStates: PickupState[]): void {
    this.clearPickups();
    for (const p of pickupStates) {
      if (p.consumed) continue;
      const visual = createPickupVisual(p);
      this.pickupsGroup.add(visual.group);
      this.pickups.set(p.id, visual);
    }
  }

  markPickupConsumed(pickupId: string): void {
    const visual = this.pickups.get(pickupId);
    if (!visual) return;
    this.pickupsGroup.remove(visual.group);
    this.pickups.delete(pickupId);
  }

  clearPickups(): void {
    for (const visual of this.pickups.values()) {
      this.pickupsGroup.remove(visual.group);
    }
    this.pickups.clear();
  }

  syncCrates(crateStates: SupplyCrateState[]): void {
    this.clearCrates();
    for (const c of crateStates) {
      const visual = createCrateVisual(c);
      this.cratesGroup.add(visual.group);
      this.crates.set(c.id, visual);
    }
  }

  markCrateOpened(crateId: string): void {
    const visual = this.crates.get(crateId);
    if (!visual || visual.opened) return;
    applyCrateOpenedState(visual);
  }

  clearCrates(): void {
    for (const visual of this.crates.values()) {
      this.cratesGroup.remove(visual.group);
    }
    this.crates.clear();
  }

  syncObjectives(objectives: ObjectiveState[]): void {
    const activeItemIds = new Set<string>();
    const activeZoneIds = new Set<string>();
    let itemIdx = 0;

    for (const obj of objectives) {
      if (obj.type === 'collect_items' && obj.items) {
        for (const item of obj.items) {
          if (item.collected) continue;
          activeItemIds.add(item.id);
          if (!this.objectiveItems.has(item.id)) {
            const visual = createObjectiveItemVisual(item, itemIdx * 1.4);
            this.objectivesGroup.add(visual.group);
            this.objectiveItems.set(item.id, visual);
          }
          itemIdx++;
        }
      } else if (obj.type === 'hold_zone' && obj.zone) {
        activeZoneIds.add(obj.id);
        let visual = this.objectiveZones.get(obj.id);
        if (!visual) {
          visual = createObjectiveZoneVisual(obj.zone);
          this.objectivesGroup.add(visual.group);
          this.objectiveZones.set(obj.id, visual);
        }

        visual.isBeingHeld = Boolean(obj.isBeingHeld && !obj.completed);
        visual.completed = obj.completed;

        const targetColor = obj.completed
          ? ZONE_COMPLETED_COLOR
          : visual.isBeingHeld
            ? ZONE_HELD_COLOR
            : ZONE_IDLE_COLOR;

        visual.boxMaterial.color.copy(targetColor);
        visual.boxMaterial.emissive.copy(targetColor);
        visual.ringMaterial.color.copy(targetColor);
        visual.ringMaterial.emissive.copy(targetColor);
        visual.beamMaterial.color.copy(targetColor);
        visual.beamMesh.visible = !obj.completed;
      }
    }

    for (const id of Array.from(this.objectiveItems.keys())) {
      if (!activeItemIds.has(id)) {
        const visual = this.objectiveItems.get(id);
        if (visual) {
          this.objectivesGroup.remove(visual.group);
        }
        this.objectiveItems.delete(id);
      }
    }

    for (const id of Array.from(this.objectiveZones.keys())) {
      if (!activeZoneIds.has(id)) {
        const visual = this.objectiveZones.get(id);
        if (visual) {
          this.objectivesGroup.remove(visual.group);
        }
        this.objectiveZones.delete(id);
      }
    }
  }

  clearObjectives(): void {
    for (const visual of this.objectiveItems.values()) {
      this.objectivesGroup.remove(visual.group);
    }
    this.objectiveItems.clear();

    for (const visual of this.objectiveZones.values()) {
      this.objectivesGroup.remove(visual.group);
    }
    this.objectiveZones.clear();
  }

  private triggerAttack(attackType: AttackType): void {
    if (!this.active || !this.localAlive || !this.controls.isLocked) return;

    const now = performance.now();
    if (attackType === 'kick') {
      if (now - this.lastKickAttackTime < PLAYER_KICK_COOLDOWN_MS) return;
      if (!consumeBodyStamina(this.localBody, STAMINA_KICK_COST)) return;
      this.reportStaminaIfNeeded(now, true);
      this.lastKickAttackTime = now;
      this.attackKick = 0.42;
      this.fovPunch = 7.5;
    } else {
      if (now - this.lastLightAttackTime < PLAYER_ATTACK_COOLDOWN_MS) return;
      this.lastLightAttackTime = now;
      this.attackKick = 0.24;
    }

    this.eulerHelper.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.callbacks.onLocalAttack({
      yaw: this.eulerHelper.y,
      timestamp: Date.now(),
      attackType,
    });
  }

  private handleResize = (): void => {
    const width = this.container.clientWidth;
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.controls.isLocked) return;
    this.keys.add(event.code);

    if (event.code === 'KeyF' && !event.repeat) {
      this.triggerAttack('light');
    } else if (event.code === 'KeyE' && !event.repeat) {
      this.triggerAttack('kick');
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private tryFireCurrentWeapon(): void {
    if (!this.active || !this.localAlive || !this.controls.isLocked) return;
    if (!isFirearm(this.equippedWeapon)) return;

    const now = performance.now();
    const cooldown = WEAPON_STATS[this.equippedWeapon].fireCooldownMs;
    if (now - this.lastFirearmShotTime < cooldown) return;
    this.lastFirearmShotTime = now;

    this.camera.getWorldDirection(this.shootDirHelper);
    this.callbacks.onLocalShoot({
      origin: {
        x: this.localBody.position.x,
        y: this.localBody.position.y + this.currentEyeHeight,
        z: this.localBody.position.z,
      },
      direction: {
        x: this.shootDirHelper.x,
        y: this.shootDirHelper.y,
        z: this.shootDirHelper.z,
      },
    });
  }

  private handleMouseDown = (event: MouseEvent): void => {
    if (!this.controls.isLocked) return;
    if (event.button === 0) {
      this.leftMouseDown = true;
      if (isFirearm(this.equippedWeapon)) {
        this.tryFireCurrentWeapon();
      } else {
        this.triggerAttack('light');
      }
    } else if (event.button === 2) {
      this.triggerAttack('kick');
    }
  };

  private handleMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.leftMouseDown = false;
    }
  };

  private handleWindowBlur = (): void => {
    this.leftMouseDown = false;
    this.keys.clear();
  };

  private handleWheel = (event: WheelEvent): void => {
    if (!this.active || !this.localAlive || !this.controls.isLocked) return;
    if (event.deltaY === 0) return;

    const now = performance.now();
    if (now - this.lastWheelCycleTime < 80) return;
    this.lastWheelCycleTime = now;

    this.callbacks.onWheelWeaponCycle(event.deltaY > 0 ? 1 : -1);
  };

  private handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private handleMouseMoveCapture = (): void => {
    if (!this.invertY || !this.controls.isLocked) return;
    this.eulerHelper.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.preMovePitch = this.eulerHelper.x;
  };

  private handleMouseMove = (event: MouseEvent): void => {
    if (!this.invertY || !this.controls.isLocked) return;
    this.eulerHelper.setFromQuaternion(this.camera.quaternion, 'YXZ');
    const nextPitch = this.preMovePitch + event.movementY * 0.002 * this.controls.pointerSpeed;
    this.eulerHelper.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, nextPitch));
    this.camera.quaternion.setFromEuler(this.eulerHelper);
  };

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min(Math.max((now - this.lastFrameTime) / 1000, 0), 0.05);
    this.lastFrameTime = now;

    // Animar portal según estado
    if (this.triggerRing) {
      const spinSpeed = this.portalUnlocked ? 3.2 : 0.65;
      this.triggerRing.rotation.y += dt * spinSpeed;
      this.triggerRing.rotation.x = Math.sin(now * 0.0025) * (this.portalUnlocked ? 0.35 : 0.12);
    }
    if (this.triggerMesh) {
      const mat = this.triggerMesh.material as THREE.MeshStandardMaterial;
      mat.opacity = this.portalUnlocked
        ? 0.28 + Math.sin(now * 0.005) * 0.1
        : 0.14 + Math.sin(now * 0.002) * 0.04;
    }

    // Animar botiquines flotantes
    for (const pickup of this.pickups.values()) {
      pickup.group.rotation.y += dt * 1.6;
      pickup.group.position.y = pickup.baseY + Math.sin(now * 0.0035) * 0.12;
    }

    // Pulso sutil en cajas de suministros cerradas
    for (const crate of this.crates.values()) {
      if (!crate.opened) {
        crate.stripeMaterial.emissiveIntensity = 0.8 + Math.sin(now * 0.004) * 0.25;
      }
    }

    // Animar baterías de objetivo
    for (const item of this.objectiveItems.values()) {
      item.meshGroup.rotation.y += dt * 2.2;
      item.meshGroup.position.y = item.baseY + Math.sin(now * 0.004 + item.phase) * 0.14;
    }

    // Animar zonas de control (hold_zone)
    for (const zone of this.objectiveZones.values()) {
      if (zone.completed) {
        zone.boxMaterial.opacity = 0.14;
        zone.ringMaterial.emissiveIntensity = 1.0;
      } else if (zone.isBeingHeld) {
        zone.boxMaterial.opacity = 0.24 + Math.sin(now * 0.009) * 0.1;
        zone.ringMaterial.emissiveIntensity = 1.3 + Math.sin(now * 0.009) * 0.45;
      } else {
        zone.boxMaterial.opacity = 0.14 + Math.sin(now * 0.003) * 0.04;
        zone.ringMaterial.emissiveIntensity = 0.75 + Math.sin(now * 0.003) * 0.2;
      }
    }

    const decay = Math.exp(-14 * dt);
    this.attackKick *= decay;
    this.damageShake *= decay;
    if (this.fovPunch > 0.02) {
      this.fovPunch *= Math.exp(-10 * dt);
    } else {
      this.fovPunch = 0;
    }

    if (this.active) {
      this.eulerHelper.setFromQuaternion(this.camera.quaternion, 'YXZ');
      const yaw = this.eulerHelper.y;
      const pitch = this.eulerHelper.x;

      const canControl = this.controls.isLocked && this.localAlive;
      const forward =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const right =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

      const physEvents = stepPlayerPhysics(
        this.localBody,
        {
          forward: canControl ? forward : 0,
          right: canControl ? right : 0,
          jump: canControl && this.keys.has('Space'),
          sprint: canControl && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')),
          slide: canControl && (this.keys.has('KeyC') || this.keys.has('ControlLeft')),
          yaw,
          staminaBoostActive: this.staminaBoostActive,
          mobilityLevel: this.mobilityLevel,
        },
        this.currentLevel.blocks,
        dt,
        this.currentLevel.spawnPoints[0]
      );

      if (physEvents.vaulted) {
        this.callbacks.onVault();
      } else if (physEvents.mantled) {
        this.callbacks.onJumpOrMantle(true);
      } else if (physEvents.jumped) {
        this.callbacks.onJumpOrMantle(false);
      }

      if (physEvents.slid) {
        this.callbacks.onSlide();
      }

      if (physEvents.nearClimbableLedge && now - this.lastClimbHintTime > 1200) {
        this.lastClimbHintTime = now;
        this.callbacks.onNearClimbableLedge();
      }

      this.reportStaminaIfNeeded(now);

      const targetEyeHeight = this.localBody.slideTimer > 0 ? 0.9 : PLAYER_EYE_HEIGHT;
      this.currentEyeHeight +=
        (targetEyeHeight - this.currentEyeHeight) * (1 - Math.exp(-14 * dt));

      const forwardX = -Math.sin(yaw);
      const forwardZ = -Math.cos(yaw);
      const shakeX = this.damageShake > 0.005 ? (Math.random() - 0.5) * this.damageShake : 0;
      const shakeY = this.damageShake > 0.005 ? (Math.random() - 0.5) * this.damageShake : 0;

      this.camera.position.set(
        this.localBody.position.x + forwardX * this.attackKick + shakeX,
        this.localBody.position.y + this.currentEyeHeight + shakeY,
        this.localBody.position.z + forwardZ * this.attackKick
      );

      if (this.localAlive && now - this.lastSendTime >= NETWORK_SEND_INTERVAL_MS) {
        const currentTransform: PlayerTransformPayload = {
          position: { ...this.localBody.position },
          yaw,
          pitch,
        };

        if (this.hasTransformChanged(currentTransform)) {
          this.lastSendTime = now;
          this.lastSentTransform = currentTransform;
          this.callbacks.onLocalTransform(currentTransform);
        }
      }
    }

    const targetSlideFov = this.active && this.localBody.slideTimer > 0 ? 5 : 0;
    this.slideFovBoost += (targetSlideFov - this.slideFovBoost) * (1 - Math.exp(-12 * dt));
    if (this.slideFovBoost < 0.01 && targetSlideFov === 0) {
      this.slideFovBoost = 0;
    }

    const desiredFov = this.baseFov + this.fovPunch + this.slideFovBoost;
    if (Math.abs(this.camera.fov - desiredFov) > 0.01) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    const lerpAlpha = 1 - Math.exp(-14 * dt);

    for (const remote of this.remotePlayers.values()) {
      remote.group.position.lerp(remote.targetPos, lerpAlpha);
      const diff = Math.atan2(
        Math.sin(remote.targetYaw - remote.group.rotation.y),
        Math.cos(remote.targetYaw - remote.group.rotation.y)
      );
      remote.group.rotation.y += diff * lerpAlpha;
    }

    for (const enemy of this.enemies.values()) {
      enemy.group.position.lerp(enemy.targetPos, lerpAlpha);
      const diff = Math.atan2(
        Math.sin(enemy.targetYaw - enemy.group.rotation.y),
        Math.cos(enemy.targetYaw - enemy.group.rotation.y)
      );
      enemy.group.rotation.y += diff * lerpAlpha;

      if (enemy.hitFlashUntil > 0 && now >= enemy.hitFlashUntil) {
        enemy.hitFlashUntil = 0;
        enemy.bodyMaterial.color.copy(enemy.baseColor);
        enemy.bodyMaterial.emissive.copy(BLACK_COLOR);
        enemy.bodyMaterial.emissiveIntensity = 0;
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const item = this.floatingTexts[i];
      const progress = (now - item.createdAt) / item.durationMs;
      if (progress >= 1) {
        this.effectsGroup.remove(item.sprite);
        const mat = item.sprite.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.dispose();
        this.floatingTexts.splice(i, 1);
      } else {
        item.sprite.position.y = item.startY + progress * 0.9;
        const mat = item.sprite.material as THREE.SpriteMaterial;
        mat.opacity = Math.max(0, 1 - progress * progress);
      }
    }

    for (let i = this.shotTracers.length - 1; i >= 0; i--) {
      const tracer = this.shotTracers[i];
      const progress = (now - tracer.createdAt) / tracer.durationMs;
      if (progress >= 1) {
        this.effectsGroup.remove(tracer.line);
        tracer.line.geometry.dispose();
        const mat = tracer.line.material as THREE.LineBasicMaterial;
        mat.dispose();
        this.shotTracers.splice(i, 1);
      } else {
        const mat = tracer.line.material as THREE.LineBasicMaterial;
        mat.opacity = Math.max(0, 0.92 * (1 - progress));
      }
    }

    // Disparo automático continuo al mantener pulsado con SMG
    if (
      this.leftMouseDown &&
      this.equippedWeapon === 'smg' &&
      this.active &&
      this.localAlive &&
      this.controls.isLocked
    ) {
      this.tryFireCurrentWeapon();
    }

    // Animar viewmodels de armas de fuego (pistol, shotgun, smg)
    const showFirearm =
      this.active && this.localAlive && isFirearm(this.equippedWeapon);

    const firearmIds: FirearmId[] = ['pistol', 'shotgun', 'smg'];
    for (const id of firearmIds) {
      const visible = showFirearm && this.equippedWeapon === id;
      this.weaponGroups[id].visible = visible;
      if (!visible) {
        this.muzzleFlashes[id].visible = false;
      }
    }

    if (showFirearm && isFirearm(this.equippedWeapon)) {
      const weaponId = this.equippedWeapon;
      const group = this.weaponGroups[weaponId];
      const flash = this.muzzleFlashes[weaponId];

      const recoilDecayRate =
        this.recoilWeapon === 'smg' ? 22 : this.recoilWeapon === 'shotgun' ? 10 : 16;
      this.weaponRecoil *= Math.exp(-recoilDecayRate * dt);
      if (this.weaponRecoil < 0.005) this.weaponRecoil = 0;

      if (this.muzzleFlashTimer > 0) {
        this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
        flash.visible = this.muzzleFlashTimer > 0;
      } else {
        flash.visible = false;
      }

      const targetReloadTilt = this.isReloading ? 1 : 0;
      this.weaponReloadTilt +=
        (targetReloadTilt - this.weaponReloadTilt) * (1 - Math.exp(-12 * dt));

      const baseX = weaponId === 'shotgun' ? 0.29 : weaponId === 'smg' ? 0.27 : 0.26;
      const baseY = weaponId === 'shotgun' ? -0.25 : weaponId === 'smg' ? -0.23 : -0.22;
      const baseZ = weaponId === 'shotgun' ? -0.52 : weaponId === 'smg' ? -0.48 : -0.45;
      const kickZ = weaponId === 'shotgun' ? 0.085 : weaponId === 'smg' ? 0.045 : 0.065;
      const kickPitch = weaponId === 'shotgun' ? 0.3 : weaponId === 'smg' ? 0.14 : 0.24;

      group.position.set(
        baseX,
        baseY - this.weaponReloadTilt * 0.085,
        baseZ + this.weaponRecoil * kickZ
      );
      group.rotation.set(
        this.weaponRecoil * kickPitch - this.weaponReloadTilt * 0.58,
        0,
        this.weaponReloadTilt * 0.25
      );
    }

    this.renderer.render(this.scene, this.camera);

    if (this.callbacks.onFpsSample) {
      this.fpsFrames += 1;
      const elapsed = now - this.fpsWindowStart;
      if (elapsed >= 500) {
        const fps = Math.round((this.fpsFrames * 1000) / elapsed);
        this.fpsFrames = 0;
        this.fpsWindowStart = now;
        this.callbacks.onFpsSample(fps);
      }
    }
  };

  private reportStaminaIfNeeded(now: number, force = false): void {
    const rounded = Math.round(this.localBody.stamina);
    const exhausted = this.localBody.staminaExhausted;
    const changed =
      rounded !== this.lastReportedStamina || exhausted !== this.lastReportedExhausted;
    if (!changed) return;
    if (!force && now - this.lastStaminaReportTime < 50) return;

    this.lastReportedStamina = rounded;
    this.lastReportedExhausted = exhausted;
    this.lastStaminaReportTime = now;
    this.callbacks.onStaminaChange(rounded, exhausted);
  }

  private hasTransformChanged(next: PlayerTransformPayload): boolean {
    if (!this.lastSentTransform) return true;
    const prev = this.lastSentTransform;
    return (
      Math.abs(next.position.x - prev.position.x) > 0.005 ||
      Math.abs(next.position.y - prev.position.y) > 0.005 ||
      Math.abs(next.position.z - prev.position.z) > 0.005 ||
      Math.abs(next.yaw - prev.yaw) > 0.01 ||
      Math.abs(next.pitch - prev.pitch) > 0.01
    );
  }

  dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.clearFloatingTexts();
    this.clearShotTracers();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('wheel', this.handleWheel);
    document.removeEventListener('mousemove', this.handleMouseMoveCapture, true);
    document.removeEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
