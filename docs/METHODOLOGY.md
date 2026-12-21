# Metodología de Trabajo — The Last Dance

Reglas operativas del equipo para avanzar rápido, mantener el código limpio y validar el gameplay en cada paso.

---

## 1. Principios de Desarrollo

1. **Cortes verticales cortos (*Vertical Slices*)**:
   - Cada hito entrega una capacidad completa y jugable de extremo a extremo (contrato en `shared/`, autoridad en `server/`, render/UI en `client/`), nunca capas aisladas sin probar.
2. **"Apenas se hace algo se prueba"**:
   - Ningún hito se considera cerrado por compilación únicamente. Cada cambio se prueba de inmediato en ejecución real (navegador, 1 jugador y/o múltiples pestañas cooperativas) para validar sensaciones de juego (*game feel*) y sincronización.
3. **Política estricta de cero sobreingeniería**:
   - Antes de cerrar el **Alpha de Gameplay (Hito 19)** está prohibido introducir infraestructura prematura: sin bases de datos, sin autenticación/cuentas, sin microservicios, sin optimizaciones especulativas y sin pipelines complejos de assets `.glb`.
   - Toda complejidad nueva debe justificarse por una necesidad directa del gameplay validado en playtest.
4. **Arquitectura desacoplada por contrato**:
   - React solo pinta Lobby/HUD; Three.js y Socket.io viven fuera de React, orquestados por `SessionController`.
   - El servidor es siempre la fuente de autoridad para vida, daño, cooldowns, enemigos, pickups, portales y victoria.

---

## 2. Compuertas de Verificación (*Gates*) por Hito

Antes de dar por terminado cualquier hito, deben pasar obligatoriamente estas verificaciones en orden:

1. **Tipado estricto**:
   ```powershell
   npm.cmd run typecheck
   ```
2. **Compilación completa del monorepo**:
   ```powershell
   npm.cmd run build
   ```
3. **Pruebas automatizadas** (cuando apliquen al hito):
   - Verificación de lógica crítica de `RoomManager` o protocolos de red.
4. **Playtest funcional**:
   - Prueba real en navegador comprobando el flujo feliz, casos límite (p. ej. `team_wipe`, reconexión, cooldowns) y ausencia de errores en consola.
5. **Documentación actualizada**:
   - `docs/ARCHITECTURE_AND_LOGIC.md`, `docs/MILESTONES_LOG.md` y `docs/ROADMAP.md` reflejan exactamente el código real (sin documentar funciones inexistentes).

---

## 3. Roles del Equipo

| Rol | Responsabilidades principales |
| :--- | :--- |
| **Director / QA** | Define el objetivo de cada hito, prioriza el roadmap, ejecuta playtests reales (individuales y con amigos) y aprueba o ajusta el *game feel*. |
| **Asistente de Arquitectura y Soporte Visual** | Propone diseño técnico, balance de mecánicas, estructura de hitos y criterios de legibilidad visual/UX. |
| **Implementador en Antigravity IDE** | Ejecuta los cambios en el repositorio, corre las compuertas (`typecheck`, `build`, tests), diagnostica bugs y mantiene sincronizada la documentación viva. |

---

## 4. Convención de Subagentes en Paralelo por Hito

Para reducir tiempos de ciclo y evitar que la documentación quede desactualizada, cada hito que implique cambios de código y actualización documental puede delegarse en **dos subagentes paralelos con fronteras estrictas**:

- **Subagente A (Código y Verificación)**:
  - Único autorizado a modificar archivos `.ts`, `.tsx`, `.css` o `.json`.
  - Implementa el corte vertical, ejecuta `npm.cmd run typecheck`, `npm.cmd run build` y las pruebas correspondientes.
- **Subagente B (Documentación Viva)**:
  - **No modifica ningún archivo de código**.
  - Lee directamente las fuentes reales (`shared/`, `server/`, `client/`, `package.json`) y actualiza los documentos en `docs/` asegurando coherencia exacta con constantes, eventos y arquitectura vigentes.

Al finalizar ambos subagentes, el coordinador verifica que no haya discrepancias entre los cambios recién implementados y lo registrado en `docs/` antes de cerrar el hito.
