import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  CrateOpenedEvent,
  EnemyHitEvent,
  GlobalSkillBranch,
  JoinRoomAck,
  LevelBonusSummary,
  ObjectiveCompletedEvent,
  PickupConsumedEvent,
  PlayerAttackPayload,
  PlayerDamagedEvent,
  PlayerLeveledUpEvent,
  PlayerMovedEvent,
  PlayerRespawnedEvent,
  PlayerShootPayload,
  PlayerState,
  PlayerTransformPayload,
  PortalUnlockedEvent,
  RoomState,
  RunCompletedEvent,
  SceneChangeEvent,
  SceneId,
  ServerToClientEvents,
  ShopItemId,
  ShopPurchaseResultEvent,
  ShotFiredEvent,
  SkillUpgradeResultEvent,
  TeamWipeEvent,
  WeaponId,
  WorldTickEvent,
} from '@tld/shared';

export interface SocketClientCallbacks {
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
  onRoomStateUpdated?: (room: RoomState) => void;
  onMatchStarted?: (room: RoomState) => void;
  onPlayerJoined?: (player: PlayerState) => void;
  onPlayerLeft?: (playerId: string) => void;
  onPlayerMoved?: (event: PlayerMovedEvent) => void;
  onSceneChanged?: (event: SceneChangeEvent) => void;
  onWorldTick?: (event: WorldTickEvent) => void;
  onPlayerDamaged?: (event: PlayerDamagedEvent) => void;
  onPlayerRespawned?: (event: PlayerRespawnedEvent) => void;
  onEnemyHit?: (event: EnemyHitEvent) => void;
  onPortalUnlocked?: (event: PortalUnlockedEvent) => void;
  onObjectiveCompleted?: (event: ObjectiveCompletedEvent) => void;
  onTeamWipe?: (event: TeamWipeEvent) => void;
  onPickupConsumed?: (event: PickupConsumedEvent) => void;
  onCrateOpened?: (event: CrateOpenedEvent) => void;
  onSceneBonusAwarded?: (summary: LevelBonusSummary) => void;
  onRunCompleted?: (event: RunCompletedEvent) => void;
  onShopPurchaseResult?: (event: ShopPurchaseResultEvent) => void;
  onShotFired?: (event: ShotFiredEvent) => void;
  onSkillUpgradeResult?: (event: SkillUpgradeResultEvent) => void;
  onPlayerLeveledUp?: (event: PlayerLeveledUpEvent) => void;
}

const DEFAULT_SERVER_URL =
  import.meta.env.VITE_SERVER_URL?.trim() ||
  `http://${window.location.hostname}:3001`;

export class GameSocketClient {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents>;

  constructor(callbacks: SocketClientCallbacks, serverUrl = DEFAULT_SERVER_URL) {
    this.socket = io(serverUrl, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
    });

    this.socket.on('connect', () => {
      callbacks.onConnect?.();
    });

    this.socket.on('disconnect', (reason) => {
      callbacks.onDisconnect?.(reason);
    });

    this.socket.on('room_state_updated', (room) => {
      callbacks.onRoomStateUpdated?.(room);
    });

    this.socket.on('match_started', (room) => {
      callbacks.onMatchStarted?.(room);
    });

    this.socket.on('player_joined', (player) => {
      callbacks.onPlayerJoined?.(player);
    });

    this.socket.on('player_left', (playerId) => {
      callbacks.onPlayerLeft?.(playerId);
    });

    this.socket.on('player_moved', (event) => {
      callbacks.onPlayerMoved?.(event);
    });

    this.socket.on('scene_changed', (event) => {
      callbacks.onSceneChanged?.(event);
    });

    this.socket.on('world_tick', (event) => {
      callbacks.onWorldTick?.(event);
    });

    this.socket.on('player_damaged', (event) => {
      callbacks.onPlayerDamaged?.(event);
    });

    this.socket.on('player_respawned', (event) => {
      callbacks.onPlayerRespawned?.(event);
    });

    this.socket.on('enemy_hit', (event) => {
      callbacks.onEnemyHit?.(event);
    });

