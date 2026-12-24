# Arquitectura y Lógica de Juego — The Last Dance

Documento técnico vivo que refleja el estado real del repositorio. Todas las constantes, tipos y eventos aquí listados provienen directamente de `shared/`, `server/` y `client/`.

---

## 1. Estructura del Monorepo

El proyecto usa **npm workspaces** (`package.json` raíz) dividido en 3 paquetes:

```text
TheLastDance/
├── shared/        (@tld/shared)  → Contratos TypeScript, constantes de balance y niveles (LEVELS)
├── server/        (@tld/server)  → Servidor autoritativo Node.js + Express + Socket.io
├── client/        (@tld/client)  → Motor 3D Three.js + físicas locales + audio Web Audio + UI React (+ vercel.json)
├── docs/                         → Documentación viva del proyecto y guía de despliegue (DEPLOYMENT.md)
├── render.yaml                   → Blueprint de despliegue del servidor autoritativo en Render
├── README.md                     → Presentación, controles, estructura y ejecución rápida
└── LICENSE                       → Licencia MIT
```

### Scripts principales (`package.json` raíz)

| Script | Comando | Uso |
| :--- | :--- | :--- |
| `build:shared` | `npm --workspace=@tld/shared run build` | Compila `@tld/shared` antes de servidor/cliente |
| `build:server` | `npm --workspace=@tld/server run build` | Compila el servidor autoritativo (`server/dist`) |
| `build:client` | `npm --workspace=@tld/client run build` | Compila el cliente Vite de producción (`client/dist`) |
| `start:server` | `npm --workspace=@tld/server run start` | Arranca el servidor compilado (`node dist/index.js`) en producción |
| `dev:server` | `npm --workspace=@tld/server run dev` | Levanta el servidor autoritativo en desarrollo (puerto por defecto `3001`) |
| `dev:client` | `npm --workspace=@tld/client run dev` | Levanta el cliente Vite en desarrollo (puerto `5173`) |
| `dev` | Compila `shared` y ejecuta `server` + `client` en paralelo | Desarrollo local diario |
| `typecheck` | `build:shared` + typecheck de `server` y `client` | Compuerta de tipado estricto |
| `build` | `build:shared` + `build:server` + `build:client` | Compuerta de compilación completa |

---

## 2. Separación Estricta de Responsabilidades

La regla arquitectónica principal del cliente es **aislar por completo el bucle 3D y la red del árbol de renderizado de React**:

1. **React (`client/src/ui/App.tsx`) es estrictamente Lobby, HUD Minimalista y Overlays de Opciones/Tienda/Habilidades**:
   - Monta un único `<div ref={canvasHostRef} />` y crea una instancia de `SessionController` en un `useEffect`.
   - **Nunca** ejecuta `requestAnimationFrame`, no instancia objetos de Three.js ni escucha sockets directamente.
   - Solo se suscribe a snapshots ligeros (`HudSnapshot`) vía `controller.subscribe(setHud)` y gestiona las pantallas declarativas de Lobby, HUD minimalista en 4 esquinas, **Opciones (`O`)**, **Tienda de Sesión (`B`)** y **Árbol de Habilidades (`SkillsModal`, `K`)**.
2. **Orquestador (`client/src/game/sessionController.ts`) y Preferencias (`client/src/game/userSettings.ts`)**:
   - `SessionController` une `GameEngine`, `GameSocketClient` y `SoundManager`, traduce eventos de red en llamadas imperativas al motor 3D y actualiza únicamente los campos de HUD que cambiaron.
   - `userSettings.ts` centraliza la carga, validación defensiva y persistencia en `localStorage` de las preferencias del jugador.
3. **Motor 3D (`client/src/game/GameEngine.ts`) y Físicas (`client/src/game/physics.ts`)**:
   - Poseen el bucle `requestAnimationFrame`, `PointerLockControls`, renderizado de bloques/jugadores/enemigos/botiquines/objetivos/cajas de suministros doradas, viewmodels primitivos de armas de fuego (`pistol`, `shotgun` y `smg`, con retroceso y *muzzle flash*), trazadores 3D multijugador (`shot_fired.hits`), niebla ajustada a mapas amplios, **balizas verticales de navegación** (haces de luz sobre objetivos y portales), interpolación de entidades remotas y físicas locales (movimiento, salto, *ledge mantle*, *auto-climb*, *slide*, *vault* y stamina local).
4. **Red (`client/src/network/socketClient.ts`)**:
   - Encapsula la conexión `socket.io-client` tipada con `ServerToClientEvents` y `ClientToServerEvents`.
5. **Fuente única de verdad (`shared/src/types.ts` y `shared/src/levels.ts`)**:
   - Evita divergencias entre cliente y servidor compartiendo exactamente las mismas colisiones AABB, spawns, constantes de combate y contratos de eventos.

---

## 3. Lógica Central del Juego

### Ciclo de vida de la sala y fases (`server/src/roomManager.ts`)
- **Fases de la sala (`RoomPhase = 'lobby' | 'playing' | 'victory'`)**:
  - **`'lobby'`**: fase inicial al crear la sala. El tick loop del servidor (`10 Hz`) permanece **pausado**; los jugadores ven la lista de integrantes, alternan su estado de preparación (`set_ready`) y esperan a que el Host inicie la partida.
  - **`'playing'`**: se activa cuando el Host emite `start_match`. El servidor reinicia entidades/estadísticas en `scene_1`, inicia el tick loop y emite `match_started` a toda la sala.
  - **`'victory'`**: se activa al completar la extracción final en `scene_5` (`run_completed`). El tick loop se **pausa** nuevamente y se muestra el marcador final con estadísticas; desde aquí se puede reiniciar (`restart_run`) o regresar a la sala de espera (`return_to_lobby`).
- **Creación bajo demanda y enlaces de invitación (`?room=CODIGO`)**:
  - Si una sala (`roomCode` normalizado a mayúsculas, máx. 16 caracteres) no existe al recibir `join_room`, se crea automáticamente en fase `'lobby'`.
  - El cliente lee el parámetro de URL `?room=CODIGO` al cargar para prellenar automáticamente el código de sala y ofrece un botón en el Lobby para copiar el enlace de invitación completo al portapapeles.
- **Rol de Host y transferencia automática**:
  - El primer jugador en crear/entrar a la sala recibe el rol de **Host** (único autorizado a disparar `start_match` y gestionar la transición desde el Lobby).
  - Si el Host se desconecta o emite `leave_room`, el servidor transfiere automáticamente el rol de Host al **siguiente jugador más antiguo** en la sala y difunde el cambio mediante `room_state_updated`.
- **Regla de entrada en partida en curso (*drop-in* cooperativo pulido)**:
  - Si un jugador se une mientras la sala está en `'playing'`, aparece vivo sobre la **plataforma de inicio elevada segura** del escenario actual (`sceneId`) con sus estadísticas (`PlayerMatchStats`) inicializadas en cero, recibiendo el **snapshot completo** del estado en curso: `enemies`, `objectives`, `pickups`, `crates`, `portalUnlocked` y `difficultyScale`.
  - Al producirse un *drop-in* (o la salida de un compañero), el servidor recalcula el escalado de dificultad de la sala (`getCoopDifficultyScaling(playerCount)`) **sin eliminar ni reiniciar enemigos ya dañados** en combate, y notifica al equipo mediante un *toast* de dificultad ajustada en el HUD.
  - Si un jugador se une mientras la sala está en `'victory'`, recibe el estado actual y visualiza directamente la pantalla/marcador de victoria.
- **Capacidad y colores**: máximo `4` jugadores por sala (`MAX_PLAYERS_PER_ROOM`), cada uno con un color único tomado de `PLAYER_COLORS`.
- **Limpieza automática**: cuando el último jugador sale (`leave_room`) o se desconecta (`remainingCount === 0`), se detiene el tick loop, se cancelan todos los timers de respawn y se destruye la sala. Al apagar el proceso (`SIGINT`/`SIGTERM`), `disposeAll()` limpia todas las salas activas.

### Estadísticas autoritativas de partida (`PlayerMatchStats`)
- El servidor lleva de forma autoritativa las estadísticas y economía de sesión de cada jugador durante la partida:
  - `kills`: bajas de enemigos confirmadas por el servidor.
  - `damageDealt`: daño total infligido a enemigos (sumando ataques `light` y `kick`, incluyendo daño potenciado por `bonus_boost`).
  - `deaths`: número de veces que el jugador cae a `0 HP`.
  - `healsUsed`: número de botiquines consumidos por el jugador.
  - `credits`: moneda de sesión acumulada por bajas, microobjetivos, cajas de suministros y bonus de cierre de escenario.
  - `cratesOpened`: número de cajas de suministros abiertas por el jugador.
- Las estadísticas se reinician a cero al iniciar una nueva partida (`start_match` / `restart_run`), se sincronizan durante la partida (`PlayerTickSync`, `crate_opened`, `scene_bonus_awarded`) y se envían consolidadas en `run_completed` para renderizar la tabla de Victoria.

