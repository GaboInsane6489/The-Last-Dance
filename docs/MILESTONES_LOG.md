# Registro Histórico de Hitos — The Last Dance

Bitácora concisa de cada corte vertical completado, lo validado en pruebas y los ajustes clave aplicados.

---

## Hito 1 — Fundación Multijugador y Movimiento 3D
- **Objetivo**: Levantar el monorepo base con movimiento en primera persona, colisiones AABB y sincronización cooperativa en tiempo real para hasta 4 jugadores.
- **Qué se construyó**:
  - Monorepo npm (`shared/`, `server/`, `client/`) con tipado compartido en `@tld/shared`.
  - Servidor autoritativo Node.js + Express + Socket.io con `RoomManager` (salas por código, máximo 4 jugadores, colores distintos).
  - Motor cliente Three.js (`GameEngine`) con `PointerLockControls`, físicas AABB locales (`physics.ts`: caminar, correr, salto) y envío de transformaciones a `20 Hz`.
  - Separación estricta: React (`App.tsx`) únicamente para Lobby y HUD, conectado vía `SessionController`.
  - Escenarios iniciales con bloques AABB y cambio sincronizado de nivel mediante `TriggerZone`.
- **Qué se validó**:
  - Compilación y typecheck limpios en los 3 paquetes.
  - Entrada simultánea de múltiples clientes en una misma sala, movimiento fluido con interpolación y transición sincronizada entre escenarios.
- **Ajustes clave**:
  - Filtrado de paquetes de movimiento redundantes (`hasTransformChanged`) y saneamiento de coordenadas/límites en servidor.

---

## Hito 2 — Parkour Básico, Combate Melee e IA Autoritativa
- **Objetivo**: Añadir verticalidad jugable y el primer bucle de combate cooperativo contra enemigos controlados por el servidor.
- **Qué se construyó**:
  - **Parkour básico (*Ledge Mantle*)** en `physics.ts` para trepar bordes de plataformas automáticamente al saltar hacia ellos.
  - **Combate melee (`light`)** con validación autoritativa en servidor (cono frontal, alcance, cooldown, daño, empuje y aturdimiento).
  - **IA enemiga (`runner`)** en el tick loop del servidor a `10 Hz` (`world_tick`), con persecución al jugador vivo más cercano, separación entre enemigos y resolución contra bloques AABB.
  - Sistema de salud del jugador (`100 HP`), daño recibido (`player_damaged`), respawn individual (`5 s`) y **portal bloqueado** hasta eliminar a todos los enemigos (`portal_unlocked`).
- **Qué se validó**:
  - Combate melee sincronizado entre varios jugadores, barras de vida sobre enemigos y desbloqueo del portal al despejar el escenario.
- **Ajustes clave**:
  - Colisión y empuje de enemigos acotados a `ARENA_BOUND` para evitar que salgan del mapa.

---

## Hito 3 — Supervivencia Cooperativa, Botiquines y Feedback Audiovisual
- **Objetivo**: Cerrar las reglas de supervivencia en equipo y mejorar la respuesta sensorial del juego.
- **Qué se construyó**:
  - **`team_wipe`**: si todos los jugadores de la sala caen, el servidor reinicia automáticamente el escenario actual (jugadores, enemigos, botiquines y portal).
  - **Guarda `roundGeneration`** en `RoomManager` para eliminar condiciones de carrera con timers de respawn pendientes tras cambios de escena o wipes.
  - **Botiquines (`pickups`)** de un solo uso (`+40 HP`) recogidos por proximidad solo cuando al jugador le falta vida.
  - **Feedback audiovisual inicial**: `SoundManager` con síntesis Web Audio (sin assets externos), viñeta roja de daño, *camera shake*, flash de impacto en enemigos y botón de silencio (`Sonido: ON/OFF`).
- **Qué se validó**:
  - Pruebas de `team_wipe` en solitario y cooperativo, curación con botiquines y ausencia de respawns fantasma tras reinicios rápidos.
- **Ajustes clave**:
  - Limpieza estricta de timers y listeners en `dispose()` tanto en cliente como en servidor.

---

## Hito 4 — Vertical Slice Completo (3 Escenarios, Brute, Patada y Victoria)
- **Objetivo**: Completar una partida entera de principio a fin con progresión de dificultad, variedad táctica en combate y condición de victoria rejugable.
- **Qué se construyó**:
  - **3 escenarios progresivos** en `shared/src/levels.ts`: *Patio Vertical* (`scene_1`), *Azoteas al Atardecer* (`scene_2`) y *Torre de Extracción* (`scene_3`).
  - **Nuevo enemigo pesado (`brute`)**: `220 HP`, mayor tamaño/daño y resistencia al empuje ligero (`lightKnockbackScale: 0.3`).
  - **Ataque secundario Patada (`kick`, `E` / Clic Der.)**: cooldown independiente (`2500 ms`), indicador de recarga en HUD, *FOV punch*, alto empuje (`5.5`, escala `0.85` contra Brutes) y aturdimiento de `900 ms`.
  - **Extracción final y victoria (`run_completed`)** con cronómetro de partida y botón sincronizado **Jugar de nuevo (`restart_run`)**.
- **Qué se validó**:
  - Partida completa de `scene_1` → `scene_2` → `scene_3` → pantalla de victoria → reinicio limpio a `scene_1`.
  - `npm.cmd run typecheck` y `npm.cmd run build` sin errores.
- **Ajustes clave**:
  - Separación de mapas de cooldown en servidor (`lastLightAttackByPlayer` y `lastKickAttackByPlayer`) para permitir combos rápidos golpe + patada.

---

## Hito 5 — Fix de Audio de Combate, Hitmarker, Onboarding y Documentación Viva
- **Objetivo**: Corregir el problema de audio de combate detectado en playtest, reforzar el feedback visual de impacto, facilitar el onboarding de controles y establecer la documentación viva del proyecto.
- **Qué se construyó**:
  - **Fix de raíz del audio de combate**: desbloqueo global del `AudioContext` ante gestos de usuario y síntesis Web Audio en capas más audibles y claras para golpe, patada, impacto y baja enemiga.
  - **Feedback visual de combate**: *hitmarker* en la mira al confirmar impacto autoritativo (`enemy_hit`) y números de daño flotantes.
  - **Onboarding en partida**: leyenda compacta de controles alternable con la tecla `H` y pistas contextuales no invasivas.
  - **Documentación viva (`docs/`)**: creación de `ARCHITECTURE_AND_LOGIC.md`, `MILESTONES_LOG.md`, `ROADMAP.md` y `METHODOLOGY.md`.
