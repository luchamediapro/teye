const express = require('express');
const path = require('path');
const https = require('https');
const http = require('http');
const { URL } = require('url');
const resolver = require('./resolver');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/channels', (req, res) => {
    res.json(resolver.channels);
});

// API para el player
app.get('/api/resolve/:code', (req, res) => {
    const code = req.params.code;
    const force = req.query.force === 'true';

    resolver.resolve(code, (err, result) => {
        if (err) return res.status(404).json({ error: err.message });

        // En lugar de devolver la URL directa, la pasamos por nuestro proxy de manifiesto
        const proxyUrl = `/proxy-manifest?url=${encodeURIComponent(result.url)}&ref=${encodeURIComponent(result.headers.Referer)}`;
        
        res.json({
            url: proxyUrl, // El player usará esta URL
            isHls: true
        });
    }, { force: force });
});

// PROXY DE SOLO MANIFIESTO (Gasta apenas unos KB de ancho de banda)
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
            res.status(proxyRes.statusCode).send('Error from origin');
            return;
        }

        let body = '';
        proxyRes.on('data', chunk => body += chunk);
        proxyRes.on('end', () => {
            // Reescribimos las URLs de los .ts para que sean relativas o absolutas al origen
            // Si el origen manda URLs relativas, el navegador intentará bajarlas de TU dominio. 
            // Hay que convertirlas a absolutas apuntando al origen.
            const baseUrl = `${parsedUrl.protocol}//${parsedUrl.host}${parsedUrl.pathname.substring(0, parsedUrl.pathname.lastIndexOf('/') + 1)}`;
            
            const rewritten = body.replace(/^(?!#)(.+)$/gm, (match) => {
                // Si la línea ya es una URL absoluta, la dejamos
                if (match.startsWith('http://') || match.startsWith('https://')) return match;
                // Si es relativa, la unimos a la base
                return new URL(match, baseUrl).href;
            });

            // Añadimos CORS para que el navegador acepte el manifiesto
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
            res.send(rewritten);
        });
    });

    proxyReq.on('error', (err) => {
        console.error('Manifest Proxy Error:', err);
        res.status(500).send('Proxy Error');
    });

    proxyReq.end();
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor escuchando en http://0.0.0.0:${PORT}`);
});