### Protección contra condiciones de carrera (`roundGeneration` y seguridad de recarga)
- Cada sala mantiene un contador incremental `roundGeneration`.
- Se incrementa en cada **cambio de escenario**, **`team_wipe`**, **victoria (`completeRun`)** y **`restart_run`**, además de cancelar todos los timers en `respawnTimers` y `reloadTimers`.
- Cuando se programa un respawn (`schedulePlayerRespawn`, tras `5000 ms`), se captura `expectedGeneration = room.roundGeneration`. Al dispararse el timeout, si `currentRoom.roundGeneration !== expectedGeneration` o la sala está en victoria, el respawn se descarta silenciosamente.
- **Seguridad de recarga (`reloadTimers` + `reloadGenByPlayer` + `roundGeneration`)**: cada sala mantiene un mapa `reloadTimers` y un contador generacional por jugador `reloadGenByPlayer`. Al iniciar una recarga (`reload_weapon`, con duración definida en `WEAPON_STATS[firearmId].reloadDurationMs`), se capturan tanto `reloadGenByPlayer` del jugador como `roundGeneration` de la sala. Cambiar de arma (`switch_weapon`), morir, cambiar de escenario o sufrir un `team_wipe` incrementa el contador y limpia el timer pendiente, cancelando de inmediato la recarga y descartando cualquier callback obsoleto.

### Autoridad del servidor (`10 Hz`) vs actualizaciones del cliente (`20 Hz`)
- **Servidor (`SERVER_TICK_MS = 100 ms`, `10 Hz`)**:
  - Ejecuta `tickRoom()` por sala activa: IA de enemigos (persiguen al jugador vivo más cercano), separación entre enemigos, colisión AABB contra bloques y **límites dinámicos por nivel (`level.bounds`)** que reemplazan al clamping fijo anterior, ataques enemigos, daño y muerte de jugadores, programación de respawns, detección de `team_wipe`, decaimiento de temporizadores de potenciadores (`damageBoostRemainingMs` y `staminaBoostRemainingMs`), apertura por proximidad de cajas de suministros y **evaluación autoritativa de microobjetivos** (`eliminate_enemies`, `collect_items`, `hold_zone`).
  - Valida y aplica ataques melee (`handlePlayerAttack`, combinando `BOOST_DAMAGE_MULTIPLIER` si el buff de daño está activo y la mejora acumulable `meleeUpgradeLevel` de la tienda), disparos hitscan de armas de fuego (`player_shoot` mediante `applySpread` y `rayIntersectAABB` usando `WEAPON_STATS`), cambios de arma (`switch_weapon`), recargas (`reload_weapon`), compras en tienda (`buy_shop_item`), consumo de botiquines portátiles (`use_medkit`), recolección de botiquines de suelo, apertura de cajas (`crate_opened`), cálculo de créditos y bonus de escenario (`scene_bonus_awarded`), desbloqueo de portales (`objectives.every(o => o.completed)`) y transiciones de escenario (`SCENE_CHANGE_COOLDOWN_MS = 1500 ms`).
  - Emite el estado actualizado de enemigos, microobjetivos (`objectives`) y sincronización compacta de jugadores (`PlayerTickSync`: `credits`, `damageBoostRemainingMs`, `staminaBoostRemainingMs`, `meleeUpgradeLevel`, `inventory`, `equippedWeapon`, `ownedWeapons`, `weaponAmmo`, `isReloading`, `skills` / `maxHp`) mediante `world_tick`.
- **Cliente (`NETWORK_SEND_INTERVAL_MS = 50 ms`, `20 Hz`)**:
  - Simula físicas locales del jugador (`stepPlayerPhysics` en `physics.ts`): caminar (`7.0`), correr (`10.0`), salto (`8.4`), gravedad (`22`), **High Ledge Grab** (*ledge mantle* aéreo), **auto-climb** en suelo, **slide** y **vault**.
  - **High Ledge Grab (`MANTLE_MAX_HEIGHT_DIFF = 1.15 m`, `MANTLE_REACH_MARGIN = 0.32 m`)**: mientras el jugador está en el aire (`!grounded`), el umbral de trepado de bordes alcanza hasta `1.15 m` por encima de los pies con un margen horizontal de alcance de `0.32 m`, lo que permite escalar suavemente bloques de `~2.2 m–2.5 m` tras un salto sin cortes bruscos.
  - **Auto-climb (`AUTO_CLIMB_MAX_HEIGHT = 1.15 m`)**: se activa únicamente cuando el jugador está apoyado en el suelo (`grounded`), avanza intencionalmente hacia adelante (`input.forward > 0`), colisiona frontalmente contra un bloque cuya altura superior no excede `1.15 m` sobre los pies y existe espacio libre superior (*headroom*). Reutiliza la interpolación suave de `mantleTarget` para elevar al jugador sin cortes bruscos.
  - **Stamina local en cliente**: se simula completamente en el cliente para dar respuesta instantánea al jugador sin sobrecargar el tick autoritativo de `10 Hz` del servidor ni añadir latencia al movimiento. El sprint (`24/s`), *slide* (`24`), *vault* (`18`) y patada (`22`) consumen stamina; tras `700 ms` sin gasto se regenera a `28/s` (requiriendo `>= 20` para reanudar acciones tras agotarse). **Caminar, saltar y *auto-climb* siguen siendo gratuitos con `0` stamina** para evitar que el jugador quede atrapado o bloqueado.
  - **Slide (`C` / `ControlLeft`)**: ejecuta una ráfaga de deslizamiento de `0.55 s` con velocidad inicial de `12.8 m/s` que decae progresivamente, baja la altura de cámara a `0.9 m`, aplica un *FOV boost* dinámico y suprime el *auto-climb* mientras dura la maniobra.
  - **Vault (`Shift + Espacio`)**: al saltar corriendo contra un bloque bajo de hasta `1.25 m`, realiza un *mantle* acelerado acompañado de un impulso hacia adelante (*forward carry impulse*) para cruzar obstáculos sin perder ritmo.
  - Envía `player_move` como máximo cada `50 ms` y únicamente si la posición (`> 0.005`) o rotación (`> 0.01`) cambiaron respecto al último envío.
  - Interpola exponencialmente (`1 - Math.exp(-14 * dt)`) a jugadores remotos y enemigos.

### Plataforma de Inicio Segura (*Elevated Safe Spawn*)
- En los 5 escenarios (`shared/src/levels.ts`), los `spawnPoints` se ubican sobre plataformas elevadas: **`3.2 m`** en `scene_1`, **`3.4 m`** en `scene_2`, **`3.6 m`** en `scene_3`, **`3.2 m`** en `scene_4` y **`3.4 m`** en `scene_5`.
- Estas alturas quedan por encima del alcance vertical de ataque enemigo (`|dy| <= 1.9 m`), garantizando una zona segura donde el equipo puede orientarse al iniciar o reaparecer y saltar voluntariamente hacia la arena cuando esté listo.

### Combate Melee (`light` vs `kick`) y Arsenal Primitivo I y II (`WeaponId`, `FirearmId`, Hitos 14 y 15)
- **Armas y gestión de arsenal (`WeaponId`, `FirearmId`, `ownedWeapons`, `weaponAmmo`)**:
  - `WeaponId = 'melee' | 'pistol' | 'shotgun' | 'smg'` y `FirearmId = 'pistol' | 'shotgun' | 'smg'`.
  - Cada jugador inicia con `equippedWeapon = 'melee'`, `ownedWeapons` solo con `'melee'` y un mapa `weaponAmmo: WeaponAmmoState` que almacena `{ inMag, reserve }` de forma independiente para cada `FirearmId` (`pistol`, `shotgun`, `smg`).
  - Tras adquirir armas en la Tienda (`B`), el jugador puede alternar rápidamente entre las armas que posee mediante las teclas **`1–4`** o la **rueda del mouse** (`switch_weapon`).
- **Combate melee (`light` vs `kick`)**:
  - Dos ataques melee con **cooldowns independientes** validados en cliente y servidor (`lastLightAttackByPlayer` y `lastKickAttackByPlayer`):
    - **Golpe rápido (`light` — Clic Izq / `F`)**: mayor daño (`35`), cooldown corto (`500 ms`), empuje moderado (`2.6`) y aturdimiento breve (`450 ms`).
    - **Patada (`kick` — Clic Der / `E`)**: menor daño (`20`), cooldown largo (`2500 ms`), mayor alcance (`3.1`), gran empuje (`5.5`) y aturdimiento prolongado (`900 ms`).
  - **Validación de impacto melee en servidor**: comprueba distancia horizontal (`<= attackRange + stats.radius * 0.5`), diferencia vertical (`dy <= 2.4`) y cono frontal (`dot >= PLAYER_ATTACK_ARC_COS`, con `0.35`, ignorando el cono si `distXZ <= 0.9`).
  - El empuje se escala por `lightKnockbackScale` o `kickKnockbackScale` según el tipo de enemigo y se resuelve contra obstáculos AABB.