- **Qué se validó**:
  - Verificación de constantes y contratos de `docs/` directamente contra `shared/`, `server/` y `client/`.
  - Compuertas `npm.cmd run typecheck`, `npm.cmd run build` y prueba en navegador del audio de combate, hitmarker y leyenda `H`.
- **Ajustes clave**:
  - Separación de trabajo en paralelo mediante subagente de código y subagente de documentación para evitar conflictos de edición.

---

## Hito 6 — Lobby Real Pre-Partida, Host, Invitación por Enlace, Estadísticas y Auto-Climb
- **Objetivo**: Introducir una sala de espera cooperativa previa al inicio de la partida con gestión de Host, invitación directa mediante enlace `?room=CODIGO`, seguimiento autoritativo de estadísticas por jugador y escalado automático fluido (*auto-climb*) sobre obstáculos bajos.
- **Qué se construyó**:
  - **`shared/`**:
    - Nuevos contratos de fase de sala (`RoomPhase = 'lobby' | 'playing' | 'victory'`) y estadísticas autoritativas (`PlayerMatchStats`: `kills`, `damageDealt`, `deaths`, `healsUsed`).
    - Ampliación de `PlayerState` (estado `isReady` y estadísticas de partida) y `RoomState` (`phase`, identificador de Host y resumen de estado).
    - Nuevos eventos de red en `ClientToServerEvents` (`set_ready`, `start_match`, `leave_room`, `return_to_lobby`) y `ServerToClientEvents` (`room_state_updated`, `match_started`, y `run_completed` enriquecido con estadísticas finales).
  - **`server/`**:
    - Ciclo de vida de sala controlado por `RoomPhase`: el tick loop (`10 Hz`) permanece pausado en `'lobby'` y `'victory'` y solo arranca al iniciar la partida (`match_started`).
    - Asignación del rol de **Host** al primer jugador y transferencia automática al siguiente jugador más antiguo cuando el Host se desconecta o emite `leave_room`.
    - Regla de incorporación a partida en curso (*mid-match join*): entrar en fase `'playing'` genera al jugador vivo en el escenario actual con estadísticas en cero sin reiniciar la sala; entrar en fase `'victory'` muestra directamente el marcador de victoria.
    - Contabilización autoritativa en `RoomManager` de `kills`, `damageDealt`, `deaths` y `healsUsed`, enviada al completar la extracción en `run_completed`.
    - Soporte para volver al lobby (`return_to_lobby`) y reiniciar partida sincronizada.
  - **`client/`**:
    - Pantalla de **Lobby real pre-partida** en `App.tsx` conectada vía `SessionController`: lista de jugadores con color, badge de Host, indicador de estado `Listo`, botones de *Listo*, *Iniciar partida* (solo Host) y *Salir de la sala*.
    - **Invitación por enlace (`?room=CODIGO`)**: prellenado automático del código de sala desde la URL y botón para copiar el enlace de invitación al portapapeles.
    - **Marcador de estadísticas en victoria**: tabla de resultados con `kills`, `damageDealt`, `deaths` y `healsUsed` por jugador, junto con opciones para reiniciar o volver al lobby.
    - **Auto-climb en `client/src/game/physics.ts`**: al estar en el suelo (`grounded`), avanzar intencionalmente (`input.forward > 0`) y chocar frontalmente contra un bloque de hasta `1.15 m` (`AUTO_CLIMB_MAX_HEIGHT`) con espacio libre superior (*headroom*), el jugador trepa suavemente reutilizando la interpolación `mantleTarget`.
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Flujo completo de lobby pre-partida: creación de sala, entrada mediante `?room=CODIGO`, cambio de estado `set_ready`, inicio por Host (`start_match`), transferencia automática de Host al desconectar, entrada *mid-match*, tabla de estadísticas en `run_completed`, retorno al lobby (`return_to_lobby`) y *auto-climb* sobre obstáculos `<= 1.15 m`.
- **Ajustes clave**:
  - Mantener el tick loop detenido durante `'lobby'` y `'victory'` evita consumo innecesario de CPU y daño/movimiento fantasma antes de que el Host inicie la partida.
  - Exigir `grounded` y `input.forward > 0` junto con comprobación de *headroom* en el *auto-climb* evita trepadas accidentales al rozar paredes lateralmente o retroceder.

---

## Hito 7 — Stamina, Slide, Vault y Plataforma de Inicio Segura
- **Objetivo**: Añadir profundidad rítmica al parkour y al combate mediante un sistema de stamina local, maniobras de *slide* y *vault*, feedback sonoro/HUD dedicado y plataformas de inicio elevadas seguras en los 3 escenarios.
- **Qué se construyó**:
  - **Plataformas de inicio elevadas seguras (`shared/src/levels.ts`)**: los puntos de aparición se sitúan ahora sobre plataformas elevadas en `scene_1` (`3.2 m`), `scene_2` (`3.4 m`) y `scene_3` (`3.6 m`), fuera del alcance vertical de ataque enemigo (`|dy| <= 1.9 m`), permitiendo a los jugadores orientarse con seguridad antes de lanzarse a la arena.
  - **Sistema de Stamina local en cliente (`client/src/game/physics.ts`, `GameEngine.ts`)**: recurso de `100` puntos (`MAX_STAMINA = 100`) consumido por sprint (`24/s`), *slide* (`24`), *vault* (`18`) y patada (`22`), con demora de regeneración (`700 ms`), recuperación continua (`28/s`) y umbral mínimo de reanudación (`20`).
  - **Deslizamiento (*Slide*, `C` / `ControlLeft`)**: ráfaga direccional de `0.55 s` con velocidad inicial de `12.8 m/s` en decaimiento, descenso de altura de cámara a `0.9 m`, aumento temporal de FOV y supresión de *auto-climb* durante la maniobra.
  - **Salto de obstáculos (*Vault*, `Shift + Espacio`)**: al impulsarse contra bloques bajos de hasta `1.25 m`, ejecuta un *mantle* acelerado con impulso de avance (*forward carry impulse*) para mantener el flujo de movimiento.
  - **Audio procedural (`SoundManager`)**: nuevos efectos sintetizados `playSlide` y `playVault` integrados al dispararse cada maniobra.
  - **HUD (`client/src/ui/App.tsx`, `SessionController`)**: barra de stamina en tiempo real y actualización de la leyenda de controles (`H`) con *Slide* y *Vault*.
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Comportamiento de plataformas seguras al inicio/respawn, consumo y regeneración de stamina, ejecución de *slide* y *vault*, reproducción de `playSlide`/`playVault` y actualización de la barra de stamina en HUD.
- **Ajustes clave**:
  - La stamina se simula localmente en el cliente para ofrecer respuesta instantánea sin inflar el tick autoritativo de `10 Hz` del servidor; caminar, saltar y *auto-climb* permanecen gratuitos con `0` stamina para no bloquear nunca la movilidad básica.
  - El *slide* suprime temporalmente el *auto-climb* para evitar enganches involuntarios al deslizarse junto a obstáculos bajos.

