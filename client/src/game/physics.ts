import {
  MAX_STAMINA,
  MOBILITY_STEP,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  STAMINA_MIN_RESUME,
  STAMINA_REGEN_DELAY_MS,
  STAMINA_REGEN_PER_SEC,
  STAMINA_SLIDE_COST,
  STAMINA_SPRINT_COST_PER_SEC,
  STAMINA_VAULT_COST,
  type AABBBox,
  type Vec3,
} from '@tld/shared';

export interface PlayerBodyState {
  position: Vec3; // Posición en los pies del jugador
  velocity: Vec3;
  grounded: boolean;
  mantleTarget: Vec3 | null;
  stamina: number;
  regenDelayTimer: number; // segundos restantes antes de regenerar stamina
  staminaExhausted: boolean;
  slideTimer: number;
  slideDirX: number;
  slideDirZ: number;
  isVaulting: boolean;
  vaultDirX: number;
  vaultDirZ: number;
  vaultBoostTimer: number;
}

export interface MoveInput {
  forward: number; // -1 a 1
  right: number; // -1 a 1
  jump: boolean;
  sprint: boolean;
  slide: boolean;
  yaw: number;
  staminaBoostActive?: boolean;
  mobilityLevel?: number;
}

export interface PhysicsStepEvents {
  jumped: boolean;
  mantled: boolean;
  slid: boolean;
  vaulted: boolean;
  nearClimbableLedge: boolean;
}

const GRAVITY = 22;
const JUMP_SPEED = 8.4; // Altura máxima ~1.6m
const WALK_SPEED = 7.0;
const SPRINT_SPEED = 10.0;
const MAX_DT = 0.05;
const EPSILON = 0.0001;

// Parkour básico (Ledge Mantle alto + Auto-Climb)
const MANTLE_MAX_HEIGHT_DIFF = 1.15;
const MANTLE_MIN_HEIGHT_DIFF = 0.05;
const MANTLE_REACH_MARGIN = 0.22;
const MANTLE_AIRBORNE_REACH_MARGIN = 0.32;
const MANTLE_STEP_INSET = 0.32;
const AUTO_CLIMB_MAX_HEIGHT = 1.15;
const AUTO_CLIMB_MIN_HEIGHT = 0.08;

// Parkour avanzado (Slide + Vault)
const SLIDE_DURATION = 0.55;
const SLIDE_START_SPEED = 12.8;
const SLIDE_END_SPEED = WALK_SPEED;
const VAULT_MAX_HEIGHT = 1.25;
const VAULT_MIN_HEIGHT = 0.15;
const VAULT_REACH = 0.75;
const VAULT_BOOST_DURATION = 0.22;
const VAULT_BOOST_SPEED = 10.8;

export function createInitialBodyState(position: Vec3): PlayerBodyState {
  return {
    position: { ...position },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: false,
    mantleTarget: null,
    stamina: MAX_STAMINA,
    regenDelayTimer: 0,
    staminaExhausted: false,
    slideTimer: 0,
    slideDirX: 0,
    slideDirZ: 0,
    isVaulting: false,
    vaultDirX: 0,
    vaultDirZ: 0,
    vaultBoostTimer: 0,
  };
}

export function consumeBodyStamina(body: PlayerBodyState, amount: number): boolean {
  if (body.staminaExhausted || body.stamina < amount) {
    return false;
  }
  body.stamina = Math.max(0, body.stamina - amount);
  body.regenDelayTimer = STAMINA_REGEN_DELAY_MS / 1000;
  if (body.stamina <= 0) {
    body.stamina = 0;
    body.staminaExhausted = true;
  }
  return true;
}

function tickStaminaRegen(
  body: PlayerBodyState,
  dt: number,
  boostActive = false,
  regenMult = 1
): void {
  if (body.regenDelayTimer > 0) {
    body.regenDelayTimer = Math.max(0, body.regenDelayTimer - dt);
    return;
  }
  if (body.stamina < MAX_STAMINA) {
    const regenRate = STAMINA_REGEN_PER_SEC * (boostActive ? 1.5 : 1) * regenMult;
    body.stamina = Math.min(MAX_STAMINA, body.stamina + regenRate * dt);
    if (body.staminaExhausted && body.stamina >= STAMINA_MIN_RESUME) {
      body.staminaExhausted = false;
    }
  }
}