- **Armas de fuego hitscan autoritativas (`WEAPON_STATS`, `applySpread` y `rayIntersectAABB`)**:
  - **Tabla unificada (`WEAPON_STATS`)**: centraliza en `@tld/shared` todos los parámetros por `FirearmId` (`pistol`, `shotgun`, `smg`): daño, cadencia (`fireCooldownMs`), alcance (`range`), tamaño de cargador (`magSize`), reserva máxima (`reserveMax`), tiempo de recarga (`reloadDurationMs`), cantidad de perdigones (`pellets`), dispersión (`spreadRad`), multiplicador de *headshot* (`headshotMultiplier`), fuego automático (`automatic`) y empuje (`knockbackDist`, usado por la escopeta).
  - **Dispersión autoritativa en servidor (`applySpread`) e intersección rayo-AABB (`rayIntersectAABB`, método *slab*)**:
    1. Al recibir `player_shoot`, el servidor valida que el jugador esté vivo, tenga equipada un arma de `FirearmId` incluida en `ownedWeapons`, no esté recargando (`!isReloading`), cumpla la cadencia `WEAPON_STATS[weaponId].fireCooldownMs` (incluyendo ráfaga automática de `smg` a `110 ms`) y cuente con munición en `weaponAmmo[weaponId].inMag > 0`.
    2. Por cada perdigón del arma (`1` en `pistol`/`smg`, `6` en `shotgun`), el servidor calcula la dirección desviada de forma autoritativa mediante **`applySpread`** usando `spreadRad` definido en `WEAPON_STATS`.
    3. Proyecta cada rayo primero contra todos los bloques estáticos del escenario (`level.blocks`) para hallar `closestWallDist` (acotado al alcance del arma) y luego contra los volúmenes AABB de los enemigos vivos solo hasta `closestWallDist`, garantizando que **ningún disparo o perdigón atraviese paredes**.
    4. Si impacta a un enemigo, comprueba el **tercio superior** del volumen AABB para aplicar `headshotMultiplier` (combinable con `damageBoostRemainingMs`) y, en el caso de la **escopeta (`shotgun`)**, aplica empuje (`knockbackDist: 1.5`) resuelto contra obstáculos AABB y `level.bounds`.
    5. Descuenta `1` unidad de `weaponAmmo[weaponId].inMag`, agrupa todos los trazadores/impactos del disparo (incluidos los 6 perdigones de la escopeta) en un **único evento `shot_fired`** (`{ shooterId, weaponId, origin, hits[] }`) y emite `enemy_hit` por los enemigos alcanzados.
  - **Recarga (`reload_weapon`, tecla `R`) y audio procedural**: transfiere munición desde `weaponAmmo[weaponId].reserve` hasta llenar `magSize` tras `reloadDurationMs`, protegida por `reloadTimers`, `reloadGenByPlayer` y `roundGeneration` (cancelable al cambiar de arma, morir, cambiar de escena o sufrir `team_wipe`). En cliente se reproducen `playPistolShot`, `playShotgunShot`, `playSmgShot`, `playPistolEmpty` y `playReload`.

### Tipos de enemigos (`runner` vs `brute`)
- **`runner`**: enemigo ágil (`speed: 3.6`, `100 HP`, `20` de daño), recibe el `100%` del empuje tanto de `light` como de `kick`.
- **`brute`**: enemigo pesado y blindado (`speed: 2.35`, `220 HP`, `34` de daño), muy resistente al empuje ligero (`lightKnockbackScale: 0.3`) pero desplazable con la Patada (`kickKnockbackScale: 0.85`).

### Escalado Dinámico de Dificultad Cooperativa (`DifficultyScale`)
- Calculado de forma determinista mediante `getCoopDifficultyScaling(playerCount)` en `@tld/shared` (acotado al rango `1..4` jugadores) y sincronizado en `RoomState.difficultyScale` (mostrado como badge en Lobby y HUD):

| Jugadores | Multiplicador HP | Multiplicador Daño | Corredores extra (`runner`) |
| :---: | :---: | :---: | :---: |
| **1J** | `1.0x` | `1.0x` | `+0` |
| **2J** | `1.15x` | `1.08x` | `+1` |
| **3J** | `1.3x` | `1.15x` | `+2` |
| **4J** | `1.45x` | `1.22x` | `+3` |

- Al cambiar el número de jugadores en una partida en curso (*drop-in* o salida), el servidor actualiza la escala activa de la sala sin eliminar enemigos ya dañados y emite notificación para mostrar el *toast* de dificultad ajustada.

### Botiquines (Pickups)
- Curan **`+40 HP`** (`PICKUP_HEAL_AMOUNT = 40`) hasta el tope de `MAX_PLAYER_HP` (`100`).
- Son de **un solo uso** (`consumed = true`), se activan automáticamente por proximidad en servidor (`PICKUP_RADIUS = 1.35`, `dy <= 1.8`) y **solo si el jugador tiene menos del 100% de vida**.

### Cajas de Suministros, Moneda de Sesión (`credits`) y Bonus de Escenario
- **Apertura automática por proximidad (sin conflicto de teclas)**:
  - Las cajas de suministros (`SupplyCrateState`, renderizadas como cajas 3D doradas en `GameEngine.ts`) se abren **automáticamente al acercarse dentro de `CRATE_OPEN_RADIUS = 1.7 m`** en el servidor.
  - Esta decisión evita por completo cualquier conflicto de *keybinds* con los controles de combate (`Clic Izq / F` para ataque rápido y `Clic Der / E` para Patada) y mantiene la fluidez del parkour.
  - Cada caja es de **un solo uso** (`opened = true`), incrementa `cratesOpened` del jugador que la abre y dispara `crate_opened` (acompañado del sonido `playCrateOpen` en cliente).
- **Tipos de recompensa (`CrateRewardKind`)**:
  - **`credits`**: otorga créditos directos de sesión al equipo/jugador.
  - **`medkit_and_credits`**: restaura vida y entrega créditos adicionales.
  - **`bonus_boost`**: activa un potenciador temporal de daño **`+25%` (`BOOST_DAMAGE_MULTIPLIER = 1.25`) durante `12 s` (`BOOST_DURATION_MS = 12000`)**, reflejado en `PlayerState.damageBoostRemainingMs` y validado autoritativamente al calcular el daño de `light` y `kick` en servidor.
- **Cálculo autoritativo de créditos y bonus de cierre de escenario (`LevelBonusSummary`)**:
  - Todas las recompensas económicas son calculadas exclusivamente por el servidor (`RoomManager`):
    - Bajas enemigas: **`CREDITS_PER_RUNNER = 15`** por `runner` y **`CREDITS_PER_BRUTE = 40`** por `brute`.
    - Microobjetivos completados: **`CREDITS_PER_OBJECTIVE = 30`** al completar cada objetivo del escenario.
  - Al completar un escenario (al cruzar el portal o finalizar la extracción), el servidor evalúa y otorga hasta 3 bonus de rendimiento encapsulados en `LevelBonusSummary`, emitiendo `scene_bonus_awarded` (sonido `playBonus` y resumen en HUD):
    - **`noDeathBonus` (`BONUS_NO_DEATH_CREDITS = 50`)**: el equipo completó el escenario sin muertes.
    - **`speedBonus` (`BONUS_SPEED_CREDITS = 40`)**: el escenario se completó dentro del tiempo objetivo de velocidad.
    - **`allCratesBonus` (`BONUS_ALL_CRATES_CREDITS = 35`)**: se abrieron todas las cajas de suministros del escenario.

### Tienda de Sesión Autoritativa (`B`), Botiquín Portátil (`Q`) y Arsenal de Sesión (Hitos 12, 14 y 15)
- **Catálogo autoritativo (`SHOP_ITEMS` en `@tld/shared`)**, presentado en UI en dos grupos (**Armas / Munición** y **Suministros**):
  - **Armas / Munición**:
    - **`pistol` (`60 ₡`)**: desbloquea la Pistola hitscan en `ownedWeapons` con cargador y reserva iniciales en `weaponAmmo.pistol`.
    - **`ammo_pack` (`35 ₡`)**: recarga munición de reserva de pistola (`weaponAmmo.pistol.reserve`) hasta su tope de `48` balas.
    - **`shotgun` (`95 ₡`)**: desbloquea la Escopeta de 6 perdigones en `ownedWeapons` con cargador y reserva iniciales en `weaponAmmo.shotgun`.
    - **`shotgun_ammo` (`40 ₡`)**: repone cartuchos de reserva para la Escopeta (`weaponAmmo.shotgun.reserve`) hasta su tope máximo.
    - **`smg` (`115 ₡`)**: desbloquea el Rifle/SMG automático (`110 ms`) en `ownedWeapons` con cargador y reserva iniciales en `weaponAmmo.smg`.
    - **`smg_ammo` (`40 ₡`)**: repone munición de reserva para el SMG (`weaponAmmo.smg.reserve`) hasta su tope máximo.
  - **Suministros**:
    - **`medkit_pack` (`40 ₡`)**: añade `+1` botiquín portátil al inventario del jugador (`PlayerInventory.medkits`), hasta un máximo de `SHOP_MEDKIT_MAX = 2`.
    - **`damage_tonic` (`55 ₡`)**: activa el potenciador de daño durante `SHOP_DAMAGE_TONIC_DURATION_MS = 20000` (`20 s`), reflejado en `damageBoostRemainingMs`.
    - **`stamina_tonic` (`45 ₡`)**: activa un potenciador temporal de resistencia durante `SHOP_STAMINA_TONIC_DURATION_MS = 25000` (`25 s`), sincronizado mediante `staminaBoostRemainingMs`.
    - **`boots_upgrade` (`120 ₡`)**: incrementa `meleeUpgradeLevel` en `+1` (hasta `SHOP_MELEE_UPGRADE_MAX = 2`), otorgando `+10%` de daño melee por nivel (`SHOP_MELEE_UPGRADE_STEP = 0.1`, hasta `+20%` en nivel 2) durante toda la sesión.