---

## Hito 8 — Motor de Microobjetivos Reutilizable
- **Objetivo**: Sustituir la condición fija de "eliminar a todos los enemigos" por un motor declarativo y autoritativo de microobjetivos reutilizable por escenario, añadiendo variedad táctica y exploración vertical antes de desbloquear el portal.
- **Qué se construyó**:
  - **Contratos y definiciones declarativas (`shared/src/types.ts`, `shared/src/levels.ts`)**:
    - Nuevos tipos `ObjectiveType = 'eliminate_enemies' | 'collect_items' | 'hold_zone'`, `ObjectiveDefinition` y `ObjectiveState`, junto con las constantes `OBJECTIVE_ITEM_PICKUP_RADIUS = 1.6` y `HOLD_ZONE_DECAY_RATE = 0.25`.
    - Inclusión de `objectives: ObjectiveState[]` en `RoomState`, `WorldTickEvent`, `SceneChangeEvent` y `TeamWipeEvent`, más el nuevo evento `objective_completed` en `ServerToClientEvents`.
    - Configuración declarativa por escenario en `LEVELS`:
      - **`scene_1` (*Patio Vertical*)**: eliminar 4 infectados (`eliminate_enemies`).
      - **`scene_2` (*Azoteas al Atardecer*)**: eliminar 5 infectados (`eliminate_enemies`) + recoger 2 baterías elevadas (`collect_items`).
      - **`scene_3` (*Torre de Extracción*)**: eliminar 6 infectados (`eliminate_enemies`) + sostener zona de control durante `8 s` en la plataforma central (`hold_zone`).
  - **Evaluación autoritativa en servidor (`server/src/roomManager.ts`)**:
    - Evaluación continua de todos los microobjetivos dentro del tick loop de `10 Hz` (`SERVER_TICK_MS = 100 ms`), emitiendo `objective_completed` al completarse cada uno y sincronizando el progreso en `world_tick`.
    - Prevención estricta de doble conteo: los ítems de `collect_items` se marcan con flag `collected` y el progreso se recalcula con `.filter(i => i.collected).length`; en `hold_zone`, se evalúa con un único `.some(...)` por tick (evitando sumar múltiples jugadores simultáneos en el mismo tick), se bloquea permanentemente al llegar a `completed` y decae a razón de `HOLD_ZONE_DECAY_RATE` (`0.25`) si no hay jugadores vivos dentro.
    - Nueva regla de desbloqueo de portal: `portalUnlocked` pasa a `true` únicamente cuando `objectives.every(o => o.completed)`.
  - **Visuals 3D, Audio y HUD (`client/`)**:
    - Renderizado 3D en `GameEngine` para ítems coleccionables (balizas/baterías con animación y desaparición al recogerse) y zonas de control (`hold_zone`) con anillo/indicador visual de progreso y estado activo/completado.
    - Nuevos efectos procedurales en `SoundManager`: `playObjectivePickup` (al recoger un ítem de objetivo) y `playObjectiveComplete` (al completar un microobjetivo).
    - Checklist de microobjetivos en tiempo real en el HUD (`App.tsx` vía `SessionController`) mostrando progreso numérico/porcentual y marca de completado por cada objetivo del escenario.
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Progresión completa con los 3 tipos declarativos (`eliminate_enemies`, `collect_items`, `hold_zone`), desbloqueo del portal solo cuando todos los objetivos están completados, reinicio limpio en `team_wipe` / cambio de escena, visuals 3D, sonidos `playObjectivePickup`/`playObjectiveComplete` y checklist en HUD.
- **Ajustes clave**:
  - Centralizar el progreso de `collect_items` mediante `.filter(i => i.collected).length` y el avance de `hold_zone` con un único `.some(...)` por tick más bloqueo `completed` garantiza inmunidad frente a dobles conteos en cooperativo con varios jugadores simultáneos.

---