function overlapsXZ(pos: Vec3, box: AABBBox, extraMargin = 0): boolean {
  const halfW = box.w / 2 + PLAYER_RADIUS + extraMargin;
  const halfD = box.d / 2 + PLAYER_RADIUS + extraMargin;
  return (
    pos.x > box.x - halfW &&
    pos.x < box.x + halfW &&
    pos.z > box.z - halfD &&
    pos.z < box.z + halfD
  );
}

function overlapsY(pos: Vec3, box: AABBBox): boolean {
  const boxMinY = box.y - box.h / 2;
  const boxMaxY = box.y + box.h / 2;
  const playerMinY = pos.y + EPSILON;
  const playerMaxY = pos.y + PLAYER_HEIGHT - EPSILON;
  return playerMaxY > boxMinY && playerMinY < boxMaxY;
}

function hasHeadroomAt(targetPos: Vec3, blocks: AABBBox[], ignoreId: string): boolean {
  for (const box of blocks) {
    if (box.id === ignoreId) continue;
    if (overlapsXZ(targetPos, box) && overlapsY(targetPos, box)) {
      return false;
    }
  }
  return true;
}

function tryFindMantleTarget(
  pos: Vec3,
  wishX: number,
  wishZ: number,
  blocks: AABBBox[]
): Vec3 | null {
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen < 0.05) return null;

  const dirX = wishX / wishLen;
  const dirZ = wishZ / wishLen;

  const probe: Vec3 = {
    x: pos.x + dirX * MANTLE_AIRBORNE_REACH_MARGIN,
    y: pos.y,
    z: pos.z + dirZ * MANTLE_AIRBORNE_REACH_MARGIN,
  };

  for (const box of blocks) {
    const boxTop = box.y + box.h / 2;
    const heightDiff = boxTop - pos.y;
    if (heightDiff < MANTLE_MIN_HEIGHT_DIFF || heightDiff > MANTLE_MAX_HEIGHT_DIFF) {
      continue;
    }

    if (!overlapsXZ(probe, box)) continue;

    const minX = box.x - box.w / 2 + PLAYER_RADIUS * 0.5;
    const maxX = box.x + box.w / 2 - PLAYER_RADIUS * 0.5;
    const minZ = box.z - box.d / 2 + PLAYER_RADIUS * 0.5;
    const maxZ = box.z + box.d / 2 - PLAYER_RADIUS * 0.5;

    const target: Vec3 = {
      x: Math.max(minX, Math.min(maxX, pos.x + dirX * MANTLE_STEP_INSET)),
      y: boxTop,
      z: Math.max(minZ, Math.min(maxZ, pos.z + dirZ * MANTLE_STEP_INSET)),
    };

    if (hasHeadroomAt(target, blocks, box.id)) {
      return target;
    }
  }

  return null;
}

function tryFindVaultTarget(
  pos: Vec3,
  forwardX: number,
  forwardZ: number,
  blocks: AABBBox[]
): Vec3 | null {
  const probeDistances = [0.35, VAULT_REACH];

  for (const dist of probeDistances) {
    const probe: Vec3 = {
      x: pos.x + forwardX * dist,
      y: pos.y,
      z: pos.z + forwardZ * dist,
    };

    for (const box of blocks) {
      const boxTop = box.y + box.h / 2;
      const heightDiff = boxTop - pos.y;
      if (heightDiff < VAULT_MIN_HEIGHT || heightDiff > VAULT_MAX_HEIGHT) {
        continue;
      }

      if (!overlapsXZ(probe, box)) continue;

      const minX = box.x - box.w / 2 + PLAYER_RADIUS * 0.5;
      const maxX = box.x + box.w / 2 - PLAYER_RADIUS * 0.5;
      const minZ = box.z - box.d / 2 + PLAYER_RADIUS * 0.5;
      const maxZ = box.z + box.d / 2 - PLAYER_RADIUS * 0.5;

      const target: Vec3 = {
        x: Math.max(minX, Math.min(maxX, pos.x + forwardX * (MANTLE_STEP_INSET + 0.25))),
        y: boxTop,
        z: Math.max(minZ, Math.min(maxZ, pos.z + forwardZ * (MANTLE_STEP_INSET + 0.25))),
      };

      if (hasHeadroomAt(target, blocks, box.id)) {
        return target;
      }
    }
  }

  return null;
}

