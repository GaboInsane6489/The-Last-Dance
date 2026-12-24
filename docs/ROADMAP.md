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
| **Arsenal Primitivo II (Escopeta y Rifle/SMG + Inventario)** | Hito 15 | Planificado (Siguiente: Hito 15) |
| **XP/Habilidades, Arquetipos, Riesgo/Revive y Enemigos** | Hitos 16 – 19 | Planificados |
| **Mundo 2 + Bosses, Enemigos Voladores y Cierre de Alpha** | Hitos 20 – 22 | Planificados |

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

---

## Hito Actual (Completado)

- [x] **Hito 14.5 — Identidad Visual de GitHub, Logo SVG, Favicon y README Neón** *(Completado)*
  - Banner SVG principal, separadores vectoriales, iconos SVG en `docs/assets/icons/` y favicon para el cliente web.
  - Rediseño integral de `README.md` sin emojis con badges `shields.io` (`for-the-badge` / `flat-square`), enlaces en vivo a Vercel y Render, tabla actualizada hasta Hito 14 y controles completos.
  - Licencia MIT pulida (`Copyright (c) 2026 GaboInsane6489 / The Last Dance`) y documentación viva sincronizada.

---

## Hitos Planificados (Hito 15 – Hito 22)

- [ ] **Hito 15 — Arsenal Primitivo II (*Escopeta* y *Rifle/SMG* + gestión de arsenal/inventario de sesión)** *(Siguiente)*
  - Expansión del arsenal primitivo con roles diferenciados (corto alcance con dispersión vs fuego sostenido), cambio rápido de armas y gestión de arsenal/inventario durante la sesión.
- [ ] **Hito 16 — XP de sesión, niveles y Menú de Habilidades y Mejoras**
  - Progresión dentro de la misma partida (sin persistencia aún): ganar XP por bajas/objetivos, subir niveles de sesión y acceder a un **Menú de Habilidades y Mejoras** para subir daño y niveles de habilidades.
- [ ] **Hito 17 — 4 Arquetipos / Personajes jugables con habilidades únicas**
  - Selección de **4 Arquetipos / Personajes jugables** diferenciados desde el Lobby, cada uno con habilidades activas/pasivas y funcionalidades cooperativas únicas.
- [ ] **Hito 18 — Preparación recomendada, clasificación de riesgo, `% de éxito` orientativo y Revivir compañeros en campo**
  - Indicador de preparación recomendada (no bloqueante), clasificación de riesgo por escenario (`Fácil / Normal / Difícil / Extremo / Infierno`) y `% de éxito` orientativo según el equipo actual.
  - Estado derribado con mecánica cooperativa de **Revivir compañeros en campo** utilizando kits de reanimación comprados en la tienda de sesión.
- [ ] **Hito 19 — Nuevos enemigos (`spitter` y `bomber`) + oleadas/eventos de alarma**
  - Enemigo a distancia (`spitter`) para presionar posiciones elevadas y enemigo explosivo (`bomber`) para romper agrupaciones, combinados con picos controlados de tensión (oleadas y eventos de alarma).
- [ ] **Hito 20 — Mundo 2 (`scene_6`–`scene_10`), cadenas de objetivos, enemigos con salto moderado y Bosses periódicos**
  - **Mundo 1 (`scene_1`–`scene_5`) permanece explícitamente sin bosses y con enemigos simples.**
  - **Mundo 2 (`scene_6`–`scene_10`)** introduce cadenas/secuencias de objetivos dentro del mismo escenario, enemigos sencillos con salto/escalado moderado y **Bosses periódicos** que otorgan recompensas valiosas.
- [ ] **Hito 21 — Enemigos voladores equilibrados, IA de navegación/altura y Playtest real con 4 amigos**
  - Introducción de **enemigos voladores** equilibrados junto con IA mejorada de navegación y control de altura, validados mediante sesiones de **playtest real por internet con 4 amigos**.
- [ ] **Hito 22 — Cierre de Alpha de Gameplay**
  - Consolidación de métricas, balance y hallazgos de playtest, junto con la decisión formal de paso a **persistencia (evaluar Supabase/BD)** y **fase visual final (`.glb`, animaciones y entorno)**.