## Hito 9 — Escenarios Más Grandes y Nuevos Mapas `scene_4` y `scene_5`
- **Objetivo**: Ampliar la escala de las arenas existentes para dar mayor protagonismo al parkour avanzado (*slide*, *vault*, *auto-climb*) y extender la campaña cooperativa hasta 5 escenarios completos con soporte dinámico de límites y orientación visual a larga distancia.
- **Qué se construyó**:
  - **Expansión de mapas y campaña de 5 escenarios (`shared/src/types.ts`, `shared/src/levels.ts`)**:
    - Ampliación de `SceneId` a `'scene_1' | 'scene_2' | 'scene_3' | 'scene_4' | 'scene_5'` y adición de límites rectangulares por nivel (`level.bounds`).
    - Rediseño y expansión de los 3 mapas originales con múltiples rutas verticales y cobertura: **`scene_1` (*Patio Vertical*, `36m × 36m`)**, **`scene_2` (*Azoteas al Atardecer*, `44m × 40m`)** y **`scene_3` (*Torre de Extracción*, `46m × 46m`, ahora enlazada a `scene_4`)**.
    - Creación de **`scene_4` (*Estacionamiento Subterráneo*, `52m × 42m`)**: arena amplia de pilares, rampas y plataformas con 6 `runner` + 2 `brute`, 3 botiquines y 3 microobjetivos (`eliminate_enemies`: 8, `collect_items`: 3 fusibles, `hold_zone`: 6s).
    - Creación de **`scene_5` (*Puente de Evacuación*, `34m × 68m`)**: nuevo final de campaña en formato corredor largo con 7 `runner` + 3 `brute`, 3 botiquines y 3 microobjetivos (`eliminate_enemies`: 10, `collect_items`: 2 balizas, `hold_zone`: 10s), culminando en la Extracción Final (`targetScene: null` → Victoria).
  - **Límites dinámicos en servidor (`server/src/roomManager.ts`)**:
    - Sustitución del límite fijo `ARENA_BOUND` por `level.bounds` (`minX`/`maxX`/`minZ`/`maxZ`) para el clamping de jugadores, movimiento de IA y resolución de empuje, adaptándose tanto a arenas cuadradas como a mapas asimétricos o largos como `scene_5`.
  - **Orientación visual y Lobby (`client/src/game/GameEngine.ts`, `client/src/ui/App.tsx`)**:
    - Ajuste de la niebla de escena (*fog*) a las nuevas distancias de visión y adición de **balizas verticales de navegación** (haces de luz verticales sobre objetivos coleccionables, zonas de control y portal) para facilitar la lectura espacial en mapas amplios.
    - Selector dinámico de los **5 mapas** en el Lobby para iniciar o probar directamente cualquier escenario de la campaña.
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Pruebas funcionales de los 5 escenarios, clamping dinámico con `level.bounds`, visibilidad de balizas verticales y niebla ajustada, progresión `scene_1` → `scene_5` → Victoria y selección directa de mapas desde el Lobby.
- **Ajustes clave**:
  - Reemplazar `ARENA_BOUND` fijo por `level.bounds` por escenario elimina los recortes artificiales en mapas rectangulares (`44m × 40m`, `52m × 42m`, `34m × 68m`) y permite añadir futuros mapas con cualquier proporción sin tocar la lógica del servidor.
  - Las balizas verticales de navegación reducen la desorientación en arenas grandes sin saturar el HUD 2D.

---

## Hito 10 — Recompensas, Moneda de Sesión, Bonus de Escenario y Cajas de Suministros
- **Objetivo**: Premiar la exploración, la eficiencia táctica y el trabajo en equipo mediante una moneda de sesión autoritativa (`credits`), cajas de suministros interactivas sin fricción y bonus de cierre de escenario, sentando la base económica para la futura Tienda de Sesión.
- **Qué se construyó**:
  - **Contratos y constantes económicas (`shared/src/types.ts`, `shared/src/levels.ts`)**:
    - Nuevos tipos `CrateRewardKind = 'credits' | 'medkit_and_credits' | 'bonus_boost'`, `SupplyCrateState`, `LevelBonusSummary` (`noDeathBonus`, `speedBonus`, `allCratesBonus`) y `PlayerTickSync`.
    - Extensión de `PlayerMatchStats` con `credits` y `cratesOpened`, y de `PlayerState` con `damageBoostRemainingMs` para sincronizar el estado del potenciador temporal de daño.
    - Constantes de balance autoritativas: `CREDITS_PER_RUNNER = 15`, `CREDITS_PER_BRUTE = 40`, `CREDITS_PER_OBJECTIVE = 30`, `BONUS_NO_DEATH_CREDITS = 50`, `BONUS_SPEED_CREDITS = 40`, `BONUS_ALL_CRATES_CREDITS = 35`, `CRATE_OPEN_RADIUS = 1.7`, `BOOST_DURATION_MS = 12000` y `BOOST_DAMAGE_MULTIPLIER = 1.25`.
    - Nuevos eventos de red `crate_opened` y `scene_bonus_awarded` en `ServerToClientEvents`, además de cajas de suministros (`supplyCrates`) distribuidas estratégicamente en rutas secundarias de los 5 escenarios.
  - **Economía, cajas y bonus autoritativos en servidor (`server/src/roomManager.ts`)**:
    - Apertura automática por proximidad (`CRATE_OPEN_RADIUS = 1.7 m`) evaluada en servidor para no interferir con los controles de combate (`Clic Izq/F` y `Clic Der/E`).
    - Recompensas diferenciadas al abrir una caja: créditos directos (`credits`), curación + créditos (`medkit_and_credits`) o potenciador temporal de daño (`bonus_boost`: `+25%` de daño durante `12 s`, `BOOST_DAMAGE_MULTIPLIER = 1.25`, `BOOST_DURATION_MS = 12000`).
    - Acumulación autoritativa de `credits` por bajas (`runner` / `brute`), microobjetivos completados y cajas abiertas, más cálculo de `LevelBonusSummary` al cerrar cada escenario (`noDeathBonus`, `speedBonus` y `allCratesBonus`) emitido mediante `scene_bonus_awarded`.
  - **Visuals 3D, Audio y HUD (`client/`)**:
    - Renderizado 3D en `GameEngine` de **cajas de suministros doradas** con destaque visual y transición al abrirse.
    - Nuevos efectos sintetizados en `SoundManager`: `playCrateOpen` (apertura de caja) y `playBonus` (bonus de escenario / potenciador).
    - HUD en partida (`App.tsx` vía `SessionController`) con contador de `credits` en tiempo real, indicador activo de buff de daño (`+25%` con cuenta regresiva), notificaciones de bonus de escenario y columnas de créditos y cajas abiertas (`credits`, `cratesOpened`) en la tabla de Victoria.
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Apertura automática de cajas a `1.7 m` sin conflictos de teclado/ratón, aplicación del multiplicador `+25%` durante `12 s`, suma autoritativa de créditos y bonus de cierre de escenario, visuals 3D dorados, audio `playCrateOpen`/`playBonus` y marcador final en Victoria.
- **Ajustes clave**:
  - Elegir apertura automática por proximidad (`1.7 m`) elimina cualquier colisión de teclas con el combate (`Clic Izq/F` y `Clic Der/E`) y mantiene fluido el ritmo de parkour al saquear rutas secundarias.
  - Mantener toda la economía (`credits`, `cratesOpened`, `damageBoostRemainingMs` y `LevelBonusSummary`) 100% autoritativa en servidor deja el contrato listo para conectar la Tienda de Sesión en Hito 11 sin refactors.

---