    this.socket.on('portal_unlocked', (event) => {
      callbacks.onPortalUnlocked?.(event);
    });

    this.socket.on('objective_completed', (event) => {
      callbacks.onObjectiveCompleted?.(event);
    });

    this.socket.on('team_wipe', (event) => {
      callbacks.onTeamWipe?.(event);
    });

    this.socket.on('pickup_consumed', (event) => {
      callbacks.onPickupConsumed?.(event);
    });

    this.socket.on('crate_opened', (event) => {
      callbacks.onCrateOpened?.(event);
    });

    this.socket.on('scene_bonus_awarded', (summary) => {
      callbacks.onSceneBonusAwarded?.(summary);
    });

    this.socket.on('run_completed', (event) => {
      callbacks.onRunCompleted?.(event);
    });

    this.socket.on('shop_purchase_result', (event) => {
      callbacks.onShopPurchaseResult?.(event);
    });

    this.socket.on('shot_fired', (event) => {
      callbacks.onShotFired?.(event);
    });

    this.socket.on('skill_upgrade_result', (event) => {
      callbacks.onSkillUpgradeResult?.(event);
    });

    this.socket.on('player_leveled_up', (event) => {
      callbacks.onPlayerLeveledUp?.(event);
    });
  }

  get connected(): boolean {
    return this.socket.connected;
  }

  joinRoom(roomCode: string, playerName: string): Promise<JoinRoomAck> {
    return new Promise((resolve) => {
      if (!this.socket.connected) {
        resolve({
          ok: false,
          error: 'No hay conexión con el servidor. Verifica que el servidor esté encendido.',
        });
        return;
      }

      this.socket.timeout(5000).emit(
        'join_room',
        { roomCode, playerName },
        (err, response) => {
          if (err || !response) {
            resolve({
              ok: false,
              error: 'El servidor no respondió a tiempo.',
            });
            return;
          }
          resolve(response);
        }
      );
    });
  }

  sendTransform(payload: PlayerTransformPayload): void {
    if (!this.socket.connected) return;
    this.socket.emit('player_move', payload);
  }

  sendAttack(payload: PlayerAttackPayload): void {
    if (!this.socket.connected) return;
    this.socket.emit('player_attack', payload);
  }

  sendRestartRun(): void {
    if (!this.socket.connected) return;
    this.socket.emit('restart_run');
  }

  sendSetReady(ready: boolean): void {
    if (!this.socket.connected) return;
    this.socket.emit('set_ready', { ready });
  }

  sendStartMatch(startingScene?: SceneId): void {
    if (!this.socket.connected) return;
    this.socket.emit('start_match', startingScene ? { startingScene } : undefined);
  }

  sendLeaveRoom(): void {
    if (!this.socket.connected) return;
    this.socket.emit('leave_room');
  }

  sendReturnToLobby(): void {
    if (!this.socket.connected) return;
    this.socket.emit('return_to_lobby');
  }

  sendBuyShopItem(itemId: ShopItemId): void {
    if (!this.socket.connected) return;
    this.socket.emit('buy_shop_item', { itemId });
  }

  sendUseMedkit(): void {
    if (!this.socket.connected) return;
    this.socket.emit('use_medkit');
  }

  sendSwitchWeapon(weapon: WeaponId): void {
    if (!this.socket.connected) return;
    this.socket.emit('switch_weapon', { weapon });
  }

  sendPlayerShoot(payload: PlayerShootPayload): void {
    if (!this.socket.connected) return;
    this.socket.emit('player_shoot', payload);
  }

  sendReloadWeapon(): void {
    if (!this.socket.connected) return;
    this.socket.emit('reload_weapon');
  }

  sendUpgradeGlobalSkill(branch: GlobalSkillBranch): void {
    if (!this.socket.connected) return;
    this.socket.emit('upgrade_global_skill', { branch });
  }

  sendUpgradeWeapon(weaponId: WeaponId): void {
    if (!this.socket.connected) return;
    this.socket.emit('upgrade_weapon', { weaponId });
  }

  disconnect(): void {
    this.socket.removeAllListeners();
    this.socket.disconnect();
  }
}
