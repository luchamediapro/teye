const express = require('express');
const path = require('path');
const resolver = require('./resolver');

const app = express();
const PORT = process.env.PORT || 3000;

// Servir archivos estáticos (el reproductor HTML)
app.use(express.static(path.join(__dirname, 'public')));

// Headers que simulan un embed legítimo (por si el player los necesita)
const EMBED_HEADERS = {
    'Referer': 'https://www.tvplusgratis.org/',
    'Origin': 'https://www.tvplusgratis.org',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
};

// API: Listar todos los canales disponibles
app.get('/api/channels', (req, res) => {
    res.json(resolver.channels);
});

// API: Resolver un canal y devolver URL + headers de embed
app.get('/api/resolve/:code', (req, res) => {
    const code = req.params.code;
    const force = req.query.force === 'true';

    resolver.resolve(code, (err, result) => {
        if (err) {
            console.error(`Error resolviendo ${code}:`, err.message);
            return res.status(404).json({ error: err.message });
        }

        res.json({
            url: result.url,
            headers: {
                ...EMBED_HEADERS,
                Referer: (result.headers && result.headers.Referer) || EMBED_HEADERS.Referer
            }
        });
    }, { force: force });
});

// Página de embed con iframe (NO consume ancho de banda de Render)
// Uso: /embed/espn  ->  carga el embed oficial dentro de un iframe
app.get('/embed/:code', (req, res) => {
    const code = req.params.code;

    // Buscamos el canal en el catálogo para validar
    const channel = resolver.channels.find(c => c.code === code);
    if (!channel) {
        return res.status(404).send('Canal no encontrado');
    }

    // URL del embed oficial. Ajusta la ruta si el sitio usa otra.
    // Patrones comunes: /embed.php?canal=CODE  |  /player.php?canal=CODE
    const embedUrl = `https://www.tvplusgratis.org/embed.php?canal=${encodeURIComponent(code)}`;

    // HTML mínimo con iframe a pantalla completa
    res.send(`<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${channel.name} - En Vivo</title>
    <style>
        html, body { margin: 0; padding: 0; height: 100%; background: #000; }
        iframe { width: 100%; height: 100%; border: 0; }
    </style>
</head>
<body>
    <iframe
        src="${embedUrl}"
        allowfullscreen
        allow="autoplay; fullscreen; encrypted-media"
        referrerpolicy="no-referrer-when-downgrade">
    </iframe>
</body>
</html>`);
});

// Ruta de salud para Render
app.get('/health', (req, res) => res.send('OK'));

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor escuchando en http://0.0.0.0:${PORT}`);
});