function tryFindAutoClimbTarget(
  pos: Vec3,
  forwardX: number,
  forwardZ: number,
  wishX: number,
  wishZ: number,
  blocks: AABBBox[]
): Vec3 | null {
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen < 0.05) return null;

  const dirX = wishX / wishLen;
  const dirZ = wishZ / wishLen;

  // Solo escalar automáticamente si se avanza hacia el frente (no al retroceder o strafe puro)
  const forwardDot = dirX * forwardX + dirZ * forwardZ;
  if (forwardDot <= 0.5) return null;

  const probe: Vec3 = {
    x: pos.x + dirX * MANTLE_REACH_MARGIN,
    y: pos.y,
    z: pos.z + dirZ * MANTLE_REACH_MARGIN,
  };

  for (const box of blocks) {
    const boxTop = box.y + box.h / 2;
    const heightDiff = boxTop - pos.y;
    if (heightDiff < AUTO_CLIMB_MIN_HEIGHT || heightDiff > AUTO_CLIMB_MAX_HEIGHT) {
      continue;
    }

    if (!overlapsXZ(probe, box)) continue;

    const minX = box.x - box.w / 2 + PLAYER_RADIUS * 0.5;
    const maxX = box.x + box.w / 2 - PLAYER_RADIUS * 0.5;
    const minZ = box.z - box.d / 2 + PLAYER_RADIUS * 0.5;
    const maxZ = box.z + box.d / 2 - PLAYER_RADIUS * 0.5;

    const target: Vec3 = {
      x: Math.max(minX, Math.min(maxX, pos.x + dirX * MANTLE_STEP_INSET)),
      y: boxTop,
      z: Math.max(minZ, Math.min(maxZ, pos.z + dirZ * MANTLE_STEP_INSET)),
    };

    if (hasHeadroomAt(target, blocks, box.id)) {
      return target;
    }
  }

  return null;
}

function hasClimbableLedgeAhead(
  pos: Vec3,
  wishX: number,
  wishZ: number,
  blocks: AABBBox[]
): boolean {
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen < 0.05) return false;

  const dirX = wishX / wishLen;
  const dirZ = wishZ / wishLen;

  const probe: Vec3 = {
    x: pos.x + dirX * (MANTLE_REACH_MARGIN + 0.25),
    y: pos.y,
    z: pos.z + dirZ * (MANTLE_REACH_MARGIN + 0.25),
  };

  for (const box of blocks) {
    const boxTop = box.y + box.h / 2;
    const heightDiff = boxTop - pos.y;
    // Escalable mediante salto + trepar borde alto (entre ~0.5m y ~2.55m sobre los pies)
    if (heightDiff < 0.5 || heightDiff > 2.55) {
      continue;
    }
    if (!overlapsXZ(probe, box)) continue;

    const minX = box.x - box.w / 2 + PLAYER_RADIUS * 0.5;
    const maxX = box.x + box.w / 2 - PLAYER_RADIUS * 0.5;
    const minZ = box.z - box.d / 2 + PLAYER_RADIUS * 0.5;
    const maxZ = box.z + box.d / 2 - PLAYER_RADIUS * 0.5;

    const target: Vec3 = {
      x: Math.max(minX, Math.min(maxX, pos.x + dirX * MANTLE_STEP_INSET)),
      y: boxTop,
      z: Math.max(minZ, Math.min(maxZ, pos.z + dirZ * MANTLE_STEP_INSET)),
    };

    if (hasHeadroomAt(target, blocks, box.id)) {
      return true;
    }
  }

  return false;
}

