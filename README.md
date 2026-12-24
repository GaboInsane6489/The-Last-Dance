<div align="center">

<img src="docs/assets/banner.svg" alt="The Last Dance — 3D First-Person Co-op" width="100%" />

<p>
  <em>Juego 3D en primera persona cooperativo (1–4 jugadores) en el navegador, enfocado en parkour ágil, combate táctico y progresión por escenarios.</em>
</p>

<p>
  <a href="https://the-last-dance-ruddy.vercel.app/">
    <img src="https://img.shields.io/badge/JUGAR_EN_VIVO-VERCEL-00F0FF?style=for-the-badge&logo=vercel&logoColor=00F0FF&labelColor=0D1117" alt="Live on Vercel" />
  </a>
  <a href="https://the-last-dance-server.onrender.com/health">
    <img src="https://img.shields.io/badge/API_HEALTH-RENDER-39FF14?style=for-the-badge&logo=render&logoColor=39FF14&labelColor=0D1117" alt="API Health on Render" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white&labelColor=0D1117" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Three.js-00F0FF?style=flat-square&logo=threedotjs&logoColor=00F0FF&labelColor=0D1117" alt="Three.js" />
  <img src="https://img.shields.io/badge/Socket.io-BC13FE?style=flat-square&logo=socketdotio&logoColor=white&labelColor=0D1117" alt="Socket.io" />
  <img src="https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=61DAFB&labelColor=0D1117" alt="React" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-39FF14?style=flat-square&labelColor=0D1117" alt="License: MIT" />
  </a>
</p>

<p>
  <a href="#jugar-ahora">Jugar Ahora</a> &middot;
  <a href="#características-principales">Características</a> &middot;
  <a href="#controles">Controles</a> &middot;
  <a href="#arquitectura-del-monorepo">Arquitectura</a> &middot;
  <a href="#ejecución-local">Ejecución Local</a> &middot;
  <a href="#documentación">Documentación</a> &middot;
  <a href="#licencia">Licencia</a>
</p>

</div>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<h2><img src="docs/assets/icons/play.svg" width="20" height="20" align="absmiddle" alt="" /> Jugar Ahora</h2>