## Hito 11 — Escalado Dinámico por Jugadores, Drop-in Cooperativo Pulido y High Ledge Grab
- **Objetivo**: Ajustar automáticamente la dificultad cooperativa de 1 a 4 jugadores, pulir la incorporación en partida en curso (*drop-in*) con sincronización completa y mejorar la fluidez del parkour vertical permitiendo escalar bloques altos tras un salto.
- **Qué se construyó**:
  - **Escalado dinámico de dificultad (`shared/src/types.ts`, `server/src/roomManager.ts`)**:
    - Nuevo contrato `DifficultyScale` y función determinista `getCoopDifficultyScaling(playerCount)` de `1J` a `4J` (`1J`: `1.0x` HP / `1.0x` daño / `+0` corredores extra; `2J`: `1.15x` / `1.08x` / `+1`; `3J`: `1.3x` / `1.15x` / `+2`; `4J`: `1.45x` / `1.22x` / `+3`).
    - Ajuste dinámico en servidor de la salud máxima, daño enemigo y cantidad de corredores extra según los jugadores conectados en la sala, sincronizado en `RoomState.difficultyScale`.
  - **Drop-in cooperativo pulido (`server/src/roomManager.ts`, `client/`)**:
    - Al unirse a una sala en fase `'playing'`, el jugador aparece vivo sobre la plataforma elevada segura del escenario actual recibiendo el snapshot completo de la partida (`enemies`, `objectives`, `pickups`, `crates`, `portalUnlocked` y `difficultyScale`).
    - El servidor recalcula el escalado de dificultad de la sala al entrar o salir jugadores **sin eliminar ni reiniciar enemigos ya dañados** en combate, y notifica al equipo mediante un *toast* de dificultad ajustada.
  - **High Ledge Grab (`client/src/game/physics.ts`)**:
    - Ampliación del umbral de trepado aéreo a `MANTLE_MAX_HEIGHT_DIFF = 1.15 m` con margen de alcance `MANTLE_REACH_MARGIN = 0.32 m` en el aire, permitiendo escalar suavemente bloques de `~2.2 m–2.5 m` tras un salto.
  - **Lobby y HUD (`client/src/ui/App.tsx`, `SessionController`)**:
    - Badge de dificultad dinámica visible tanto en el Lobby (previsualizando el escalado según los jugadores en sala) como en el HUD durante la partida, acompañado de notificaciones *toast* ante cambios de dificultad por *drop-in* o salida de compañeros.
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Cálculo exacto de `getCoopDifficultyScaling(1..4)`, entrada *drop-in* en spawn elevado con sincronización completa de entidades sin borrar enemigos dañados, *toast* y badges de dificultad en Lobby/HUD, y escalado fluido de bloques de `~2.2 m–2.5 m` con High Ledge Grab.
- **Ajustes clave**:
  - Preservar los enemigos ya dañados al recalcular el escalado en un *drop-in* evita reiniciar el progreso de combate del equipo mientras se actualiza la dificultad de forma justa.
  - Elevar `MANTLE_MAX_HEIGHT_DIFF` a `1.15 m` con `MANTLE_REACH_MARGIN = 0.32 m` en el aire hace mucho más natural alcanzar plataformas altas en los mapas expandidos (`scene_1`–`scene_5`) sin depender de precisión milimétrica en el ápice del salto.

---

## Hito 12 — Apartado de Opciones (Micro-Pestañas) y Tienda de Sesión Inicial
- **Objetivo**: Incorporar un panel de Opciones completo con persistencia defensiva local y la primera Tienda de Sesión autoritativa para gastar los `credits` acumulados durante la partida en curación portátil, potenciadores temporales y mejoras de combate.
- **Qué se construyó**:
  - **Contratos, catálogo y constantes (`shared/src/types.ts`)**:
    - Catálogo autoritativo **`SHOP_ITEMS`**: `medkit_pack` (`40 ₡`, botiquín portátil `+45 HP`), `damage_tonic` (`55 ₡`, tónico de daño `+25%` por `20 s`), `stamina_tonic` (`45 ₡`, tónico de resistencia por `25 s`) y `boots_upgrade` (`120 ₡`, mejora de daño melee acumulable `+10%` por nivel hasta nivel `2`).
    - Nuevos contratos `PlayerInventory` (`medkits`), extensión de `PlayerState` / `PlayerTickSync` con `inventory`, `meleeUpgradeLevel` y `staminaBoostRemainingMs`, y constantes `SHOP_MEDKIT_HEAL = 45`, `SHOP_MEDKIT_MAX = 2`, `SHOP_DAMAGE_TONIC_DURATION_MS = 20000`, `SHOP_STAMINA_TONIC_DURATION_MS = 25000`, `SHOP_MELEE_UPGRADE_MAX = 2` y `SHOP_MELEE_UPGRADE_STEP = 0.1`.
    - Nuevos eventos de red: `buy_shop_item` y `use_medkit` en `ClientToServerEvents`, y `shop_purchase_result` en `ServerToClientEvents`.
  - **Tienda autoritativa y botiquín portátil en servidor (`server/src/roomManager.ts`)**:
    - Validación estricta en servidor para cada compra (`buy_shop_item`): verifica fase de partida, existencia del ítem, saldo suficiente en `credits` y topes (`SHOP_MEDKIT_MAX = 2`, `SHOP_MELEE_UPGRADE_MAX = 2`), descontando créditos de forma atómica sin doble gasto y respondiendo mediante `shop_purchase_result`.
    - Consumo autoritativo de botiquín portátil (`use_medkit`, tecla `Q`): resta una unidad de `inventory.medkits`, cura `+45 HP` (`SHOP_MEDKIT_HEAL`) únicamente si el jugador está vivo y por debajo de `100 HP`, e incrementa `healsUsed`.
    - Aplicación en combate del escalado por `meleeUpgradeLevel` (`+10%` por nivel vía `SHOP_MELEE_UPGRADE_STEP`) y decaimiento autoritativo de `staminaBoostRemainingMs` y `damageBoostRemainingMs` en el tick loop de `10 Hz`.
  - **Persistencia defensiva de Opciones (`client/src/game/userSettings.ts`)**:
    - Módulo dedicado de configuración de usuario persistido en `localStorage` con **validación de esquema y *clamping* defensivo con fallback a valores por defecto** ante JSON corrupto, tipos inválidos o rangos fuera de límite.
  - **UI de Opciones (`O`) y Tienda (`B`) (`client/src/ui/App.tsx`, `SessionController`, `GameEngine.ts`)**:
    - Panel de **Opciones (`O`)** organizado en **5 micro-pestañas**: *Controles* (sensibilidad y leyendas), *Audio* (volumen / silencio), *Video* (FOV y preferencias visuales), *Estadísticas* (resumen de partida) y *Sistema* (diagnóstico/requerimientos y restablecimiento).
    - Panel de **Tienda de Sesión (`B`)** con estado de créditos en vivo, topes por ítem, confirmación/feedback de compra (`shop_purchase_result`) e indicador en HUD de botiquines portátiles (`Q`) y potenciadores activos.
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Compras autoritativas en tienda (`B`) sin doble gasto, respeto de topes (`SHOP_MEDKIT_MAX = 2`, `SHOP_MELEE_UPGRADE_MAX = 2`), uso de botiquín portátil con `Q` (`+45 HP`), aplicación de tónicos y mejora melee, y persistencia defensiva en `localStorage` para las 5 micro-pestañas de Opciones (`O`).
- **Ajustes clave**:
  - Validar y descontar `credits` exclusivamente en el servidor con respuesta explícita `shop_purchase_result` elimina condiciones de carrera o doble gasto al pulsar rápido botones de compra.
  - Aplicar validación de esquema y *clamping* en `userSettings.ts` garantiza que valores corruptos o manipulados en `localStorage` nunca rompan el renderizado ni los controles de cámara.

