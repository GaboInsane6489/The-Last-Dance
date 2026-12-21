# The Last Dance

**The Last Dance** es un juego **3D en primera persona cooperativo de 1 a 4 jugadores en navegador**, inspirado en la agilidad vertical de *Dying Light*. Está construido bajo filosofía *graybox* con foco estricto en **jugabilidad, parkour fluido y cooperación en tiempo real**, usando Three.js, React, TypeScript y un servidor autoritativo en Node.js + Socket.io.

---

## Características Implementadas (Hitos 1 – 12)

- **Parkour y movilidad fluida**: *auto-climb* sobre obstáculos bajos (`<= 1.15 m`), *High Ledge Grab* aéreo (`~2.2–2.5 m` tras un salto), *Slide* (`C` / `Ctrl`), *Vault* (`Shift + Espacio`) y sistema de **stamina local** de respuesta instantánea.
- **Combate melee táctico**: ataque rápido (`light`) y Patada (`kick`) con cooldowns independientes, validación autoritativa en servidor, *hitmarker* en mira, números de daño flotantes, empuje y aturdimiento.
- **Enemigos e IA autoritativa (`10 Hz`)**: enfrentamientos contra infectados ágiles (`runner`) y pesados resistentes al empuje (`brute`), con plataformas de inicio elevadas seguras en cada escenario.
- **Campaña progresiva de 5 escenarios**:
  1. *Patio Vertical* (`scene_1`)
  2. *Azoteas al Atardecer* (`scene_2`)
  3. *Torre de Extracción* (`scene_3`)
  4. *Estacionamiento Subterráneo* (`scene_4`)
  5. *Puente de Evacuación* (`scene_5`, Extracción Final → Victoria)
- **Motor de microobjetivos reutilizable**: `eliminate_enemies`, `collect_items` y `hold_zone`, evaluados autoritativamente en servidor con balizas verticales de navegación y desbloqueo sincronizado de portales.
- **Cooperativo 1J–4J y *drop-in* seguro**: Lobby pre-partida con Host (y transferencia automática), invitación directa mediante enlace `?room=CODIGO`, entrada en partida en curso sin reiniciar enemigos dañados y **escalado dinámico de dificultad** (`1J` a `4J`).
- **Economía de sesión y recompensas**: cajas de suministros doradas con apertura automática por proximidad (`1.7 m`), moneda de sesión (`credits`), potenciador de daño (`+25%`) y bonus de cierre de escenario (*Sin Caídas*, *Velocidad* y *Todas las Cajas*).
- **Tienda de Sesión (`B`) y botiquín portátil (`Q`)**: compras autoritativas sin doble gasto (`medkit_pack`, `damage_tonic`, `stamina_tonic`, `boots_upgrade`) e inventario portátil de botiquines (`+45 HP`).
- **Panel de Opciones (`O`)**: 5 micro-pestañas (*Controles*, *Audio*, *Video*, *Estadísticas* y *Sistema*) con persistencia defensiva en `localStorage`.
- **Audio procedural Web Audio API**: efectos sintetizados en tiempo real (combate, parkour, objetivos, cajas, bonus y botiquines) sin depender de assets externos.
- **Documentación viva**: arquitectura, bitácora de hitos, hoja de ruta y metodología mantenidas en [`docs/`](docs/).

---

## Controles

| Tecla / Entrada | Acción |
| :--- | :--- |
| `W A S D` | Moverse |
| `Shift` | Correr (*Sprint*, consume stamina) |
| `Espacio` | Saltar / *High Ledge Grab* (`Shift + Espacio` para *Vault*) |
| `C` / `Ctrl` | Deslizamiento (*Slide*) |
| `Clic Izq` / `F` | Golpe rápido (`light`) |
| `Clic Der` / `E` | Patada (`kick`, alto empuje y aturdimiento) |
| `Q` | Usar botiquín portátil (`+45 HP`) |
| `B` | Abrir / cerrar Tienda de Sesión |
| `O` | Abrir / cerrar panel de Opciones |
| `H` | Mostrar / ocultar leyenda rápida de controles |
| `Esc` | Liberar cursor / cerrar overlays |

---

## Estructura del Monorepo

El proyecto utiliza **npm workspaces** organizados en tres paquetes y documentación viva:

```text
TheLastDance/
├── shared/   (@tld/shared)  → Contratos TypeScript, constantes de balance y escenarios (LEVELS)
├── server/   (@tld/server)  → Servidor autoritativo Node.js + Express + Socket.io (10 Hz)
├── client/   (@tld/client)  → Motor 3D Three.js, físicas locales, Web Audio y UI React (Lobby/HUD)
└── docs/                    → Documentación viva, guía de despliegue y hoja de ruta
```

---

## Ejecución Local Rápida

Requiere **Node.js 20+** y npm. En Windows PowerShell:

```powershell
# 1. Instalar dependencias de todos los workspaces
npm.cmd install

# 2. Iniciar servidor (puerto 3001) y cliente Vite (puerto 5173) en paralelo
npm.cmd run dev

# 3. Verificación estricta de tipos (shared + server + client)
npm.cmd run typecheck

# 4. Compilación de producción completa
npm.cmd run build
```

> En macOS o Linux, ejecuta los mismos comandos usando `npm` en lugar de `npm.cmd`.

Una vez levantado el entorno local, abre `http://localhost:5173` en tu navegador (puedes abrir varias pestañas o compartir `?room=CODIGO` en tu red local).

---

## Documentación y Despliegue

- **Guía de Despliegue en Producción (GitHub + Render + Vercel)**: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- **Arquitectura, Red y Constantes de Balance**: [`docs/ARCHITECTURE_AND_LOGIC.md`](docs/ARCHITECTURE_AND_LOGIC.md)
- **Hoja de Ruta (Roadmap)**: [`docs/ROADMAP.md`](docs/ROADMAP.md)
- **Registro Histórico de Hitos**: [`docs/MILESTONES_LOG.md`](docs/MILESTONES_LOG.md)

---

## Licencia

Este proyecto se distribuye bajo la **Licencia MIT**. Consulta el archivo [`LICENSE`](LICENSE) para más detalles.
