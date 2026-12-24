import http from 'node:http';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@tld/shared';
import { RoomManager } from './roomManager.js';

const PORT = Number(process.env.PORT) || 3001;
const RAW_CORS_ORIGIN = process.env.CORS_ORIGIN?.trim() || '*';
const parsedCorsOrigins =
  RAW_CORS_ORIGIN === '*'
    ? []
    : RAW_CORS_ORIGIN.split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean);
const CORS_ORIGIN: string | string[] =
  RAW_CORS_ORIGIN === '*' || parsedCorsOrigins.length === 0 ? '*' : parsedCorsOrigins;

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager({
  onWorldTick: (roomCode, event) => {
    io.to(roomCode).emit('world_tick', event);
  },
  onPlayerDamaged: (roomCode, event) => {
    io.to(roomCode).emit('player_damaged', event);
  },
  onPlayerRespawned: (roomCode, event) => {
    io.to(roomCode).emit('player_respawned', event);
  },
  onPortalUnlocked: (roomCode, event) => {
    console.log(`[Sala ${roomCode}] Portal desbloqueado en ${event.sceneId}`);
    io.to(roomCode).emit('portal_unlocked', event);
  },
  onObjectiveCompleted: (roomCode, event) => {
    console.log(`[Sala ${roomCode}] Objetivo completado: ${event.label} (${event.objectiveId})`);
    io.to(roomCode).emit('objective_completed', event);
  },
  onTeamWipe: (roomCode, event) => {
    console.log(`[Sala ${roomCode}] Team Wipe — reiniciando ${event.sceneId}`);
    io.to(roomCode).emit('team_wipe', event);
  },
  onPickupConsumed: (roomCode, event) => {
    console.log(
      `[Sala ${roomCode}] Botiquín ${event.pickupId} recogido por ${event.playerName} (+${event.healAmount} HP)`
    );
    io.to(roomCode).emit('pickup_consumed', event);
  },
  onCrateOpened: (roomCode, event) => {
    console.log(
      `[Sala ${roomCode}] Caja ${event.crateId} abierta por ${event.playerName} (${event.rewardKind}, +${event.creditAmount} ₡)`
    );
    io.to(roomCode).emit('crate_opened', event);
  },
  onSceneBonusAwarded: (roomCode, summary) => {
    console.log(
      `[Sala ${roomCode}] Bonificación en ${summary.sceneId}: +${summary.creditsAwarded} ₡ (sinCaídas=${summary.noDeathBonus}, rápido=${summary.speedBonus}, cajas=${summary.allCratesBonus})`
    );
    io.to(roomCode).emit('scene_bonus_awarded', summary);
  },
  onRunCompleted: (roomCode, event) => {
    console.log(
      `[Sala ${roomCode}] ¡Victoria! Completado en ${(event.elapsedMs / 1000).toFixed(1)}s (por ${event.triggeredBy})`
    );
    io.to(roomCode).emit('run_completed', event);
  },
  onPlayerLeveledUp: (roomCode, event) => {
    console.log(
      `[Sala ${roomCode}] Jugador ${event.playerId} subió a nivel ${event.level} (pts: ${event.skillPoints})`
    );
    io.to(roomCode).emit('player_leveled_up', event);
  },
});

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'the-last-dance-server',
    uptimeSec: Math.floor(process.uptime()),
    activeRooms: roomManager.getActiveRoomCount(),
  });
});

