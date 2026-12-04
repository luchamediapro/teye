const express = require('express');
const path = require('path');
const https = require('https');
const http = require('http');
const { URL } = require('url');
const resolver = require('./resolver');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// 1. RUTA DE SALUD PARA RENDER (La que faltaba)
app.get('/health', (req, res) => {
    res.status(200).send('OK');
});

// 2. Lista de canales
app.get('/api/channels', (req, res) => {
    res.json(resolver.channels);
});

// 3. API que el reproductor consulta
app.get('/api/resolve/:code', (req, res) => {
    const code = req.params.code;
    const force = req.query.force === 'true';

    resolver.resolve(code, (err, result) => {
        if (err) return res.status(404).json({ error: err.message });

        // ¡AQUÍ ESTÁ EL TRUCO! Devolvemos la ruta del proxy, no la URL directa
        const proxyUrl = `/proxy-manifest?url=${encodeURIComponent(result.url)}&ref=${encodeURIComponent(result.headers.Referer)}`;
        
        res.json({
            url: proxyUrl,
            isHls: true
        });
    }, { force: force });
});

// 4. Proxy que solo descarga el .m3u8, le añade CORS y arregla los enlaces .ts
app.get('/proxy-manifest', (req, res) => {
    const targetUrl = req.query.url;
    const referer = req.query.ref || 'https://www.tvplusgratis.org/';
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
            res.status(proxyRes.statusCode).send('Error del servidor de origen');
            return;
        }

        let body = '';
        proxyRes.on('data', chunk => body += chunk);
        proxyRes.on('end', () => {
            // Convertimos las rutas de los .ts a rutas absolutas (del servidor de origen)
            const baseUrl = `${parsedUrl.protocol}//${parsedUrl.host}${parsedUrl.pathname.substring(0, parsedUrl.pathname.lastIndexOf('/') + 1)}`;
            
            const rewritten = body.replace(/^(?!#)(.+)$/gm, (match) => {
                if (match.startsWith('http://') || match.startsWith('https://')) return match;
                return new URL(match, baseUrl).href;
            });

            // Le decimos al navegador "esto es un m3u8, puedes leerlo desde tu web"
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
            res.send(rewritten);
        });
    });

    proxyReq.on('error', (err) => {
        console.error('Error en Proxy:', err);
        res.status(500).send('Proxy Error');
    });

    proxyReq.end();
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor escuchando en http://0.0.0.0:${PORT}`);
});