- **Compra autoritativa sin doble gasto (`buy_shop_item` → `shop_purchase_result`)**:
  - El jugador abre/cierra la tienda con la tecla **`B`** durante la partida.
  - Cada petición `buy_shop_item` se valida de forma atómica en el servidor (`RoomManager`): comprueba que la sala esté en `'playing'`, que el jugador esté vivo, que el ítem exista en `SHOP_ITEMS`, que no se exceda el límite (`SHOP_MEDKIT_MAX` o `SHOP_MELEE_UPGRADE_MAX`) y que el saldo de `credits` sea suficiente.
  - Si procede, descuenta los créditos en una sola operación autoritativa, aplica el efecto/inventario y responde al cliente con `shop_purchase_result` (éxito o motivo de rechazo), impidiendo dobles gastos por clics rápidos o desincronización.
- **Botiquín portátil (`use_medkit`, tecla `Q`)**:
  - Permite consumir un botiquín guardado en `PlayerInventory.medkits` en cualquier momento pulsando **`Q`**.
  - El servidor valida que el jugador esté vivo, tenga `medkits > 0` y `hp < MAX_PLAYER_HP`, descuenta una unidad, cura **`+45 HP` (`SHOP_MEDKIT_HEAL = 45`)** hasta el tope de `100 HP` e incrementa `healsUsed`.

### Progresión de Sesión (XP/Niveles), Árbol de Habilidades Global y Mejoras por Arma (Hito 16)
- **Progresión de XP y niveles autoritativa en servidor (`PlayerSkillState`)**:
  - Durante la sesión, cada jugador acumula experiencia (`xp`) por acciones de combate y equipo:
    - **`XP_PER_RUNNER = 20`** al eliminar un `runner`.
    - **`XP_PER_BRUTE = 55`** al eliminar un `brute`.
    - **`XP_PER_OBJECTIVE = 40`** al completar un microobjetivo.
    - **`XP_PER_SCENE_CLEAR = 75`** al superar un escenario.
  - **Curva de nivel**: el umbral para subir al siguiente nivel sigue la fórmula `xpToNextLevel = 100 + (level - 1) * 60` (`100`, `160`, `220`, `280`, ...).
  - Cada subida de nivel otorga `+1` punto de habilidad (`skillPoints`), emite **`player_leveled_up`** a la sala y dispara en cliente el sonido procedural **`playLevelUp`** junto con notificación en HUD.
- **Árbol de Habilidades Global (`GlobalSkillBranch`, coste: `1 skillPoint`, máx. nivel `3` por rama)**:
  - Accesible desde **`SkillsModal`** (tecla **`K`**) y validado en servidor mediante `upgrade_global_skill` → `skill_upgrade_result`:
    - **`vitality`**: **`+15 maxHp`** por nivel (hasta `+45 maxHp`, curando proporcionalmente el incremento al mejorar).
    - **`mobility`**: **`-12%`** de gasto de stamina y **`+12%`** de velocidad de regeneración de stamina por nivel (aplicado en `physics.ts` con sincronización desde `PlayerSkillState`).
    - **`tactics`**: **`+15%`** de créditos obtenidos por nivel (aplicado autoritativamente en servidor a bajas, objetivos, cajas y bonus).
- **Mejoras por Arma (`Nv. 1–4`, coste en créditos: `70 / 120 / 180 ₡`)**:
  - Cada arma poseída en `ownedWeapons` inicia en **`Nv. 1`** y puede mejorarse hasta **`Nv. 4`** mediante `upgrade_weapon` → `skill_upgrade_result` pagando **`70 ₡`** (`Nv. 1 -> 2`), **`120 ₡`** (`Nv. 2 -> 3`) y **`180 ₡`** (`Nv. 3 -> 4`):
    - **`melee`**: **`+15%`** de daño y **`+10%`** de empuje (*knockback*) por nivel sobre `Nv. 1`.
    - **Armas de fuego (`pistol`, `shotgun`, `smg`)**: **`+12%`** de daño, **`+2`** balas de cargador por nivel en `pistol`/`shotgun` o **`+6`** por nivel en `smg`, **`+25%`** de reserva máxima y **`-10%`** de tiempo de recarga por nivel sobre `Nv. 1`.
- **HUD Minimalista en 4 Esquinas y `SkillsModal` (`K`)**:
  - El HUD en partida despeja el centro de la pantalla (reservado a la mira, *hitmarker* y daño flotante) y distribuye la información esencial en **4 esquinas compactas**:
    1. **Superior-Izquierda**: código de sala, escenario actual, badge de dificultad, saldo de `credits` y barra compacta de **Nivel / XP** (con indicador de `skillPoints` disponibles).
    2. **Superior-Derecha**: checklist compacto de microobjetivos del escenario y accesos rápidos discretos (`B` Tienda, `K` Habilidades, `O` Opciones, `H` Ayuda).
    3. **Inferior-Izquierda**: barra de salud (adaptada a `maxHp` por `vitality`), barra de stamina, temporizadores de buffs activos y contador de botiquines portátiles (`Q`).
    4. **Inferior-Derecha**: arma equipada con su nivel (`Nv. 1–4`), munición (`cargador / reserva` + indicador de recarga `R`) y barra minimalista de slots `1–4`.
  - La **leyenda de controles (`H`) permanece oculta por defecto** al entrar a partida para mantener una vista limpia y puede alternarse en cualquier momento con `H`.

### Apartado de Opciones (`O`) y Persistencia Defensiva (`client/src/game/userSettings.ts`)
- Accesible mediante la tecla **`O`** (y botón en Lobby/HUD), organizado en **5 micro-pestañas**:
  1. **Controles**: sensibilidad de ratón y referencia rápida de teclas (`WASD`, `Shift`, `C`, `Q`, `B`, `O`, `H`).
  2. **Audio**: control de volumen / silencio conectado a `SoundManager`.
  3. **Video**: ajuste de FOV y preferencias visuales aplicadas a `GameEngine`.
  4. **Estadísticas**: vista rápida del rendimiento acumulado del jugador en la sesión actual.
  5. **Sistema**: información de entorno/requerimientos orientativos y botón para restablecer valores por defecto.
- **Persistencia defensiva en `localStorage` (`client/src/game/userSettings.ts`)**:
  - Al leer de `localStorage`, envuelve `JSON.parse` en bloques `try/catch`, valida el esquema campo por campo (tipos esperados) y aplica ***clamping* numérico** a cada rango seguro (sensibilidad, FOV, volumen).
  - Ante claves ausentes, JSON corrupto o valores fuera de rango, aplica automáticamente *fallback* seguro a los valores por defecto sin lanzar excepciones ni corromper la cámara/audio.

### Motor de Microobjetivos Reutilizable y Portal
- Cada escenario define declarativamente sus objetivos en `LEVELS[sceneId].objectives` (`ObjectiveDefinition[]`), admitiendo 3 tipos (`ObjectiveType`):
  - **`eliminate_enemies`**: completar cuando los enemigos requeridos del escenario son eliminados.
  - **`collect_items`**: recoger ítems específicos colocados en el nivel (ej. baterías elevadas) por proximidad dentro de `OBJECTIVE_ITEM_PICKUP_RADIUS = 1.6 m`.
  - **`hold_zone`**: mantener al menos un jugador vivo dentro de una zona delimitada durante la duración configurada (ej. `8 s`). Si ningún jugador vivo permanece dentro antes de completarla, el progreso decae a razón de `HOLD_ZONE_DECAY_RATE = 0.25` por segundo.
