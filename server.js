const express = require('express');
const path = require('path');
const resolver = require('./resolver');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => {
    res.status(200).send('OK');
});

app.get('/api/channels', (req, res) => {
    res.json(resolver.channels);
});

app.get('/api/resolve/:code', (req, res) => {
    const code = req.params.code;
    const force = req.query.force === 'true';

    resolver.resolve(code, (err, result) => {
        if (err) return res.status(404).json({ error: err.message });

        // Usamos Cloudflare, pero le enviamos un Referer falso de Google
        const cloudflareWorkerUrl = 'https://hls-proxy.entretenimientogaran.workers.dev';
        const fakeReferer = 'https://www.google.com/';
        
        const finalUrl = `${cloudflareWorkerUrl}/?url=${encodeURIComponent(result.url)}&ref=${encodeURIComponent(fakeReferer)}`;
        
        res.json({
            url: finalUrl,
            isHls: true
        });
    }, { force: force });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor escuchando en http://0.0.0.0:${PORT}`);
});
