# Hoja de Ruta (Roadmap) — The Last Dance

Plan incremental de cortes verticales cortos enfocados en validar el **Alpha de Gameplay** antes de invertir en infraestructura pesada (base de datos/cuentas) o producción visual final (`.glb`).

---

## Estado General

| Fase | Hitos | Estado |
| :--- | :--- | :--- |
| **Vertical Slice Base** | Hitos 1 – 4 | Completados |
| **Pulido de Combate, Onboarding y Docs** | Hito 5 | Completado |
| **Lobby Real, Host, Estadísticas y Auto-Climb** | Hito 6 | Completado |
| **Stamina, Slide, Vault y Spawn Seguro** | Hito 7 | Completado |
| **Motor de Microobjetivos Reutilizable** | Hito 8 | Completado |
| **Escenarios Más Grandes + `scene_4` y `scene_5`** | Hito 9 | Completado |
| **Recompensas, Moneda de Sesión, Bonus y Cajas** | Hito 10 | Completado |
| **Escalado Dinámico, Drop-in Pulido y High Ledge Grab** | Hito 11 | Completado |
| **Opciones (Micro-Pestañas) y Tienda de Sesión Inicial** | Hito 12 | Completado |
| **GitHub, `README.md`, Licencia y Despliegue Real** | Hito 13 | Completado |
| **Arsenal Primitivo I (Pistola Hitscan, Recarga `R` y Tienda)** | Hito 14 | Completado |
| **Identidad Visual de GitHub, Logo SVG, Favicon y README Neón** | Hito 14.5 | Completado |
| **Arsenal Primitivo II (Escopeta, Rifle/SMG y Gestión de Arsenal)** | Hito 15 | Completado |
| **HUD Minimalista + Árbol de Habilidades Global y por Arma** | Hito 16 | Planificado (Siguiente: Hito 16) |
| **Enemigo `climber`, Detección/Alerta y Ruido de Disparo** | Hito 17 | Planificado |
| **Verticalidad Avanzada (Multipiso, Ascensores y Tirolinas)** | Hito 18 | Planificado |
| **Investigación y Optimización de Performance** | Hito 19 | Planificado |
| **Secuencias, 4 Arquetipos, Mundo 2 + Bosses, Voladores y BD/`.glb`** | Hito 20+ | Planificado |

---

## Hitos Completados (Referencia)

