# AGENTS.md — caga-tio

> **Qué es:** Mini joc web arcade sobre el Caga Tió (tradició nadalenca catalana), en un sol fitxer HTML.
> **Estado:** activo · **Tipo:** web / experimento
> **Dueño:** Javier Ponz · **Remoto:** https://github.com/ponzgpt/caga-tio

## 1. Visión general (Project overview)
- **Objetivo:** pieza jugable pequeña, autocontenida y desplegable, con una mecánica clara que
  traduzca la tradición del Caga Tió (alimentar el tronc, tocar-lo, recollir torrons, evitar
  arengades) a un bucle arcade de 90 segons.
- **Contexto:** experimento de producto; sirve también como demostración de deploy rápido
  (Docker + Traefik) en el VPS de Javier.
- **Fecha límite / hito:** entregado y desplegado en `https://caga-tio.technoir.cloud`.

## 2. Stack y arquitectura
- **Lenguaje(s):** HTML + CSS + JavaScript vanilla (ES2020), sin frameworks ni bundler.
- **Framework(s):** ninguno. Canvas 2D + WebAudio.
- **Servicios/Infra:** nginx:1.27-alpine en Docker Swarm, detrás de Traefik (Dokploy) en el VPS.
- **Estructura clave:**
  - `index.html` — TODO el juego (markup, estilos y lógica en un solo archivo).
  - `Dockerfile` — imagen estática (solo copia `index.html` y `nginx.conf`).
  - `nginx.conf` — servidor estático con gzip.
  - `tests/logic.test.js` — test headless de la lógica (DOM/canvas simulados con `node:vm`).

## 3. Entorno de desarrollo (Dev environment)
```bash
# Servir en local (sin dependencias)
cd /opt/data/projects/caga-tio
python3 -m http.server 8080
# abrir http://localhost:8080
```
- **Runtime/versión:** Node 26 solo para los tests; el juego no requiere runtime.
- **Variables de entorno:** ninguna.
- **Debug:** abrir `http://localhost:8080/?debug=1` expone `window.__game()` (devuelve el estado `S`).

## 4. Build, test y lint (Comandos)
```bash
node tests/logic.test.js     # 9 asserts: intro, feed, whack, perfecto, fallo, fin, reinicio
node --check tests/logic.test.js
docker build -t caga-tio:latest .
```
- **Regla:** todo cambio debe dejar `node tests/logic.test.js` en verde (9/9) antes de cerrar.

## 5. Convenciones de código (Code style)
- **Formato:** 2 espacios; mantener el estilo existente.
- **Naming:** estado del juego en un único objeto `S`; config en `CFG`; funciones en camelCase.
- **Preferir:** una sola fuente de verdad del estado (`S`), helpers puros (`rnd`, `clamp`, `lerp`).
- **Evitar:** dependencias externas, assets remotos, frameworks. El juego debe funcionar offline.
- **Idioma:** UI y comentarios en catalán; identificadores en inglés.

## 6. Git, commits y PRs
- **Commits:** Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).
- **Mensajes:** inglés.
- **Ramas:** `main` estable; trabajar en `feat/<nombre>`.

## 7. Seguridad y límites (Security)
- **Secretos:** ninguno. El proyecto no hace peticiones de red ni guarda datos.
- **No tocar sin avisar:** `index.html` es el artefacto; cualquier cambio de balance (`CFG`) es de producto.
- **Datos personales:** no maneja PII.

## 8. Notas para el agente (Syl)
- **TDZ pitfall:** `reset()` debe ejecutarse DESPUÉS de definir `rnd()`; si se mueve arriba, el juego
  arranca en blanco (`Cannot access 'rnd' before initialization`).
- **Canvas y aspect ratio:** el CSS usa `aspect-ratio:900/620`; con `width:100%;height:100%` la imagen
  se deforma. No volver a poner altura fija.
- **Doble fase:** `feed` (tocar mandarines) → `whack` (barra de ritme) → vuelta a `feed`. La panxa
  sólo sube en `feed`; `resolveWhack()` se dispara con cualquier toque en `whack`.
- **Test headless:** el navegador del harness throttlea `requestAnimationFrame` si la pestaña no está
  al frente; por eso la verificación fiable es `tests/logic.test.js` con reloj virtual, no screenshots.
- **Deploy:** `rsync` a `syl@72.61.146.220:~/apps/caga-tio/` y `sudo docker build`; el servicio corre
  en la red overlay `dokploy-network` con labels de Traefik (provider swarm). Sin `rsync` local, usar
  `tar -czf - . | ssh vps-javier 'tar -xzf - -C ~/apps/caga-tio'`.
- **Música:** `MUSIC` es un secuenciador de 32 corxeras (melodía + bajo) sintetizado con WebAudio; no
  hay ficheros de audio. Arranca en `startGame()` (gesto del usuario, política de autoplay) y se
  silencia con `M` o la icona ♪. `musicStart()` hace `resume()` si el contexto está suspendido.
- **drawTio(ox, oy, sc, meter):** admite desplazamiento, escala y ocultar la barra de panza. La intro
  dibuja su propia copia (`drawTio(225, -62, 0.85, false)`); `render()` omite el Tió de fondo cuando
  `S.mode==='intro'` para que no se duplique.
