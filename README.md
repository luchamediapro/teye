# LUCHAMEDIA – Reproductor HLS directo para Render

Este proyecto sirve una interfaz web y una API pequeña para mostrar canales HLS que tengas autorización para distribuir.

**No es un extractor de páginas de terceros y no retransmite segmentos de video.** El navegador recibe la URL HLS y se conecta directamente a la fuente. La fuente debe permitir reproducción web desde tu dominio mediante CORS y no depender de encabezados privados que el navegador no pueda enviar.

## Archivos

- `server.js`: servidor Express, API de canales y comprobación de salud.
- `public/`: reproductor web adaptable a móviles y PC.
- `render.yaml`: configuración de despliegue en Render.

## Configurar canales

En Render, abre tu servicio y entra en **Environment**. Crea la variable `CHANNELS_JSON` con un arreglo JSON. Ejemplo de formato (sustituye la URL de ejemplo por una URL HTTPS HLS propia o autorizada):

```json
[
  {
    "code": "canal-demo",
    "name": "Canal de prueba",
    "url": "https://TU-DOMINIO-AUTORIZADO/tu-stream/index.m3u8"
  }
]
```

Puedes agregar más objetos al arreglo. Cada `code` debe ser único y contener solo letras minúsculas, números, guion o guion bajo. Las URLs deben ser HTTPS.

## Desplegar en Render

1. Sube esta carpeta a un repositorio de GitHub.
2. En Render, selecciona **New + → Blueprint**.
3. Conecta el repositorio y deja que Render lea `render.yaml`.
4. Cuando termine el despliegue, configura `CHANNELS_JSON` en Environment.
5. Guarda los cambios y espera el nuevo despliegue.
6. Abre la URL `https://TU-SERVICIO.onrender.com`.
7. Comprueba `https://TU-SERVICIO.onrender.com/health`; debe responder `{"ok":true,"service":"luchamedia-direct-hls"}`.

También puedes crear un servicio **Web Service** manualmente con:
- Runtime: Node
- Build Command: `npm install`
- Start Command: `npm start`

## Requisitos de la fuente HLS

- Debe ser una fuente que tengas derecho a utilizar y distribuir.
- Debe aceptar conexiones desde el navegador.
- Su servidor debe permitir CORS para el dominio de Render donde está alojado el reproductor.
- El manifiesto y los segmentos referenciados también deben permitir CORS.
- Si la URL expira, tendrás que actualizarla mediante un mecanismo autorizado de tu proveedor.

## Consumo de transferencia

Este servidor entrega HTML, CSS, JavaScript y la lista de canales. El tráfico de video va del proveedor HLS al navegador, no pasa por este servidor. Render sí consume transferencia por las visitas a la web y las llamadas a la API.

## Seguridad

Las direcciones HLS se entregan al navegador y por tanto son visibles para los visitantes. No coloques aquí URLs privadas, credenciales ni tokens que deban permanecer secretos. No se implementa proxy, ocultamiento de enlaces ni extracción de señales de sitios de terceros.
