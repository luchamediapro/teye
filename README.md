# LUCHAMEDIA para Render

Sube el contenido de esta carpeta a la raíz del repositorio GitHub.

## Render
Blueprint: `render.yaml`; Build: `npm install`; Start: `npm start`.

## Canales
En Render > Environment crea `CHANNELS_JSON` con este formato:
```json
[{"code":"canal-demo","name":"Canal de prueba","url":"https://tu-dominio-autorizado.example/live/index.m3u8"}]
```
Guarda y espera el redeploy. Prueba `/health`, `/api/channels` y la página principal.

El módulo `resolvers/tvplus.js` expone `resolve()`, `channels()` y `diag()` para HLS propio o autorizado. No incluye extracción automática desde páginas de terceros. La fuente debe permitir HTTPS y CORS desde el navegador. El video no pasa por Render; la web y la API sí.