---

## Hito 13 — Repositorio GitHub, `README.md`, Licencia y Despliegue Real
- **Objetivo**: Dejar el monorepo listo para publicación profesional en GitHub y despliegue en producción separado (`client/` en Vercel + `server/` en Render u otro host Node persistente), con documentación de entrada y guía paso a paso.
- **Qué se construyó**:
  - **Scripts de producción y endurecimiento del servidor (`package.json`, `server/src/index.ts`)**:
    - Nuevos scripts raíz `build:server`, `build:client` y `start:server` junto a `build:shared` para soportar despliegues independientes de cliente y servidor.
    - Normalización multi-origen de `CORS_ORIGIN` (lista separada por comas, limpieza de espacios y barras finales `/`) y escucha explícita en `0.0.0.0` usando `PORT`.
    - Endpoint `GET /health` enriquecido con métricas operativas (`ok`, `service`, `uptimeSec`, `activeRooms`).
  - **Manifiestos de despliegue y licencia (`render.yaml`, `client/vercel.json`, `LICENSE`)**:
    - Blueprint `render.yaml` para desplegar `server/` en Render con build del monorepo, `start:server` y health check `/health`.
    - Configuración `client/vercel.json` para rewrites SPA en Vercel conservando enlaces de invitación `?room=CODIGO`.
    - Archivo `LICENSE` bajo Licencia MIT en la raíz del proyecto.
  - **Documentación pública y de despliegue (`README.md`, `docs/DEPLOYMENT.md`, `docs/`)**:
    - Creación de `README.md` en la raíz con presentación del proyecto, resumen de características (Hitos 1–12), tabla compacta de controles, estructura del monorepo, comandos locales y enlaces a la documentación viva.
    - Creación de `docs/DEPLOYMENT.md` con guía paso a paso (GitHub → Render/Railway/Fly.io → Vercel → `CORS_ORIGIN`), nota sobre *cold start* en plan gratuito y checklist de verificación post-despliegue.
    - Actualización de `docs/ARCHITECTURE_AND_LOGIC.md`, `docs/MILESTONES_LOG.md` y `docs/ROADMAP.md` (con Hito 14 fijado como *Arsenal Primitivo I*).
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Verificación de scripts de producción (`build:shared`, `build:server`, `build:client`, `start:server`), endpoint `/health`, normalización de `CORS_ORIGIN` y coherencia de toda la documentación contra el repositorio real.
- **Ajustes clave**:
  - Exponer `0.0.0.0` y normalizar barras finales en `CORS_ORIGIN` evita los dos errores más frecuentes al desplegar Socket.io + Express en plataformas PaaS (Render/Railway/Fly.io) consumidas desde Vercel.
  - Incluir `uptimeSec` y `activeRooms` en `GET /health` permite comprobar de un vistazo tanto el estado tras un *cold start* como la actividad de salas en vivo.

---

## Hito 14 — Arsenal Primitivo I: Pistola Hitscan, Recarga `R` e Integración en Tienda
- **Objetivo**: Introducir el primer arma de fuego a distancia (*Pistola* hitscan autoritativa en servidor) con recarga segura, integración en la Tienda de Sesión, feedback audiovisual y trazadores multijugador sincronizados.
- **Qué se construyó**:
  - **Contratos y balance de arma (`shared/src/types.ts`)**:
    - Nuevo tipo `WeaponId = 'melee' | 'pistol'` y constante `PISTOL_STATS` (`45` de daño base, `320 ms` de cooldown, `28 m` de alcance máximo, cargador de `12` balas, reserva máxima de `48`, recarga de `1350 ms` y multiplicador de *headshot* `x1.5`).
    - Extensión de `PlayerState` y `PlayerTickSync` con `equippedWeapon`, `ownsPistol`, `pistolAmmoInMag`, `pistolReserveAmmo` e `isReloading`.
    - Ampliación de `SHOP_ITEMS` con **`pistol` (`60 ₡`)** y **`ammo_pack` (`35 ₡`)**.
    - Nuevos eventos de red: `switch_weapon`, `player_shoot` y `reload_weapon` en `ClientToServerEvents`, y `shot_fired` en `ServerToClientEvents`.
  - **Raycast analítico AABB y recarga segura en servidor (`server/src/roomManager.ts`)**:
    - Intersección analítica rayo-AABB por método *slab* (`rayIntersectAABB`): primero proyecta el rayo contra `level.blocks` para hallar `closestWallDist` y luego evalúa enemigos vivos solo hasta `closestWallDist`, impidiendo disparar a través de paredes y aplicando bonificación de *headshot* `1.5x` en el tercio superior del volumen del enemigo.
    - Gestión de recarga protegida contra condiciones de carrera mediante `reloadTimers`, `reloadGenByPlayer` y `roundGeneration`, cancelando automáticamente cualquier recarga en curso al cambiar de arma, morir, cambiar de escenario o producirse un `team_wipe`.
  - **Viewmodel, trazadores, audio y HUD (`client/`)**:
    - Viewmodel primitivo en primera persona para la pistola en `GameEngine` con animación de retroceso (*recoil*), *muzzle flash* y trazadores 3D multijugador renderizados al recibir `shot_fired`.
    - Nuevos efectos procedurales en `SoundManager`: `playPistolShot`, `playPistolEmpty` y `playReload`.
    - HUD de arma equipada y munición (`cargador / reserva` + estado de recarga `R`), junto con la compra de `pistol` (`60 ₡`) y `ammo_pack` (`35 ₡`) en la Tienda (`B`).
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Compra de pistola y munición en tienda (`B`), cambio entre `melee` y `pistol`, disparo hitscan bloqueado correctamente por `level.blocks`, cálculo de *headshot* `1.5x`, cancelación segura de recarga (`R`) ante cambio de arma/muerte/cambio de escena/wipe, viewmodel con retroceso y *muzzle flash*, trazadores `shot_fired` y audio `playPistolShot`/`playPistolEmpty`/`playReload`.
- **Ajustes clave**:
  - Evaluar `rayIntersectAABB` contra `level.blocks` antes de los enemigos garantiza cobertura sólida 100% autoritativa sin requerir motor de físicas 3D en Node.js.
  - Combinar `reloadGenByPlayer` con `roundGeneration` evita recargas fantasma tras cambios rápidos de arma, muertes o transiciones de nivel.