io.on('connection', (socket) => {
  console.log(`[Socket] Conectado: ${socket.id}`);

  socket.on('join_room', (payload, ack) => {
    const result = roomManager.joinRoom(
      socket.id,
      payload?.roomCode ?? '',
      payload?.playerName ?? ''
    );

    if (!result.ok) {
      ack({ ok: false, error: result.error });
      return;
    }

    socket.join(result.roomCode);
    console.log(
      `[Sala ${result.roomCode}] ${result.player.name} (${socket.id}) entró (${result.roomState.players.length}/4)`
    );

    ack({
      ok: true,
      playerId: socket.id,
      room: result.roomState,
    });

    socket.to(result.roomCode).emit('player_joined', result.player);
    socket.to(result.roomCode).emit('room_state_updated', result.roomState);
  });

  socket.on('set_ready', (payload) => {
    const result = roomManager.setReady(socket.id, Boolean(payload?.ready));
    if (!result) return;
    io.to(result.roomCode).emit('room_state_updated', result.roomState);
  });

  socket.on('start_match', (payload) => {
    const result = roomManager.startMatch(socket.id, payload?.startingScene);
    if (!result) return;
    console.log(
      `[Sala ${result.roomCode}] Partida iniciada en ${result.roomState.sceneId} por host ${socket.id}`
    );
    io.to(result.roomCode).emit('match_started', result.roomState);
  });

  socket.on('return_to_lobby', () => {
    const result = roomManager.returnToLobby(socket.id);
    if (!result) return;
    console.log(`[Sala ${result.roomCode}] Regreso al lobby solicitado por ${socket.id}`);
    io.to(result.roomCode).emit('room_state_updated', result.roomState);
  });

  socket.on('leave_room', () => {
    const left = roomManager.leaveRoom(socket.id);
    if (!left) return;
    socket.leave(left.roomCode);
    console.log(
      `[Sala ${left.roomCode}] Salió de sala: ${socket.id} (restan ${left.remainingCount})`
    );
    socket.to(left.roomCode).emit('player_left', socket.id);
    if (left.roomState) {
      socket.to(left.roomCode).emit('room_state_updated', left.roomState);
    }
  });

  socket.on('player_move', (payload) => {
    const result = roomManager.updatePlayerTransform(socket.id, payload);
    if (!result) return;

    if (result.sceneChange) {
      console.log(
        `[Sala ${result.roomCode}] Cambio de escenario -> ${result.sceneChange.sceneId} (activado por ${result.sceneChange.triggeredBy})`
      );
      io.to(result.roomCode).emit('scene_changed', result.sceneChange);
    } else {
      socket.to(result.roomCode).emit('player_moved', result.moved);
    }
  });

  socket.on('player_attack', (payload) => {
    const result = roomManager.handlePlayerAttack(socket.id, payload);
    if (!result) return;

    for (const hit of result.hits) {
      io.to(result.roomCode).emit('enemy_hit', hit);
    }
    io.to(result.roomCode).emit('world_tick', {
      enemies: result.enemies,
      objectives: result.objectives,
      crates: result.crates,
      playerSync: result.playerSync,
      difficultyScale: result.difficultyScale,
    });
  });

  socket.on('restart_run', () => {
    const result = roomManager.restartRun(socket.id);
    if (!result) return;

    console.log(
      `[Sala ${result.roomCode}] Reinicio de partida -> scene_1 (por ${result.sceneChange.triggeredBy})`
    );
    io.to(result.roomCode).emit('scene_changed', result.sceneChange);
  });

  socket.on('buy_shop_item', (payload) => {
    const result = roomManager.buyShopItem(socket.id, payload?.itemId);
    if (!result) return;

    socket.emit('shop_purchase_result', result.event);
    if (result.event.ok && result.roomState) {
      console.log(
        `[Sala ${result.roomCode}] Compra en tienda: ${socket.id} compró ${result.event.itemId} (restan ${result.event.creditsRemaining} ₡)`
      );
      io.to(result.roomCode).emit('room_state_updated', result.roomState);
    }
  });

  socket.on('use_medkit', () => {
    const result = roomManager.useMedkit(socket.id);
    if (!result) return;

    io.to(result.roomCode).emit('room_state_updated', result.roomState);
  });

  socket.on('switch_weapon', (payload) => {
    const result = roomManager.switchWeapon(socket.id, payload?.weapon);
    if (!result) return;

    io.to(result.roomCode).emit('room_state_updated', result.roomState);
  });

  socket.on('reload_weapon', () => {
    const result = roomManager.reloadWeapon(socket.id);
    if (!result) return;

    io.to(result.roomCode).emit('room_state_updated', result.roomState);
  });

  socket.on('player_shoot', (payload) => {
    const result = roomManager.handlePlayerShoot(socket.id, payload);
    if (!result) return;

    io.to(result.roomCode).emit('shot_fired', result.shot);
    for (const hit of result.hits) {
      io.to(result.roomCode).emit('enemy_hit', hit);
    }
    io.to(result.roomCode).emit('world_tick', result.worldTick);
  });

  socket.on('upgrade_global_skill', (payload) => {
    const result = roomManager.upgradeGlobalSkill(socket.id, payload?.branch);
    if (!result) return;

    socket.emit('skill_upgrade_result', result.event);
    if (result.event.ok && result.roomState) {
      console.log(
        `[Sala ${result.roomCode}] Habilidad global mejorada: ${socket.id} -> ${result.event.id}`
      );
      io.to(result.roomCode).emit('room_state_updated', result.roomState);
    }
  });

  socket.on('upgrade_weapon', (payload) => {
    const result = roomManager.upgradeWeapon(socket.id, payload?.weaponId);
    if (!result) return;

    socket.emit('skill_upgrade_result', result.event);
    if (result.event.ok && result.roomState) {
      console.log(
        `[Sala ${result.roomCode}] Arma mejorada: ${socket.id} -> ${result.event.id}`
      );
      io.to(result.roomCode).emit('room_state_updated', result.roomState);
    }
  });

  socket.on('disconnect', () => {
    const left = roomManager.leaveRoom(socket.id);
    if (left) {
      console.log(
        `[Sala ${left.roomCode}] Desconectado: ${socket.id} (restan ${left.remainingCount})`
      );
      socket.to(left.roomCode).emit('player_left', socket.id);
      if (left.roomState) {
        socket.to(left.roomCode).emit('room_state_updated', left.roomState);
      }
    } else {
      console.log(`[Socket] Desconectado: ${socket.id}`);
    }
  });
});

function shutdown(): void {
  roomManager.disposeAll();
  httpServer.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(
    `Servidor autoritativo escuchando en http://0.0.0.0:${PORT} (CORS: ${RAW_CORS_ORIGIN})`
  );
});