- **Evaluación autoritativa a `10 Hz` y prevención de doble conteo**:
  - Todos los objetivos se evalúan en el servidor dentro del tick loop de `10 Hz` (`SERVER_TICK_MS = 100 ms`), sincronizando `objectives: ObjectiveState[]` en cada `world_tick` y emitiendo `objective_completed` al completarse cada objetivo individual.
  - **`collect_items`**: cada ítem tiene una bandera booleana `collected`; una vez marcado no puede volver a recogerse y el progreso del objetivo se calcula de forma determinista con `.filter(i => i.collected).length`, evitando cualquier doble conteo por colisiones simultáneas de varios jugadores.
  - **`hold_zone`**: en cada tick se comprueba con un único `.some(...)` si existe al menos un jugador vivo dentro de la zona (un solo incremento por tick sin importar cuántos jugadores estén dentro a la vez) y, una vez alcanzado el objetivo, queda bloqueado en `completed = true` para impedir decrementos o re-disparos posteriores.
- **Desbloqueo del portal (`objectives.every(o => o.completed)`)**:
  - Cada escenario inicia con `portalUnlocked = false` (portal visualmente rojo y cerrado).
  - El servidor marca `portalUnlocked = true` y emite `portal_unlocked` únicamente cuando **todos** los microobjetivos del escenario están completados (`objectives.every(o => o.completed)`).
  - Cuando cualquier jugador vivo entra en el `TriggerZone` con el portal desbloqueado:
    - Si `targetScene` es un `SceneId` (`scene_1 -> scene_2 -> scene_3 -> scene_4 -> scene_5`), cambia toda la sala al siguiente escenario, cura a todos los jugadores a `100 HP`, los reposiciona en los `spawnPoints`, reinicia los objetivos del nuevo nivel y emite `scene_changed`.
    - Si `targetScene === null` (`scene_5`), dispara `run_completed`.
- **Orientación visual en mapas grandes (`GameEngine.ts`)**:
  - El cliente ajusta la distancia de niebla según la escala de las arenas y proyecta **balizas verticales de navegación** (haces luminosos visibles desde cualquier altura) sobre los ítems de `collect_items`, zonas `hold_zone` y el portal de salida.

### `team_wipe`, `run_completed`, `restart_run` y `return_to_lobby`
- **`team_wipe`**: ocurre si todos los jugadores conectados en la sala están caídos (`!anyAlive`, ya sea por daño enemigo o por desconexión del último jugador vivo durante `'playing'`). Incrementa `roundGeneration`, revive a todo el equipo en los spawns del escenario actual con `100 HP`, reaparece enemigos y botiquines, bloquea el portal y emite `team_wipe`.
- **`run_completed` (Victoria)**: al alcanzar la extracción final en `scene_5`, cambia la fase a `'victory'`, marca `isVictory = true`, incrementa `roundGeneration`, detiene el tick loop, calcula `elapsedMs` desde `runStartedAt` y emite `run_completed` junto con las estadísticas autoritativas (`PlayerMatchStats`) de cada jugador.
- **`restart_run`**: reinicia la partida completa a `scene_1` en fase `'playing'`, reinicia `isVictory`, `runStartedAt`, estadísticas, cooldowns y entidades, y reanuda el tick loop emitiendo `scene_changed` / `match_started`.
- **`return_to_lobby`**: devuelve la sala a fase `'lobby'`, pausa el tick loop, incrementa `roundGeneration`, reinicia el estado de preparación (`isReady`) y emite `room_state_updated` a toda la sala.

---

## 4. Contratos de Red y Esquemas (`shared/src/types.ts`)

### Esquemas principales (`RoomPhase`, `PlayerMatchStats`, `PlayerState`, `RoomState`)

- **`SceneId`**: `'scene_1' | 'scene_2' | 'scene_3' | 'scene_4' | 'scene_5'`
- **`RoomPhase`**: `'lobby' | 'playing' | 'victory'`
- **`FirearmId`**: `'pistol' | 'shotgun' | 'smg'`
- **`WeaponId`**: `'melee' | FirearmId` (`'melee' | 'pistol' | 'shotgun' | 'smg'`)
- **`GlobalSkillBranch`**: `'vitality' | 'mobility' | 'tactics'`
- **`PlayerSkillState`**: estado de progresión de sesión del jugador (`level`, `xp`, `xpToNextLevel`, `skillPoints`, `globalSkills: Record<GlobalSkillBranch, number>` con rango `0–3` y `weaponLevels: Record<WeaponId, number>` con rango `1–4`).
- **`WEAPON_STATS`**: tabla unificada indexada por `FirearmId` (`pistol`, `shotgun`, `smg`) con daño, cadencia (`fireCooldownMs`), alcance (`range`), cargador (`magSize`), reserva máxima (`reserveMax`), recarga (`reloadDurationMs`), perdigones (`pellets`), dispersión (`spreadRad`), multiplicador de *headshot* (`headshotMultiplier`), modo automático (`automatic`) y empuje (`knockbackDist` de escopeta).
- **`ObjectiveType`**: `'eliminate_enemies' | 'collect_items' | 'hold_zone'`
- **`ObjectiveDefinition`**: definición declarativa en `LEVELS` por escenario (`id`, `type`, `label`, `target`, y configuración específica: lista de ítems con posición para `collect_items` o centro/radio/duración para `hold_zone`).
- **`ObjectiveState`**: estado autoritativo sincronizado por red (`id`, `type`, `label`, `current`, `target`, `completed`, estado de ítems `collected` para `collect_items` y geometría/estado activo para `hold_zone`).
- **`CrateRewardKind`**: `'credits' | 'medkit_and_credits' | 'bonus_boost'`
- **`SupplyCrateState`**: estado autoritativo de cada caja de suministros del escenario (`id`, `position`, `rewardKind`, `opened`, `openedBy`).
- **`LevelBonusSummary`**: resumen autoritativo de bonus otorgados al cerrar un escenario (`noDeathBonus`, `speedBonus`, `allCratesBonus`, total de créditos otorgados).
- **`PlayerInventory`**: inventario portable de sesión por jugador (`{ medkits: number }`, acotado por `SHOP_MEDKIT_MAX = 2`).
- **`SHOP_ITEMS`**: catálogo compartido con los ítems adquiribles en la Tienda de Sesión agrupados en Armas/Munición (`pistol`, `ammo_pack`, `shotgun`, `shotgun_ammo`, `smg`, `smg_ammo`) y Suministros (`medkit_pack`, `damage_tonic`, `stamina_tonic`, `boots_upgrade`), su coste en `credits` y metadatos de efecto.
- **`PlayerTickSync`**: proyección ligera sincronizada en `world_tick` con el estado económico, inventario, potenciadores, arsenal y progresión por jugador (incluyendo `credits`, `cratesOpened`, `damageBoostRemainingMs`, `staminaBoostRemainingMs`, `meleeUpgradeLevel`, `inventory`/`medkits`, `equippedWeapon`, `ownedWeapons`, `weaponAmmo`, `isReloading`, `maxHp` y `skills: PlayerSkillState`).
- **`PlayerMatchStats`**: `{ kills: number; damageDealt: number; deaths: number; healsUsed: number; credits: number; cratesOpened: number }`
- **`PlayerState`**:
  - Identidad y apariencia: `id`, `name`, `color`
  - Transform, combate, arsenal y habilidades: `position: Vec3`, `yaw`, `pitch`, `hp`, `maxHp`, `isAlive`, `damageBoostRemainingMs: number`, `staminaBoostRemainingMs: number`, `meleeUpgradeLevel: number`, `inventory: PlayerInventory`, `equippedWeapon: WeaponId`, `ownedWeapons: WeaponId[]`, `weaponAmmo: WeaponAmmoState` (`Record<FirearmId, { inMag: number; reserve: number }>`), `isReloading: boolean`, `skills: PlayerSkillState`
  - Lobby y estadísticas: `isReady: boolean`, `stats: PlayerMatchStats` (el rol de Host se identifica vía `hostId` en `RoomState`)
- **`DifficultyScale`**: perfil de dificultad dinámica calculado por `getCoopDifficultyScaling(playerCount)` (`playerCount`, `hpMultiplier`, `damageMultiplier`, `extraRunners`, etiqueta de dificultad) y sincronizado con Lobby/HUD.
- **`RoomState`**:
  - Identidad y fase: `roomCode`, `phase: RoomPhase`, `hostId: string | null`, `sceneId: SceneId`
  - Entidades: `players: PlayerState[]`, `enemies: EnemyState[]`, `pickups: PickupState[]`, `objectives: ObjectiveState[]`, `crates: SupplyCrateState[]`
  - Progreso y dificultad: `portalUnlocked: boolean`, `isVictory: boolean`, `elapsedMs: number | null`, `difficultyScale: DifficultyScale`

### `ClientToServerEvents` (`shared/src/types.ts`)

