const express = require('express');
const path = require('path');
const resolver = require('./resolver');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Ruta de salud (opcional, si no la borraste en Render, déjala)
app.get('/health', (req, res) => {
    res.status(200).send('OK');
});

// Lista de canales
app.get('/api/channels', (req, res) => {
    res.json(resolver.channels);
});

// API que consulta el reproductor (AHORA USA CLOUDFLARE)
app.get('/api/resolve/:code', (req, res) => {
    const code = req.params.code;
    const force = req.query.force === 'true';

    resolver.resolve(code, (err, result) => {
        if (err) return res.status(404).json({ error: err.message });

        // ¡AQUÍ PONES TU URL DE CLOUDFLARE!
        const cloudflareWorkerUrl = 'https://hls-proxy.entretenimientogaran.workers.dev';
        
        const finalUrl = `${cloudflareWorkerUrl}/?url=${encodeURIComponent(result.url)}&ref=${encodeURIComponent(result.headers.Referer)}`;
        
        res.json({
            url: finalUrl,
            isHls: true
        });
    }, { force: force });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor escuchando en http://0.0.0.0:${PORT}`);
});
