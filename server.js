app.get('/api/resolve/:code', (req, res) => {
    const code = req.params.code;
    const force = req.query.force === 'true';

    resolver.resolve(code, (err, result) => {
        if (err) return res.status(404).json({ error: err.message });

        // Usamos tu Worker de Cloudflare en lugar del proxy local
        const cloudflareWorkerUrl = 'https://hls-proxy.entretenimientogaran.workers.dev/'; // <--- PON TU URL AQUÍ
        
        const finalUrl = `${cloudflareWorkerUrl}/?url=${encodeURIComponent(result.url)}&ref=${encodeURIComponent(result.headers.Referer)}`;
        
        res.json({
            url: finalUrl,
            isHls: true
        });
    }, { force: force });
});