| Evento | Payload | Respuesta / Efecto en servidor |
| :--- | :--- | :--- |
| `join_room` | `{ roomCode: string, playerName: string }` | Callback `ack: JoinRoomAck` (`ok: true` con `playerId` + `room`, o `ok: false` con `error`). Crea la sala en `'lobby'` si no existe, aplica *mid-match join* si está en `'playing'` y emite `player_joined` / `room_state_updated` al resto. |
| `set_ready` | `{ ready: boolean }` | Actualiza el estado `isReady` del jugador en `'lobby'` y difunde `room_state_updated` a la sala. |
| `start_match` | *(sin payload)* | Solo válido si lo emite el **Host** en fase `'lobby'`. Cambia la fase a `'playing'`, inicializa `scene_1`, reinicia `PlayerMatchStats`, arranca el tick loop (`10 Hz`) y emite `match_started`. |
| `leave_room` | *(sin payload)* | Retira voluntariamente al jugador de la sala, emite `player_left`, transfiere el Host al siguiente jugador más antiguo si correspondía (`room_state_updated`) y destruye la sala si queda vacía. |
| `return_to_lobby` | *(sin payload)* | Regresa la sala a fase `'lobby'`, pausa el tick loop, incrementa `roundGeneration`, limpia estado de partida y emite `room_state_updated`. |
| `player_move` | `{ position: Vec3, yaw: number, pitch: number }` | Actualiza transform del jugador vivo (solo en `'playing'`), comprueba pickups y trigger de portal. Emite `player_moved` al resto o `scene_changed` / `run_completed` a la sala. |
| `player_attack` | `{ yaw: number, timestamp: number, attackType: 'light' \| 'kick' }` | Valida cooldown y arco frontal; acumula `damageDealt` y `kills` en `PlayerMatchStats`; emite `enemy_hit` por cada impacto, `world_tick` actualizado y `portal_unlocked` si no quedan enemigos. |
| `switch_weapon` | `{ weapon: WeaponId }` | Alterna el arma equipada del jugador (`'melee'`, `'pistol'`, `'shotgun'` o `'smg'`) validando que pertenezca a `ownedWeapons`. Cancela cualquier recarga en curso incrementando `reloadGenByPlayer` y limpiando `reloadTimers`. |
| `player_shoot` | `{ origin: Vec3, direction: Vec3 }` | Valida estado vivo, arma de fuego equipada en `ownedWeapons`, `!isReloading`, cadencia (`WEAPON_STATS[weaponId].fireCooldownMs`) y munición (`weaponAmmo[weaponId].inMag > 0`); aplica dispersión autoritativa en servidor (`applySpread`), ejecuta `rayIntersectAABB` por perdigón contra `level.blocks` y enemigos vivos (con headshot y knockback de escopeta), descuenta munición y emite un único `shot_fired` (`weaponId` + `hits[]`) y `enemy_hit` (si impacta). |
| `reload_weapon` | *(sin payload)* | Inicia una recarga autoritativa del arma de fuego equipada (`WEAPON_STATS[weaponId].reloadDurationMs`) si su cargador no está lleno y hay reserva (`weaponAmmo[weaponId].reserve > 0`), protegida por `reloadTimers`, `reloadGenByPlayer` y `roundGeneration`. |
| `buy_shop_item` | `{ itemId: ShopItemId }` | Valida saldo (`credits`), estado vivo y topes (`SHOP_MEDKIT_MAX`, `SHOP_MELEE_UPGRADE_MAX`, posesión en `ownedWeapons` y tope de reserva en `weaponAmmo`) de forma atómica sin doble gasto; aplica la compra y responde mediante `shop_purchase_result`. |
| `upgrade_global_skill` | `{ branch: GlobalSkillBranch }` | Valida fase `'playing'`, `skillPoints >= 1` y rango actual `< 3` en la rama (`vitality`, `mobility` o `tactics`); descuenta `1 skillPoint`, aplica el efecto (incluyendo nuevo `maxHp` en `vitality`) y responde mediante `skill_upgrade_result`. |
| `upgrade_weapon` | `{ weaponId: WeaponId }` | Valida fase `'playing'`, posesión en `ownedWeapons`, nivel actual `< 4` y saldo suficiente (`70 / 120 / 180 ₡`); descuenta `credits`, sube el nivel del arma (`Nv. 1–4`), ajusta cargador/reserva/estadísticas y responde mediante `skill_upgrade_result`. |
| `use_medkit` | *(sin payload)* | Consume `1` botiquín de `PlayerInventory.medkits` si el jugador está vivo y con `hp < maxHp`; cura `+45 HP` (`SHOP_MEDKIT_HEAL`), incrementa `healsUsed` y sincroniza el estado. |
| `restart_run` | *(sin payload)* | Reinicia la partida completa a `scene_1` en fase `'playing'`, reinicia estadísticas y emite `scene_changed` / `match_started` a toda la sala. |

### `ServerToClientEvents` (`shared/src/types.ts`)

| Evento | Payload | Descripción |
| :--- | :--- | :--- |
| `room_state_updated` | `RoomState` | Sincronización de estado de sala tras cambios de fase (`'lobby'`/`'victory'`), estado `isReady`, transferencia de Host o `return_to_lobby`. |
| `match_started` | `RoomState` / payload de inicio | Indica a todos los clientes que el Host inició la partida (`phase: 'playing'`), cargando `scene_1` y activando el bucle jugable. |
| `player_joined` | `PlayerState` | Un nuevo compañero entró a la sala. |
| `player_left` | `playerId: string` | Un compañero abandonó (`leave_room`) o se desconectó de la sala. |
| `player_moved` | `PlayerMovedEvent` | Posición y rotación actualizada de un jugador remoto. |
| `scene_changed` | `SceneChangeEvent` | Transición sincronizada de escenario (o reinicio a `scene_1`) con jugadores, enemigos, pickups, `objectives` y estado del portal. |
| `world_tick` | `{ enemies: EnemyState[], objectives: ObjectiveState[], crates: SupplyCrateState[], playerSync: PlayerTickSync[], difficultyScale: DifficultyScale }` | Estado autoritativo de enemigos, microobjetivos (`objectives`), cajas y sincronización compacta de jugadores (`PlayerTickSync`: `credits`, `damageBoostRemainingMs`, `staminaBoostRemainingMs`, `meleeUpgradeLevel`, `medkits`, `equippedWeapon`, `ownedWeapons`, `weaponAmmo`, `isReloading`) enviado a `10 Hz` (solo durante `'playing'`) y tras impactos/cambios. |
| `player_damaged` | `PlayerDamagedEvent` | Daño recibido por un jugador (`hp`, `isAlive`, `damage`, `attackerId`); incrementa `deaths` si cae a `0 HP`. |
| `player_respawned` | `PlayerRespawnedEvent` | Reaparición individual de un jugador tras `PLAYER_RESPAWN_MS`. |
| `enemy_hit` | `EnemyHitEvent` | Confirmación autoritativa de golpe o disparo sobre un enemigo (`attackType`, `hp`, `killed`, `position`, bonificación de headshot si aplica). |
| `shot_fired` | `ShotFiredEvent` | Difunde un disparo autoritativo agrupado (`shooterId`, `weaponId: FirearmId`, `origin` y arreglo `hits[]` con punto de impacto, enemigo alcanzado y flag de *headshot* por rayo/perdigón) para renderizar trazadores 3D multijugador (incluidos los 6 perdigones de escopeta en un solo paquete) y audio en clientes. |
| `objective_completed` | `ObjectiveCompletedEvent` | Confirmación autoritativa de que un microobjetivo individual fue completado (dispara feedback en HUD y `playObjectiveComplete`). |
| `crate_opened` | `CrateOpenedEvent` | Confirmación autoritativa de apertura por proximidad de una caja de suministros (`crateId`, `openedBy`, `rewardKind`, créditos/curación/buff aplicados; dispara `playCrateOpen` y feedback en HUD). |
| `scene_bonus_awarded` | `SceneBonusAwardedEvent` | Resumen autoritativo `LevelBonusSummary` (`noDeathBonus`, `speedBonus`, `allCratesBonus`) otorgado al completar un escenario (dispara `playBonus` y notificación en HUD). |
| `shop_purchase_result` | `ShopPurchaseResultEvent` | Resultado autoritativo de una compra en tienda (`ok`, `itemId`, saldo actualizado de `credits`, inventario/mejora aplicada o motivo de error para feedback en UI). |
| `skill_upgrade_result` | `SkillUpgradeResultEvent` | Resultado autoritativo de una mejora en el Árbol Global (`upgrade_global_skill`) o por arma (`upgrade_weapon`) con estado `ok`, tipo/objetivo, `skills` actualizado, `credits` y motivo de error si fue rechazada. |
| `player_leveled_up` | `PlayerLeveledUpEvent` | Notifica que un jugador subió de nivel de sesión (`playerId`, `newLevel`, `skillPoints`, `xp`, `xpToNextLevel`); dispara el sonido `playLevelUp` y aviso en HUD. |
| `portal_unlocked` | `PortalUnlockedEvent` | Todos los microobjetivos del escenario fueron completados (`objectives.every(o => o.completed)`); el portal queda abierto. |
| `team_wipe` | `TeamWipeEvent` | Todos los jugadores cayeron; reinicio completo del escenario actual (incluye reinicio de `objectives`). |
| `pickup_consumed` | `PickupConsumedEvent` | Un jugador recogió un botiquín (`pickupId`, `playerHp`, `healAmount`); incrementa `healsUsed`. |
| `run_completed` | `RunCompletedEvent` | Extracción final completada en `scene_5` (`sceneId`, `elapsedMs`, `triggeredBy` y estadísticas autoritativas `PlayerMatchStats` por jugador). |