- **Cliente Web (Vercel):** [https://the-last-dance-ruddy.vercel.app/](https://the-last-dance-ruddy.vercel.app/)
- **Estado del Servidor (Render Health):** [https://the-last-dance-server.onrender.com/health](https://the-last-dance-server.onrender.com/health)

Cómo jugar en cooperativo en 3 pasos:

1. Abre el cliente web en tu navegador, elige tu nombre y crea una sala nueva desde el **Lobby**.
2. Copia el enlace directo de invitación (`?room=CODIGO`) y compártelo con hasta **3 amigos** (máximo 4 jugadores por sala).
3. Marca tu estado como **Listo**, selecciona cualquiera de los 5 escenarios y presiona **Iniciar partida** (solo Host).

> **Nota sobre arranque en frío:** El backend está desplegado en el plan gratuito de Render. Si la instancia estaba en reposo, la primera conexión puede tardar entre **30 y 50 segundos** mientras despierta el servidor.

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<h2><img src="docs/assets/icons/parkour.svg" width="20" height="20" align="absmiddle" alt="" /> Características Principales</h2>

| Pilar | Sistemas Implementados (Hitos 1 – 14) |
| :--- | :--- |
| **Parkour y Movilidad** | *Auto-Climb* automático en obstáculos `<= 1.15m`, *High Ledge Grab* aéreo (`~2.2–2.5m`), *Slide* (`C` / `Ctrl`), *Vault* (`Shift + Espacio`) y sistema de **stamina local** de respuesta instantánea. |
| **Combate y Arsenal** | Golpe rápido (`Clic Izq` / `F`), Patada con empuje y aturdimiento (`Clic Der` / `E`), **Pistola Táctica hitscan** con multiplicador *headshot* `x1.5`, recarga `R`, trazadores multijugador y oclusión estricta contra paredes AABB. |
| **Cooperativo 1–4 Jugadores** | Lobby pre-partida con Host y transferencia automática, invitación directa por enlace `?room=CODIGO`, entrada *drop-in* segura sobre plataforma elevada y **escalado dinámico de dificultad** (`1x`–`1.45x`). |
| **5 Escenarios y Microobjetivos** | Campaña progresiva: *Patio Vertical*, *Azoteas al Atardecer*, *Torre de Extracción*, *Estacionamiento Subterráneo* y *Puente de Evacuación*; objetivos declarativos `eliminate_enemies`, `collect_items` y `hold_zone`. |
| **Economía, Tienda y Opciones** | Cajas de suministros doradas, créditos de sesión (`₡`), bonus de cierre de escenario, **Tienda de Sesión (`B`)**, botiquín portátil (`Q`) y panel de **Opciones (`O`)** con 5 micro-pestañas persistidas en `localStorage`. |
| **Audio Procedural y Feedback** | Síntesis de audio en tiempo real mediante **Web Audio API** sin archivos externos, *hitmarker* SVG en mira, números de daño flotantes 3D y balizas verticales de navegación. |

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<h2><img src="docs/assets/icons/controls.svg" width="20" height="20" align="absmiddle" alt="" /> Controles</h2>

| Entrada | Acción |
| :--- | :--- |
| `W A S D` | Movimiento direccional |
| `Shift` | Correr (*Sprint*, consume stamina) |
| `Espacio` | Saltar / *High Ledge Grab* (`Shift + Espacio` para *Vault*) |
| `C` / `Ctrl` | Deslizamiento (*Slide*) |
| `Clic Izq` / `F` | Golpe rápido (*melee*) o disparo (*Pistola equipada*) |
| `Clic Der` / `E` | Patada (*kick*, alto empuje y aturdimiento) |
| `1` / `2` | Cambiar arma (`1`: Cuerpo a cuerpo, `2`: Pistola Táctica) |
| `R` | Recargar Pistola Táctica |
| `Q` | Usar botiquín portátil (`+45 HP`) |
| `B` | Abrir / cerrar Tienda de Sesión |
| `O` | Abrir / cerrar panel de Opciones (5 micro-pestañas) |
| `H` | Mostrar / ocultar leyenda rápida de controles |
| `Esc` | Liberar cursor / cerrar paneles activos |

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<h2><img src="docs/assets/icons/stack.svg" width="20" height="20" align="absmiddle" alt="" /> Arquitectura del Monorepo</h2>

El proyecto utiliza **npm workspaces** con separación estricta entre el motor 3D, la capa de interfaz y la simulación autoritativa del servidor:

```text
TheLastDance/
├── shared/   (@tld/shared)  -> Contratos TypeScript, constantes de balance, armas y 5 escenarios (LEVELS)
├── server/   (@tld/server)  -> Servidor autoritativo Node.js + Express + Socket.io (tick loop a 10 Hz)
├── client/   (@tld/client)  -> Vite + Three.js puro (motor 3D/físicas/audio) + React/Tailwind (Lobby y HUD)
└── docs/                    -> Documentación viva, guía de despliegue, hoja de ruta y assets SVG
```

- **`shared/` (`@tld/shared`)**: Fuente única de verdad para tipos de red, catálogo de tienda, estadísticas de armas, escalado cooperativo y geometría AABB de niveles.
- **`server/` (`@tld/server`)**: Simulación autoritativa de salas, IA enemiga (`10 Hz`), raycast hitscan AABB, economía de sesión, microobjetivos y sincronización de estado.
- **`client/` (`@tld/client`)**: Motor Three.js puro desacoplado de React; `App.tsx` gestiona únicamente Lobby, HUD, Tienda y Opciones a través de `SessionController`.
- **`docs/`**: Documentación técnica viva, bitácora de hitos, metodología, guía de despliegue y recursos gráficos vectoriales.

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<h2><img src="docs/assets/icons/deploy.svg" width="20" height="20" align="absmiddle" alt="" /> Ejecución Local</h2>

Requiere **Node.js 20+** y npm. Desde la raíz del repositorio en Windows PowerShell:

```powershell
# 1. Instalar dependencias de todos los workspaces
npm.cmd install

# 2. Levantar servidor (puerto 3001) y cliente Vite (puerto 5173) en paralelo
npm.cmd run dev

# 3. Verificación estricta de tipos en shared, server y client
npm.cmd run typecheck

# 4. Compilación de producción completa
npm.cmd run build
```

> En macOS o Linux, ejecuta los mismos comandos usando `npm` en lugar de `npm.cmd`. Para configurar el despliegue separado en Render y Vercel, consulta [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<h2><img src="docs/assets/icons/coop.svg" width="20" height="20" align="absmiddle" alt="" /> Documentación</h2>

| Documento | Contenido |
| :--- | :--- |
| [`docs/ARCHITECTURE_AND_LOGIC.md`](docs/ARCHITECTURE_AND_LOGIC.md) | Arquitectura del monorepo, protocolo Socket.io, físicas, combate y constantes de balance |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Hoja de ruta incremental de cortes verticales (Hitos 1 – 22) |
| [`docs/MILESTONES_LOG.md`](docs/MILESTONES_LOG.md) | Registro histórico detallado de cada hito completado y validado |
| [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md) | Metodología de desarrollo, compuertas de calidad y reglas del proyecto |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Guía paso a paso de despliegue en producción (GitHub + Render + Vercel) |

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<h2><img src="docs/assets/icons/license.svg" width="20" height="20" align="absmiddle" alt="" /> Licencia</h2>

Distribuido bajo la **Licencia MIT** (`Copyright (c) 2026 GaboInsane6489 / The Last Dance`). Consulta el archivo [`LICENSE`](LICENSE) para el texto completo.