---

## Hito 14.5 — Identidad Visual de GitHub, Logo SVG, Favicon y README Neón
- **Objetivo**: Dotar al repositorio y al cliente web de una identidad visual coherente de estética neón oscura basada íntegramente en SVG vectoriales propios, eliminando emojis y dejando una presentación profesional en GitHub.
- **Qué se construyó**:
  - **Assets SVG de identidad (`docs/assets/`)**: banner principal (`banner.svg`), separador neón (`divider.svg`), set de iconos vectoriales de 20px (`docs/assets/icons/`: `play`, `parkour`, `controls`, `stack`, `deploy`, `coop`, `license`) y favicon vectorial para el cliente web.
  - **Rediseño completo de `README.md`**: cabecera centrada con banner SVG, badges `shields.io` (`for-the-badge` / `flat-square` con fondo `#0D1117` y acentos neón), navegación rápida, encabezados con iconos SVG, enlaces en vivo a Vercel y Render, tabla de características actualizada hasta Hito 14 y controles completos incluyendo armas (`1/2`, `R`).
  - **Licencia y documentación viva (`LICENSE`, `docs/MILESTONES_LOG.md`, `docs/ROADMAP.md`)**: actualización del titular de la Licencia MIT (`Copyright (c) 2026 GaboInsane6489 / The Last Dance`) y registro formal de Hito 14.5 manteniendo Hito 15 como siguiente objetivo.
- **Qué se validó**:
  - Verificación de ausencia total de emojis y de etiquetas `<svg>` inline en `README.md`.
  - Coherencia de rutas a `docs/assets/`, badges en vivo (Vercel y Render `/health`), enlaces internos y detección limpia de Licencia MIT en GitHub.
- **Ajustes clave**:
  - Referenciar todos los gráficos mediante `<img src="docs/assets/..." />` y badges SVG garantiza renderizado limpio en GitHub sin depender de emojis de sistema ni sanitización de `<svg>` inline.

---

## Hito 15 — Arsenal Primitivo II: Escopeta, Rifle/SMG y Gestión de Arsenal
- **Objetivo**: Expandir el arsenal primitivo de sesión con dos nuevas armas de fuego de roles tácticos diferenciados (*Escopeta* de corto alcance con perdigones y *Rifle/SMG* automático), unificar las estadísticas y la gestión de inventario/munición por arma, y organizar la Tienda de Sesión por categorías.
- **Qué se construyó**:
  - **Contratos y tabla unificada (`shared/src/types.ts`)**:
    - Ampliación de `WeaponId = 'melee' | 'pistol' | 'shotgun' | 'smg'` e introducción de `FirearmId = 'pistol' | 'shotgun' | 'smg'`.
    - Tabla unificada autoritativa **`WEAPON_STATS`** para `pistol`, `shotgun` y `smg` (daño, cadencia, alcance, tamaño de cargador, reserva máxima, recarga, cantidad de perdigones, dispersión, multiplicador de *headshot* y empuje de escopeta).
    - Migración del estado de armas del jugador a **`ownedWeapons`** y **`weaponAmmo`** (cargador y reserva por cada `FirearmId`) en `PlayerState` y `PlayerTickSync`.
    - Formato agrupado para el evento **`shot_fired`** (`weaponId` + arreglo `hits[]`), enviando todos los impactos/trazadores de un disparo (incluidos los 6 perdigones de la escopeta) en un único paquete de red.
    - Nuevas entradas en `SHOP_ITEMS`: `shotgun` (`95 ₡`), `shotgun_ammo` (`40 ₡`), `smg` (`115 ₡`) y `smg_ammo` (`40 ₡`).
  - **Dispersión autoritativa y combate en servidor (`server/src/roomManager.ts`)**:
    - Generación de dispersión autoritativa en servidor mediante `applySpread`, proyectando los **6 perdigones** de la escopeta contra `level.blocks` y enemigos vivos en un único evento `shot_fired.hits` y aplicando empuje (*knockback*) en impactos de escopeta.
    - Soporte autoritativo de cadencia automática para el **SMG a `110 ms`** entre disparos, manteniendo recarga cancelable (`reloadTimers` + `reloadGenByPlayer` + `roundGeneration`) por arma equipada.
  - **Viewmodels, controles, audio y Tienda (`client/`)**:
    - Viewmodels primitivos diferenciados en primera persona en `GameEngine` para `pistol`, `shotgun` y `smg`, con soporte de disparo continuo (ráfaga automática al mantener presionado el botón con SMG) y trazadores múltiples para perdigones.
    - Cambio rápido de arsenal con las teclas **`1–4`** y la **rueda del mouse** (saltando armas no desbloqueadas).
    - Nuevos efectos procedurales en `SoundManager`: `playShotgunShot` y `playSmgShot`.
    - Reorganización de la **Tienda de Sesión (`B`)** en secciones agrupadas de **Armas / Munición** y **Suministros**, junto con indicador de slots de arsenal en HUD.
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Compra y gestión de arsenal (`ownedWeapons` + `weaponAmmo`), cambio rápido `1–4` y rueda del mouse, disparo con 6 perdigones agrupados en `shot_fired.hits` con dispersión y empuje de escopeta, ráfaga automática de SMG a `110 ms`, viewmodels, audio `playShotgunShot`/`playSmgShot` y Tienda agrupada.
- **Ajustes clave**:
  - Agrupar los 6 perdigones de la escopeta en un solo evento `shot_fired` con arreglo `hits[]` evita multiplicar x6 el tráfico de red por disparo y mantiene sincronizados los trazadores en cooperativo.
  - Unificar `PISTOL_STATS` en la tabla `WEAPON_STATS` indexada por `FirearmId` junto con `ownedWeapons` y `weaponAmmo` deja el sistema listo para niveles y árboles de mejora por arma en Hito 16.

