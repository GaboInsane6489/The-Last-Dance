# Guía de Despliegue en Producción — The Last Dance

Esta guía explica paso a paso cómo publicar **The Last Dance** en producción separando el **servidor autoritativo (`server/`)** en un host Node persistente (**Render**, o alternativa **Railway / Fly.io**) y el **cliente web (`client/`)** en **Vercel**.

---

## 1. Publicar el repositorio en GitHub

1. Verifica que las compuertas locales pasen limpias antes de subir cambios:
   ```powershell
   npm.cmd run typecheck
   npm.cmd run build
   ```
2. Inicializa el repositorio Git (si aún no está inicializado) y sube la rama principal a GitHub:
   ```powershell
   git init
   git add .
   git commit -m "chore: preparar despliegue en produccion (Hito 13)"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/the-last-dance.git
   git push -u origin main
   ```

---

## 2. Desplegar `server/` en Render (o alternativa Railway / Fly.io)

El servidor necesita un proceso Node.js persistente que mantenga vivas las conexiones WebSocket de Socket.io y el tick loop de `10 Hz` por sala.

### Opción A — Blueprint automático con `render.yaml` (Recomendado)

1. En el panel de **Render**, haz clic en **New + → Blueprint**.
2. Conecta tu repositorio de GitHub (`the-last-dance`).
3. Render detectará automáticamente el archivo `render.yaml` en la raíz del proyecto, preconfigurando:
   - **Build Command**: `npm install --include=dev && npm run build:shared && npm run build:server`
   - **Start Command**: `npm run start:server`
   - **Health Check Path**: `/health`
4. Crea el servicio y espera a que el build finalice. Anota la URL pública asignada (por ejemplo, `https://tu-servidor.onrender.com`).

### Opción B — Configuración manual en Render

1. En **Render**, selecciona **New + → Web Service** y conecta el repositorio.
2. Configura los parámetros del servicio:
   - **Runtime**: `Node`
   - **Root Directory**: *(dejar vacío / raíz del monorepo)*
   - **Build Command**: `npm install --include=dev && npm run build:shared && npm run build:server`
   - **Start Command**: `npm run start:server`
   - **Health Check Path**: `/health`
3. Añade las variables de entorno:
   - `NODE_ENV` = `production`
   - `CORS_ORIGIN` = `*` *(temporalmente hasta obtener la URL de Vercel en el paso 3)*

### Alternativa: Railway o Fly.io

- **Railway**: conecta el repositorio en raíz del monorepo, define **Build Command** `npm install --include=dev && npm run build:shared && npm run build:server`, **Start Command** `npm run start:server`, **Healthcheck Path** `/health` y la variable `CORS_ORIGIN`. Railway inyecta `PORT` automáticamente y el servidor escucha en `0.0.0.0`.
- **Fly.io**: configura un servicio Node que ejecute `npm install --include=dev && npm run build:shared && npm run build:server` en la imagen y `npm run start:server` como entrypoint, exponiendo `PORT` con chequeo HTTP en `/health`.

---

## 3. Desplegar `client/` en Vercel

1. En el panel de **Vercel**, haz clic en **Add New… → Project** e importa tu repositorio de GitHub.
2. Configura el proyecto con estos valores exactos:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `client`
   - **Build Command**: `cd .. && npm run build:shared && npm run build:client`
   - **Output Directory**: `dist`
3. Añade la variable de entorno:
   - `VITE_SERVER_URL` = `https://tu-servidor.onrender.com` *(sin barra `/` al final)*
4. Haz clic en **Deploy**.
   - El archivo `client/vercel.json` ya gestiona los rewrites SPA para que las rutas y enlaces de invitación (`?room=CODIGO`) carguen correctamente.
5. Una vez completado el despliegue, copia la URL pública de Vercel (por ejemplo, `https://tu-proyecto.vercel.app`).

---

## 4. Restringir `CORS_ORIGIN` en Render

Para asegurar que solo tu frontend (y opcionalmente tu entorno local) puedan abrir sockets contra el servidor:

1. Ve a **Render → tu servicio → Environment**.
2. Actualiza la variable `CORS_ORIGIN` con la URL pública de Vercel **sin barra final**:
   ```text
   https://tu-proyecto.vercel.app
   ```
   Si también deseas conectar tu cliente local contra el servidor de producción, separa los orígenes con coma:
   ```text
   https://tu-proyecto.vercel.app,http://localhost:5173
   ```
3. Guarda los cambios para que Render reinicie el servicio con la nueva lista de orígenes permitidos.

---

## Nota sobre *Cold Start* en Plan Gratuito

> [!NOTE]
> En planes gratuitos de hosting Node (como el plan Free de Render), el servidor entra en suspensión tras un periodo de inactividad. La **primera petición o conexión** tras dormir puede tardar entre **30 y 50 segundos** (*cold start*) mientras el contenedor arranca. Una vez despierto, el servidor responde con latencia normal durante toda la sesión cooperativa.

---

## Checklist de Verificación Post-Despliegue

- [ ] **Health Check del servidor**: abrir `https://tu-servidor.onrender.com/health` en el navegador y confirmar respuesta `200 OK` con JSON `{ "ok": true, "service": "the-last-dance-server", "uptimeSec": ..., "activeRooms": 0 }`.
- [ ] **Carga del cliente sin errores CORS**: abrir `https://tu-proyecto.vercel.app`, revisar la consola del navegador y confirmar que el estado de conexión con el servidor es activo.
- [ ] **Creación de sala en Lobby**: introducir un nombre, crear una sala y verificar que apareces como **Host**.
- [ ] **Invitación por enlace (`?room=CODIGO`)**: pulsar el botón de copiar enlace de invitación y abrirlo en una **segunda pestaña** o en un **segundo dispositivo real** (móvil/PC).
- [ ] **Inicio y sincronización cooperativa**: marcar *Listo*, iniciar la partida desde el Host y confirmar movimiento sincronizado, combate melee, microobjetivos y Tienda (`B`) entre ambos clientes.