export function stepPlayerPhysics(
  body: PlayerBodyState,
  input: MoveInput,
  blocks: AABBBox[],
  dt: number,
  fallbackSpawn: Vec3
): PhysicsStepEvents {
  const events: PhysicsStepEvents = {
    jumped: false,
    mantled: false,
    slid: false,
    vaulted: false,
    nearClimbableLedge: false,
  };
  const clampedDt = Math.min(Math.max(dt, 0), MAX_DT);
  const mobilityLevel = Math.max(0, input.mobilityLevel ?? 0);
  const drainMult = Math.max(0.5, 1 - mobilityLevel * MOBILITY_STEP);
  const regenMult = 1 + mobilityLevel * MOBILITY_STEP;

  if (body.mantleTarget) {
    tickStaminaRegen(body, clampedDt, Boolean(input.staminaBoostActive), regenMult);
    const interpRate = body.isVaulting ? 26 : 14;
    const alpha = 1 - Math.exp(-interpRate * clampedDt);
    body.position.x += (body.mantleTarget.x - body.position.x) * alpha;
    body.position.y += (body.mantleTarget.y - body.position.y) * alpha;
    body.position.z += (body.mantleTarget.z - body.position.z) * alpha;
    body.velocity = { x: 0, y: 0, z: 0 };

    const remaining = Math.hypot(
      body.mantleTarget.x - body.position.x,
      body.mantleTarget.y - body.position.y,
      body.mantleTarget.z - body.position.z
    );

    if (remaining < 0.04) {
      body.position = { ...body.mantleTarget };
      body.mantleTarget = null;
      body.grounded = true;
      if (body.isVaulting) {
        body.isVaulting = false;
        body.vaultBoostTimer = VAULT_BOOST_DURATION;
      }
    }
    return events;
  }

  const forwardX = -Math.sin(input.yaw);
  const forwardZ = -Math.cos(input.yaw);
  const rightX = Math.cos(input.yaw);
  const rightZ = -Math.sin(input.yaw);

  let wishX = forwardX * input.forward + rightX * input.right;
  let wishZ = forwardZ * input.forward + rightZ * input.right;

  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  // Vault: Shift + Espacio avanzando hacia un obstáculo bajo (<= 1.25m)
  const effectiveVaultCost = STAMINA_VAULT_COST * drainMult;
  if (
    input.sprint &&
    input.jump &&
    input.forward > 0 &&
    body.slideTimer <= 0 &&
    !body.staminaExhausted &&
    body.stamina >= effectiveVaultCost
  ) {
    const vaultTarget = tryFindVaultTarget(body.position, forwardX, forwardZ, blocks);
    if (vaultTarget && consumeBodyStamina(body, effectiveVaultCost)) {
      body.mantleTarget = vaultTarget;
      body.isVaulting = true;
      body.vaultDirX = forwardX;
      body.vaultDirZ = forwardZ;
      body.vaultBoostTimer = 0;
      body.velocity = { x: 0, y: 0, z: 0 };
      events.vaulted = true;
      return events;
    }
  }

  // Activar Slide (C / Ctrl) avanzando en el suelo
  let spentStaminaThisStep = false;
  const effectiveSlideCost = STAMINA_SLIDE_COST * drainMult;
  if (
    input.slide &&
    body.grounded &&
    input.forward > 0 &&
    body.slideTimer <= 0 &&
    !body.staminaExhausted &&
    body.stamina >= effectiveSlideCost
  ) {
    if (consumeBodyStamina(body, effectiveSlideCost)) {
      body.slideTimer = SLIDE_DURATION;
      body.slideDirX = forwardX;
      body.slideDirZ = forwardZ;
      body.vaultBoostTimer = 0;
      events.slid = true;
      spentStaminaThisStep = true;
    }
  }

  // Si el jugador salta durante un slide, cancelar slide limpiamente
  if (body.slideTimer > 0 && input.jump && body.grounded) {
    body.slideTimer = 0;
  }

  if (body.slideTimer > 0) {
    body.slideTimer = Math.max(0, body.slideTimer - clampedDt);
    const progress = 1 - body.slideTimer / SLIDE_DURATION;
    const slideSpeed = SLIDE_START_SPEED + (SLIDE_END_SPEED - SLIDE_START_SPEED) * progress;

    // Ligera capacidad de dirección lateral durante el deslizamiento
    let steerX = body.slideDirX + rightX * input.right * 0.25;
    let steerZ = body.slideDirZ + rightZ * input.right * 0.25;
    const steerLen = Math.hypot(steerX, steerZ);
    if (steerLen > EPSILON) {
      steerX /= steerLen;
      steerZ /= steerLen;
    }

    body.velocity.x = steerX * slideSpeed;
    body.velocity.z = steerZ * slideSpeed;
  } else {
    const canDrainSprint =
      input.sprint &&
      !body.staminaExhausted &&
      body.stamina > 0 &&
      wishLen > 0.1 &&
      body.grounded;

    if (canDrainSprint) {
      const drainScale = (input.staminaBoostActive ? 0.65 : 1) * drainMult;
      body.stamina = Math.max(
        0,
        body.stamina - STAMINA_SPRINT_COST_PER_SEC * drainScale * clampedDt
      );
      body.regenDelayTimer = STAMINA_REGEN_DELAY_MS / 1000;
      spentStaminaThisStep = true;
      if (body.stamina <= 0) {
        body.stamina = 0;
        body.staminaExhausted = true;
      }
    }

    const isSprinting =
      input.sprint && !body.staminaExhausted && body.stamina > 0 && wishLen > 0.1;

    if (body.vaultBoostTimer > 0) {
      body.vaultBoostTimer = Math.max(0, body.vaultBoostTimer - clampedDt);
      if (wishLen > 0.1) {
        body.velocity.x = wishX * VAULT_BOOST_SPEED;
        body.velocity.z = wishZ * VAULT_BOOST_SPEED;
      } else {
        body.velocity.x = body.vaultDirX * VAULT_BOOST_SPEED * 0.75;
        body.velocity.z = body.vaultDirZ * VAULT_BOOST_SPEED * 0.75;
      }
    } else {
      const speed = isSprinting ? SPRINT_SPEED : WALK_SPEED;
      body.velocity.x = wishX * speed;
      body.velocity.z = wishZ * speed;
    }
  }

  if (!spentStaminaThisStep) {
    tickStaminaRegen(body, clampedDt, Boolean(input.staminaBoostActive), regenMult);
  }

  if (input.jump && body.grounded) {
    body.velocity.y = JUMP_SPEED;
    body.grounded = false;
    events.jumped = true;
  }

  body.velocity.y -= GRAVITY * clampedDt;

  let hitHorizontalWall = false;

  const dx = body.velocity.x * clampedDt;
  body.position.x += dx;
  if (dx !== 0) {
    for (const box of blocks) {
      if (!overlapsY(body.position, box) || !overlapsXZ(body.position, box)) continue;
      const halfW = box.w / 2 + PLAYER_RADIUS;
      if (dx > 0) {
        body.position.x = box.x - halfW;
      } else {
        body.position.x = box.x + halfW;
      }
      body.velocity.x = 0;
      hitHorizontalWall = true;
    }
  }

  const dz = body.velocity.z * clampedDt;
  body.position.z += dz;
  if (dz !== 0) {
    for (const box of blocks) {
      if (!overlapsY(body.position, box) || !overlapsXZ(body.position, box)) continue;
      const halfD = box.d / 2 + PLAYER_RADIUS;
      if (dz > 0) {
        body.position.z = box.z - halfD;
      } else {
        body.position.z = box.z + halfD;
      }
      body.velocity.z = 0;
      hitHorizontalWall = true;
    }
  }

  // Finalizar slide limpiamente al chocar con un muro
  if (body.slideTimer > 0 && hitHorizontalWall) {
    body.slideTimer = 0;
  }

  // Auto-climb al caminar hacia bloques bajos (no durante slide)
  if (body.grounded && body.slideTimer <= 0 && input.forward > 0 && hitHorizontalWall) {
    const autoClimbTarget = tryFindAutoClimbTarget(
      body.position,
      forwardX,
      forwardZ,
      wishX,
      wishZ,
      blocks
    );
    if (autoClimbTarget) {
      body.mantleTarget = autoClimbTarget;
      body.isVaulting = false;
      body.velocity = { x: 0, y: 0, z: 0 };
      events.mantled = true;
      return events;
    }
  }

  if (!body.grounded && body.slideTimer <= 0 && (hitHorizontalWall || wishLen > 0.1)) {
    const mantleTarget = tryFindMantleTarget(body.position, wishX, wishZ, blocks);
    if (mantleTarget) {
      body.mantleTarget = mantleTarget;
      body.isVaulting = false;
      body.velocity = { x: 0, y: 0, z: 0 };
      events.mantled = true;
      return events;
    }
  }

  if ((hitHorizontalWall || !body.grounded) && wishLen > 0.1) {
    if (hasClimbableLedgeAhead(body.position, wishX, wishZ, blocks)) {
      events.nearClimbableLedge = true;
    }
  }

  const dy = body.velocity.y * clampedDt;
  body.position.y += dy;
  body.grounded = false;

  for (const box of blocks) {
    if (!overlapsXZ(body.position, box)) continue;
    const boxMinY = box.y - box.h / 2;
    const boxMaxY = box.y + box.h / 2;
    const playerMinY = body.position.y;
    const playerMaxY = body.position.y + PLAYER_HEIGHT;

    if (playerMaxY > boxMinY && playerMinY < boxMaxY) {
      if (dy <= 0) {
        body.position.y = boxMaxY;
        body.velocity.y = 0;
        body.grounded = true;
      } else {
        body.position.y = boxMinY - PLAYER_HEIGHT;
        body.velocity.y = 0;
      }
    }
  }

  if (body.position.y < -15) {
    body.position = { ...fallbackSpawn };
    body.velocity = { x: 0, y: 0, z: 0 };
    body.grounded = false;
    body.mantleTarget = null;
    body.slideTimer = 0;
    body.isVaulting = false;
    body.vaultBoostTimer = 0;
  }

  return events;
}