---

## Hito 16 — HUD Minimalista y Árbol de Habilidades Global y por Arma
- **Objetivo**: Rediseñar el HUD en partida a una disposición minimalista limpia en 4 esquinas e introducir una progresión de sesión autoritativa basada en XP/niveles con un Árbol de Habilidades Global de 3 ramas (`skillPoints`) y mejoras progresivas por arma (`Nv. 1–4`) financiadas con créditos.
- **Qué se construyó**:
  - **Progresión de sesión XP/Niveles, Árbol Global y Mejoras por Arma (`shared/src/types.ts`)**:
    - Nuevos contratos `GlobalSkillBranch = 'vitality' | 'mobility' | 'tactics'` y `PlayerSkillState` (nivel de sesión, XP acumulada, `xpToNextLevel`, `skillPoints`, rangos por rama global `0–3` y nivel `1–4` por cada `WeaponId`), integrados en `PlayerState` y `PlayerTickSync`.
    - Fórmulas y constantes de XP autoritativas: `XP_PER_RUNNER = 20`, `XP_PER_BRUTE = 55`, `XP_PER_OBJECTIVE = 40`, `XP_PER_SCENE_CLEAR = 75` y curva de subida de nivel `xpToNextLevel = 100 + (level - 1) * 60`.
    - Efectos del **Árbol Global** (3 ramas con `skillPoints`, máx. nivel `3` por rama): **`vitality`** (`+15 maxHp` por nivel), **`mobility`** (`-12%` gasto de stamina / `+12%` regeneración por nivel) y **`tactics`** (`+15%` créditos obtenidos por nivel).
    - **Mejoras por Arma (`Nv. 1–4`)** con costes escalonados en créditos (`70 / 120 / 180 ₡`): en `melee` (`+15%` daño / `+10%` empuje por nivel) y en armas de fuego (`+12%` daño, `+2` cargador en `pistol`/`shotgun` o `+6` en `smg`, `+25%` reserva máxima y `-10%` tiempo de recarga por nivel).
    - Nuevos eventos de red: `upgrade_global_skill` y `upgrade_weapon` en `ClientToServerEvents`, y `skill_upgrade_result` y `player_leveled_up` en `ServerToClientEvents`.
  - **Autoridad de progresión y mejoras en servidor (`server/src/roomManager.ts`)**:
    - Otorgamiento autoritativo de XP al eliminar enemigos (`runner`/`brute`), completar microobjetivos y superar escenarios, procesando subidas de nivel (`player_leveled_up`) con entrega de `skillPoints`.
    - Validación atómica de mejoras globales (`upgrade_global_skill` descontando `skillPoints`, tope `3`) y mejoras de arma (`upgrade_weapon` validando posesión en `ownedWeapons`, tope `Nv. 4` y saldo de `credits` `70 / 120 / 180 ₡`), aplicando de inmediato el nuevo `maxHp`, escalado de créditos (`tactics`), daño/empuje/cargador/reserva/recarga y respondiendo con `skill_upgrade_result`.
  - **HUD Minimalista en 4 esquinas, `SkillsModal` (`K`) y Audio (`client/`)**:
    - Rediseño del HUD en partida a una distribución minimalista en **4 esquinas** (superior-izquierda: sala/escena/dificultad/créditos y nivel/XP; superior-derecha: microobjetivos compactos y accesos rápidos; inferior-izquierda: salud dinámica, stamina, buffs y botiquín `Q`; inferior-derecha: arma equipada con nivel, munición y slots `1–4`), manteniendo la **leyenda de ayuda oculta por defecto** y alternable con `H`.
    - Nuevo modal **`SkillsModal`** accesible con la tecla **`K`** (y botón discreto en HUD) con pestañas para el Árbol Global (`vitality`, `mobility`, `tactics`) y Mejoras por Arma (`Nv. 1–4`), mostrando costes, nivel actual y vista previa del siguiente rango.
    - Nuevo efecto procedural **`playLevelUp`** en `SoundManager` al subir de nivel (`player_leveled_up`), junto con aplicación en cliente de los modificadores de `mobility` sobre gasto/regeneración de stamina en `physics.ts`.
- **Qué se validó**:
  - Compuertas `npm.cmd run typecheck` y `npm.cmd run build` en los 3 paquetes (`shared`, `server`, `client`).
  - Acumulación autoritativa de XP (`20 / 55 / 40 / 75`), subidas de nivel con `100 + (level - 1) * 60` y `playLevelUp`, inversión de `skillPoints` en `vitality`/`mobility`/`tactics` (máx. 3), mejoras de arma `Nv. 1–4` (`70 / 120 / 180 ₡`) con recálculo de daño/empuje/cargador/reserva/recarga, `SkillsModal` (`K`) y disposición minimalista del HUD en 4 esquinas con ayuda oculta por defecto (`H`).
- **Ajustes clave**:
  - Separar la economía de progreso en dos divisas complementarias (`skillPoints` por XP para el Árbol Global y `credits` para la Tienda y Mejoras por Arma `Nv. 1–4`) evita que comprar armas o suministros bloquee el crecimiento del personaje y da decisiones claras entre invertir en arsenal o potenciar el arma favorita.
  - Ocultar por defecto la leyenda de controles (`H`) y compactar el HUD en las 4 esquinas maximiza el campo de visión 3D durante el parkour y combate en primera persona.

---

## Plantilla para Futuros Hitos (Hito 17+)

```markdown
## Hito N — <Título corto del corte vertical>
- **Objetivo**: <Qué problema o mecánica resuelve este hito en 1-2 líneas.>
- **Qué se construyó**:
  - <Cambio concreto 1 (archivo/módulo)>
  - <Cambio concreto 2>
- **Qué se validó**:
  - `npm.cmd run typecheck` y `npm.cmd run build`
  - <Pruebas automatizadas y/o playtest manual realizado>
- **Ajustes clave**:
  - <Bugs corregidos, balance ajustado o decisiones técnicas relevantes>
```