---

## 5. Constantes Reales de Balance (`shared/src/types.ts`)

### Sala, Jugador y Red

| Constante | Valor | Notas |
| :--- | :--- | :--- |
| `MAX_PLAYERS_PER_ROOM` | `4` | Máximo de jugadores cooperativos por sala |
| `PLAYER_COLORS` | `#ef4444`, `#3b82f6`, `#22c55e`, `#f59e0b` | Rojo, Azul, Verde, Ámbar |
| `PLAYER_RADIUS` | `0.4` | Radio horizontal de colisión (m) |
| `PLAYER_HEIGHT` | `1.8` | Altura total de colisión (m) |
| `PLAYER_EYE_HEIGHT` | `1.6` | Altura de cámara en primera persona (m) |
| `MAX_PLAYER_HP` | `100` | Salud máxima del jugador |
| `PLAYER_RESPAWN_MS` | `5000` | Tiempo de respawn individual (5 s) |
| `NETWORK_SEND_INTERVAL_MS` | `50` | Cadencia máxima de envío del cliente (`20 Hz`) |
| `SERVER_TICK_MS` | `100` | Cadencia del tick autoritativo del servidor (`10 Hz`) |

### Combate y Botiquines

| Constante | Valor | Notas |
| :--- | :--- | :--- |
| `PLAYER_ATTACK_ARC_COS` | `0.35` | Coseno mínimo del cono frontal de impacto |
| `PLAYER_ATTACK_COOLDOWN_MS` | `500` | Cooldown de ataque rápido (`light`) |
| `PLAYER_ATTACK_RANGE` | `2.8` | Alcance base de `light` (m) |
| `PLAYER_ATTACK_DAMAGE` | `35` | Daño de `light` |
| `ENEMY_KNOCKBACK_DIST` | `2.6` | Empuje base de `light` (m) |
| `ENEMY_STUN_MS` | `450` | Duración de aturdimiento de `light` (ms) |
| `PLAYER_KICK_COOLDOWN_MS` | `2500` | Cooldown de Patada (`kick`) |
| `PLAYER_KICK_RANGE` | `3.1` | Alcance base de `kick` (m) |
| `PLAYER_KICK_DAMAGE` | `20` | Daño de `kick` |
| `PLAYER_KICK_KNOCKBACK_DIST` | `5.5` | Empuje base de `kick` (m) |
| `PLAYER_KICK_STUN_MS` | `900` | Duración de aturdimiento de `kick` (ms) |
| `PICKUP_HEAL_AMOUNT` | `40` | Curación por botiquín (+40 HP) |
| `PICKUP_RADIUS` | `1.35` | Radio horizontal de recolección (m) |
| `OBJECTIVE_ITEM_PICKUP_RADIUS` | `1.6` | Radio horizontal de recolección para ítems de `collect_items` (m) |
| `HOLD_ZONE_DECAY_RATE` | `0.25` | Tasa de decaimiento por segundo en `hold_zone` cuando no hay jugadores vivos dentro |

### Recompensas, Moneda de Sesión y Cajas de Suministros (Hito 10)

| Constante | Valor | Notas |
| :--- | :--- | :--- |
| `CREDITS_PER_RUNNER` | `15` | Créditos de sesión por eliminar un `runner` |
| `CREDITS_PER_BRUTE` | `40` | Créditos de sesión por eliminar un `brute` |
| `CREDITS_PER_OBJECTIVE` | `30` | Créditos de sesión al completar un microobjetivo |
| `BONUS_NO_DEATH_CREDITS` | `50` | Bonus de escenario (`noDeathBonus`) por completar sin muertes |
| `BONUS_SPEED_CREDITS` | `40` | Bonus de escenario (`speedBonus`) por completar dentro del tiempo objetivo |
| `BONUS_ALL_CRATES_CREDITS` | `35` | Bonus de escenario (`allCratesBonus`) por abrir todas las cajas del nivel |
| `CRATE_OPEN_RADIUS` | `1.7` | Radio de apertura automática por proximidad (m) sin conflicto con combate |
| `BOOST_DURATION_MS` | `12000` | Duración del potenciador temporal de daño `bonus_boost` (`12 s`) |
| `BOOST_DAMAGE_MULTIPLIER` | `1.25` | Multiplicador de daño (`+25%`) aplicado en servidor durante `bonus_boost` |

### Tienda de Sesión, Inventario Portátil y Arsenal Primitivo (Hitos 12, 14 y 15)

| Constante / Ítem | Valor | Notas |
| :--- | :--- | :--- |
| `SHOP_MEDKIT_HEAL` | `45` | Curación al usar un botiquín portátil con `Q` (`+45 HP`) |
| `SHOP_MEDKIT_MAX` | `2` | Capacidad máxima simultánea en `PlayerInventory.medkits` |
| `SHOP_DAMAGE_TONIC_DURATION_MS` | `20000` | Duración del tónico de daño `damage_tonic` (`20 s`) |
| `SHOP_STAMINA_TONIC_DURATION_MS` | `25000` | Duración del tónico de resistencia `stamina_tonic` (`25 s`, `staminaBoostRemainingMs`) |
| `SHOP_MELEE_UPGRADE_MAX` | `2` | Nivel máximo de mejora melee (`meleeUpgradeLevel`) por sesión |
| `SHOP_MELEE_UPGRADE_STEP` | `0.1` | Incremento de daño melee por nivel (`+10%` por nivel, hasta `+20%`) |
| `SHOP_ITEMS.medkit_pack` | `40 ₡` | Suministro — añade `+1` botiquín portátil (`Q`, `+45 HP`, máx. `2`) |
| `SHOP_ITEMS.damage_tonic` | `55 ₡` | Suministro — activa buff de daño durante `20 s` |
| `SHOP_ITEMS.stamina_tonic` | `45 ₡` | Suministro — activa buff de resistencia durante `25 s` |
| `SHOP_ITEMS.boots_upgrade` | `120 ₡` | Suministro — sube `meleeUpgradeLevel` (`+10%` daño melee por nivel, máx. `2`) |
| `SHOP_ITEMS.pistol` | `60 ₡` | Arma — desbloquea `pistol` en `ownedWeapons` con cargador y reserva iniciales |
| `SHOP_ITEMS.ammo_pack` | `35 ₡` | Munición — repone munición de reserva de pistola (`weaponAmmo.pistol.reserve`, hasta `48`) |
| `SHOP_ITEMS.shotgun` | `95 ₡` | Arma — desbloquea `shotgun` en `ownedWeapons` con cargador y reserva iniciales |
| `SHOP_ITEMS.shotgun_ammo` | `40 ₡` | Munición — repone `+12` cartuchos de reserva de escopeta (`weaponAmmo.shotgun.reserve`, hasta `24`) |
| `SHOP_ITEMS.smg` | `115 ₡` | Arma — desbloquea `smg` automático en `ownedWeapons` con cargador y reserva iniciales |
| `SHOP_ITEMS.smg_ammo` | `40 ₡` | Munición — repone `+56` balas de reserva de SMG (`weaponAmmo.smg.reserve`, hasta `112`) |

### Tabla Unificada de Armas de Fuego (`WEAPON_STATS`, Hito 15)

Todas las armas de fuego (`FirearmId = 'pistol' | 'shotgun' | 'smg'`) comparten el mismo contrato `FirearmStats` en `WEAPON_STATS` (`shared/src/types.ts`) y la misma tubería autoritativa de disparo (`applySpread` + `rayIntersectAABB` + `shot_fired.hits`):

| Parámetro | `pistol` | `shotgun` | `smg` | Notas |
| :--- | :---: | :---: | :---: | :--- |
| Daño base (`damage`) | `45` | `22` (x6 = `132` máx.) | `20` | Escalable por *headshot* y `bonus_boost` (`1.25x`) |
| Cadencia (`fireCooldownMs`) | `320 ms` | `850 ms` | `110 ms` | Validada autoritativamente en servidor |
| Fuego automático (`automatic`) | `false` | `false` | `true` | Ráfaga continua al mantener disparo en SMG |
| Alcance (`range`) | `28 m` | `14 m` | `26 m` | Acotado por `closestWallDist` contra `level.blocks` |
| Cargador (`magSize`) | `12` | `6` | `28` | Estado por arma en `weaponAmmo[id].inMag` |
| Reserva inicial / máx. (`initialReserve` / `reserveMax`) | `24` / `48` | `12` / `24` | `56` / `112` | Paquetes de munición (`ammoPackAmount`): `+24` / `+12` / `+56` |
| Recarga (`reloadDurationMs`) | `1350 ms` | `1900 ms` | `1650 ms` | Cancelable por cambio de arma, muerte, escena o wipe |
| Perdigones (`pellets`) | `1` | `6` | `1` | Todos los impactos del disparo viajan en `shot_fired.hits[]` |
| Dispersión (`spreadRad`) | `0` | `0.085 rad` | `0.028 rad` | Aplicada autoritativamente en servidor vía `applySpread` |
| *Headshot* (`headshotMultiplier`) | `1.5x` | `1.25x` | `1.4x` | Evaluado sobre el tercio superior del AABB enemigo |
| Empuje (`knockbackDist`) | `0` | `1.5 m` | `0` | Empuje de escopeta acotado a obstáculos AABB y `level.bounds` |