- [x] **Hito 1**: Monorepo (`shared`, `server`, `client`), movimiento FPS con físicas AABB, salas cooperativas hasta 4 jugadores y cambio sincronizado de escenario.
- [x] **Hito 2**: Parkour básico (*ledge mantle*), combate melee ligero (`light`), IA enemiga autoritativa (`runner`, `10 Hz`), salud/respawn y portal bloqueado.
- [x] **Hito 3**: Supervivencia cooperativa (`team_wipe`, guarda `roundGeneration`), botiquines (`+40 HP`) y feedback audiovisual inicial (Web Audio + HUD).
- [x] **Hito 4**: Vertical slice completo de 3 escenarios (`scene_1`, `scene_2`, `scene_3`), enemigo pesado (`brute`), Patada (`kick`), extracción final (`run_completed`) y reinicio (`restart_run`).
- [x] **Hito 5**: Fix de raíz del audio de combate, *hitmarker* + daño flotante, leyenda de controles alternable con `H` y documentación viva en `docs/`.
- [x] **Hito 6**: Lobby real pre-partida (`RoomPhase`), Host con transferencia automática, invitación por enlace `?room=CODIGO`, entrada *mid-match*, estadísticas autoritativas en victoria y *auto-climb* hasta `1.15 m`.
- [x] **Hito 7**: Plataformas de inicio elevadas seguras (`3.2 m` / `3.4 m` / `3.6 m`), sistema de stamina local (`MAX_STAMINA = 100`), maniobras *Slide* y *Vault*, sonidos `playSlide`/`playVault` y barra de stamina en HUD.
- [x] **Hito 8**: Motor de microobjetivos reutilizable (`eliminate_enemies`, `collect_items`, `hold_zone`) evaluado autoritativamente a `10 Hz` con prevención de doble conteo, desbloqueo de portal por `objectives.every(o => o.completed)`, visuals 3D, sonidos `playObjectivePickup`/`playObjectiveComplete` y checklist en HUD.
- [x] **Hito 9**: Escenarios más grandes (`scene_1`–`scene_3` expandidos) + nuevos mapas `scene_4` (*Estacionamiento Subterráneo*) y `scene_5` (*Puente de Evacuación*), límites dinámicos `level.bounds`, balizas verticales de navegación y selector de los 5 mapas en el Lobby.
- [x] **Hito 10**: Recompensas, moneda de sesión autoritativa (`credits`), cajas de suministros doradas (`SupplyCrateState`) con apertura automática a `1.7 m` (`credits`, `medkit_and_credits`, `bonus_boost` `+25%` daño por `12 s`), bonus de cierre de escenario (`LevelBonusSummary`), audio `playCrateOpen`/`playBonus` y columnas económicas en Victoria.
- [x] **Hito 11**: Escalado cooperativo determinista `getCoopDifficultyScaling(playerCount)` de `1J` a `4J` (`1.0x`–`1.45x` HP, `1.0x`–`1.22x` daño, `+0`–`+3` corredores extra), drop-in cooperativo sobre spawn elevado sin borrar enemigos dañados y **High Ledge Grab** (`MANTLE_MAX_HEIGHT_DIFF = 1.15 m`, `MANTLE_REACH_MARGIN = 0.32 m`).
- [x] **Hito 12**: Panel de **Opciones (`O`)** con 5 micro-pestañas y persistencia defensiva en `localStorage` (`userSettings.ts`), **Tienda de Sesión autoritativa (`B`)** sin doble gasto (`SHOP_ITEMS`) y **botiquín portátil (`Q`)** (`+45 HP`, máx. `2`).
- [x] **Hito 13**: Repositorio GitHub, `README.md`, Licencia MIT (`LICENSE`), scripts raíz de producción, normalización multi-origen de `CORS_ORIGIN`, `GET /health` enriquecido y manifiestos de despliegue (`render.yaml`, `client/vercel.json`, `docs/DEPLOYMENT.md`).
- [x] **Hito 14**: Arsenal Primitivo I — `WeaponId = 'melee' | 'pistol'`, `PISTOL_STATS` (`45` daño, `320 ms` cooldown, `28 m` alcance, cargador `12`, reserva máx. `48`, recarga `1350 ms`, *headshot* `x1.5`), raycast analítico AABB contra `level.blocks` y enemigos vivos, recarga segura (`reloadTimers` + `reloadGenByPlayer` + `roundGeneration`), viewmodel con retroceso/*muzzle flash*, trazadores (`shot_fired`), audio (`playPistolShot`/`playPistolEmpty`/`playReload`) e integración en Tienda (`pistol` `60 ₡`, `ammo_pack` `35 ₡`).
- [x] **Hito 14.5**: Identidad Visual de GitHub, Logo SVG, Favicon y README Neón — banner SVG principal, separadores vectoriales, iconos SVG en `docs/assets/icons/`, favicon, rediseño integral de `README.md` sin emojis con badges `shields.io` y enlaces en vivo a Vercel y Render, y Licencia MIT actualizada.

---

## Hito Actual (Completado)

- [x] **Hito 15 — Arsenal Primitivo II: Escopeta, Rifle/SMG y Gestión de Arsenal** *(Completado)*
  - `WeaponId = 'melee' | 'pistol' | 'shotgun' | 'smg'`, `FirearmId`, tabla unificada `WEAPON_STATS` y gestión de arsenal mediante `ownedWeapons` + `weaponAmmo`.
  - Dispersión autoritativa en servidor (`applySpread`) con 6 perdigones de escopeta agrupados en un único evento `shot_fired.hits` + empuje (*knockback*), y ráfaga automática de SMG a `110 ms`.
  - Viewmodels primitivos, cambio rápido `1–4` + rueda del mouse, sonidos procedurales `playShotgunShot` y `playSmgShot`, y Tienda de Sesión (`B`) agrupada en *Armas/Munición* (`shotgun` `95 ₡`, `shotgun_ammo` `40 ₡`, `smg` `115 ₡`, `smg_ammo` `40 ₡`) y *Suministros*.

---

## Hitos Planificados (Hito 16 – Hito 20+)

- [ ] **Hito 16 — HUD minimalista + Árbol de habilidades global y por arma (con niveles de arma en sesión)** *(Siguiente)*
  - Rediseño del HUD a una presentación más limpia y minimalista durante la partida.
  - Árbol de habilidades global y por arma con niveles de arma acumulables dentro de la sesión.
- [ ] **Hito 17 — Enemigo `climber` + sistema de detección/alerta (`idle -> alert -> chase`) y ruido de disparo**
  - Nuevo tipo de enemigo `climber` capaz de trepar posiciones elevadas (`1` en `scene_4`, `2` en `scene_5`).
  - Máquina de estados de detección/alerta (`idle -> alert -> chase`) sensible a línea de visión y ruido de disparo.
- [ ] **Hito 18 — Verticalidad avanzada (edificios multipiso, ascensores simples y tirolinas) + expansión de mapas**
  - Incorporación de estructuras multipiso, ascensores simples y tirolinas para explotar al máximo el parkour y el posicionamiento táctico en mapas expandidos.
- [ ] **Hito 19 — Investigación y optimización de performance (`InstancedMesh`, deltas de red, `docs/PERFORMANCE.md`)**
  - Perfilado y optimización de renderizado (`InstancedMesh`) y tráfico de red (deltas compactos), documentando métricas y decisiones en `docs/PERFORMANCE.md`.
- [ ] **Hito 20+ — Secuencias de objetivos, 4 Arquetipos jugables, Mundo 2 (`scene_6`–`scene_10`) con Bosses, enemigos voladores y evaluación de Supabase/BD + `.glb`**
  - Secuencias/cadenas de objetivos, selección de 4 Arquetipos jugables, Mundo 2 (`scene_6`–`scene_10`) con Bosses periódicos (manteniendo Mundo 1 sin bosses), enemigos voladores equilibrados y evaluación final de persistencia (Supabase/BD) y fase visual (`.glb`).
