const express = require('express');
const path = require('path');
const https = require('https');
const http = require('http');
const { URL } = require('url');
const resolver = require('./resolver');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => res.status(200).send('OK'));

app.get('/api/channels', (req, res) => {
    res.json(resolver.channels);
});

// API que consulta el reproductor
app.get('/api/resolve/:code', (req, res) => {
    const code = req.params.code;
    const force = req.query.force === 'true';

    resolver.resolve(code, (err, result) => {
        if (err) return res.status(404).json({ error: err.message });

        // Usamos el proxy interno de Render
        const proxyUrl = `/proxy?url=${encodeURIComponent(result.url)}&ref=${encodeURIComponent(result.headers.Referer)}`;
        
        res.json({ url: proxyUrl, isHls: true });
    }, { force: force });
});

// Proxy Directo en Render (El que SÍ funciona)
app.get('/proxy', (req, res) => {
    const targetUrl = req.query.url;
    const referer = req.query.ref;
    if (!targetUrl) return res.status(400).send('Missing url');

    const parsedUrl = new URL(targetUrl);
    const client = parsedUrl.protocol === 'https:' ? https : http;

    const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'GET',
        headers: {
            'Referer': referer,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
    };

    const proxyReq = client.request(options, (proxyRes) => {
        if (proxyRes.statusCode !== 200) {
            return res.status(proxyRes.statusCode).send('Error del origen');
        }

        const contentType = proxyRes.headers['content-type'] || '';
        res.setHeader('Access-Control-Allow-Origin', '*');

        // Si es un fragmento .ts, lo pasamos directo
        if (contentType.includes('video') || targetUrl.includes('.ts')) {
            res.setHeader('Content-Type', contentType || 'video/mp2t');
            return proxyRes.pipe(res);
        }

        // Si es un .m3u8, lo leemos para reescribir las rutas
        let body = '';
        proxyRes.on('data', chunk => body += chunk);
        proxyRes.on('end', () => {
            const baseUrl = `${parsedUrl.protocol}//${parsedUrl.host}${parsedUrl.pathname.substring(0, parsedUrl.pathname.lastIndexOf('/') + 1)}`;
            
            // AHORRO DE DATOS: Eliminamos las pistas de 1080p y 720p del manifiesto
            if (targetUrl.includes('.m3u8')) {
                body = body.split('\n').filter(line => !line.includes('1080') && !line.includes('720') && !line.includes('chunklist_b')).join('\n');
            }

            // Reescribimos las URLs internas para que apunten a nuestro proxy /proxy
            const rewritten = body.replace(/^(?!#)(.+)$/gm, (match) => {
                const trimmed = match.trim();
                if (!trimmed) return match;
                let absoluteUrl = trimmed.startsWith('http') ? trimmed : new URL(trimmed, baseUrl).href;
                return `/proxy?url=${encodeURIComponent(absoluteUrl)}&ref=${encodeURIComponent(referer)}`;
            });

            res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
            res.send(rewritten);
        });
    });

    proxyReq.on('error', (err) => res.status(500).send('Proxy Error'));
    proxyReq.end();
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor escuchando en http://0.0.0.0:${PORT}`);
});