### Progresión XP, Árbol de Habilidades Global y Mejoras por Arma (Hito 16)

| Constante / Regla | Valor | Notas |
| :--- | :--- | :--- |
| `XP_PER_RUNNER` | `20` | XP otorgada al eliminar un `runner` |
| `XP_PER_BRUTE` | `55` | XP otorgada al eliminar un `brute` |
| `XP_PER_OBJECTIVE` | `40` | XP otorgada al completar un microobjetivo |
| `XP_PER_SCENE_CLEAR` | `75` | XP otorgada al superar un escenario |
| `xpToNextLevel(level)` | `100 + (level - 1) * 60` | Curva de experiencia requerida por nivel (`100`, `160`, `220`, ...) |
| Árbol Global — `vitality` (máx. 3) | `+15 maxHp` / nivel | Coste: `1 skillPoint` por rango (hasta `+45 maxHp`) |
| Árbol Global — `mobility` (máx. 3) | `-12%` gasto / `+12%` regen stamina / nivel | Coste: `1 skillPoint` por rango; aplicado en `physics.ts` |
| Árbol Global — `tactics` (máx. 3) | `+15%` créditos / nivel | Coste: `1 skillPoint` por rango; aplicado en recompensas de servidor |
| Mejoras por Arma (`Nv. 1–4`) — Costes | `70 / 120 / 180 ₡` | Costes en créditos para subir a `Nv. 2`, `Nv. 3` y `Nv. 4` |
| Mejora `melee` (por nivel sobre `Nv. 1`) | `+15%` daño / `+10%` empuje | Aplicado a ataques `light` y `kick` en servidor |
| Mejora armas de fuego (por nivel sobre `Nv. 1`) | `+12%` daño, `+2`/`+6` cargador, `+25%` reserva, `-10%` recarga | `+2` cargador en `pistol`/`shotgun`; `+6` cargador en `smg` |

### Stamina y Parkour Avanzado (Local en Cliente)

| Constante / Parámetro | Valor | Notas |
| :--- | :--- | :--- |
| `MAX_STAMINA` | `100` | Capacidad máxima de stamina local |
| `STAMINA_SPRINT_COST_PER_SEC` | `24` | Coste continuo por segundo al correr (`Shift`) |
| `STAMINA_SLIDE_COST` | `24` | Coste instantáneo al iniciar *slide* (`C` / `ControlLeft`) |
| `STAMINA_VAULT_COST` | `18` | Coste instantáneo al ejecutar *vault* (`Shift + Espacio`) |
| `STAMINA_KICK_COST` | `22` | Coste instantáneo al lanzar Patada (`E` / Clic Der.) |
| `STAMINA_REGEN_DELAY_MS` | `700` | Pausa antes de iniciar regeneración tras un gasto (ms) |
| `STAMINA_REGEN_PER_SEC` | `28` | Velocidad de regeneración por segundo |
| `STAMINA_MIN_RESUME` | `20` | Umbral mínimo tras agotamiento para reanudar acciones |
| *Slide* (duración / burst / cámara) | `0.55 s` / `12.8 m/s` / `0.9 m` | Con decaimiento, *FOV boost* y supresión de *auto-climb* |
| *Vault* (altura máx. bloque) | `<= 1.25 m` | *Mantle* acelerado + impulso frontal (*forward carry*) |
| `MANTLE_MAX_HEIGHT_DIFF` (High Ledge Grab) | `1.15 m` | Diferencia vertical máx. para trepar bordes en el aire (`~2.2 m–2.5 m` tras salto) |
| `MANTLE_REACH_MARGIN` (High Ledge Grab) | `0.32 m` | Margen horizontal de alcance en el aire para enganchar el borde |

### Estadísticas de Enemigos (`ENEMY_STATS`)

| Parámetro | `runner` | `brute` |
| :--- | :---: | :---: |
| `maxHp` | `100` | `220` |
| `radius` | `0.45` | `0.68` |
| `height` | `1.8` | `2.35` |
| `speed` | `3.6` | `2.35` |
| `attackRange` | `1.6` | `2.05` |
| `attackDamage` | `20` | `34` |
| `attackCooldownMs` | `1100` | `1450` |
| `lightKnockbackScale` | `1.0` | `0.3` |
| `kickKnockbackScale` | `1.0` | `0.85` |

---

## 6. Escenarios Actuales (`shared/src/levels.ts`)

Cada escenario declara además sus propios límites rectangulares `level.bounds` utilizados por el servidor para validar posiciones y empuje de entidades.

| ID | Nombre | Tamaño (`bounds`) | Spawn Seguro | Enemigos | Microobjetivos | Botiquines | Destino del Trigger |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| `scene_1` | Patio Vertical | `36m × 36m` | `3.2 m` | 5 `runner` | 1 objetivo: `eliminate_enemies` (5) | 2 (`+40 HP`) | `scene_2` (`Portal -> scene_2`) |
| `scene_2` | Azoteas al Atardecer | `44m × 40m` | `3.4 m` | 5 `runner` + 1 `brute` | 2 objetivos: `eliminate_enemies` (6) + `collect_items` (3 baterías) | 2 (`+40 HP`) | `scene_3` (`Portal -> scene_3`) |
| `scene_3` | Torre de Extracción | `46m × 46m` | `3.6 m` | 5 `runner` + 2 `brute` | 2 objetivos: `eliminate_enemies` (7) + `hold_zone` (`8 s`) | 2 (`+40 HP`) | `scene_4` (`Portal -> scene_4`) |
| `scene_4` | Estacionamiento Subterráneo | `52m × 42m` | `3.2 m` | 6 `runner` + 2 `brute` | 3 objetivos: `eliminate_enemies` (8) + `collect_items` (3 fusibles) + `hold_zone` (`6 s`) | 3 (`+40 HP`) | `scene_5` (`Portal -> scene_5`) |
| `scene_5` | Puente de Evacuación | `34m × 68m` | `3.4 m` | 7 `runner` + 3 `brute` | 3 objetivos: `eliminate_enemies` (10) + `collect_items` (2 balizas) + `hold_zone` (`10 s`) | 3 (`+40 HP`) | `null` (`Extracción Final` → Victoria) |

---

## 7. Configuración de Producción y Despliegue (Hito 13)

La arquitectura de producción separa el servidor autoritativo (proceso Node.js persistente para Socket.io y tick loop a `10 Hz`) del cliente estático (Vite/React/Three.js), siguiendo la guía en [`docs/DEPLOYMENT.md`](DEPLOYMENT.md):

- **Scripts de compilación y arranque en raíz (`package.json`)**:
  - `build:shared` → compila `@tld/shared` como dependencia previa obligatoria.
  - `build:server` → compila `server/` a `server/dist`.
  - `build:client` → ejecuta verificación de tipos y genera el bundle estático `client/dist`.
  - `start:server` → arranca `node dist/index.js` en `@tld/server` sin dependencias de desarrollo (`tsx`).
- **Normalización multi-origen de `CORS_ORIGIN` (`server/src/index.ts`)**:
  - Acepta `*` (desarrollo) o una lista de orígenes separados por comas (p. ej. `https://tu-proyecto.vercel.app,http://localhost:5173`), aplicando limpieza de espacios y eliminación de barras finales (`/`) tanto en Express como en Socket.io.
- **Binding de red (`0.0.0.0`)**:
  - El servidor HTTP/WebSocket escucha en `0.0.0.0` usando `process.env.PORT` (por defecto `3001`), asegurando compatibilidad directa con contenedores y plataformas PaaS (Render, Railway, Fly.io).
- **Endpoint de salud (`GET /health`)**:
  - Devuelve `200 OK` con `{ ok: true, service: 'the-last-dance-server', uptimeSec, activeRooms }`, utilizado por los health checks de plataforma y para verificar el estado del servidor tras un *cold start*.
- **Manifiestos de plataforma y URL del servidor**:
  - **`render.yaml`** (raíz): Blueprint para desplegar `server/` en Render con `npm install && npm run build:shared && npm run build:server`, `npm run start:server` y health check `/health`.
  - **`client/vercel.json`**: reglas de rewrite SPA para Vercel que garantizan la carga de enlaces directos e invitaciones `?room=CODIGO`.
  - **`VITE_SERVER_URL`** (`client/src/network/socketClient.ts`): variable de entorno inyectada en build de Vercel para apuntar al servidor público (con fallback automático a `http://<hostname>:3001` en desarrollo local).
