const express = require('express');
const path = require('path');
const resolver = require('./resolver'); // Tu módulo actual

const app = express();
const PORT = process.env.PORT || 3000;

// Servir archivos estáticos (el reproductor HTML)
app.use(express.static(path.join(__dirname, 'public')));

// API: Listar todos los canales disponibles
app.get('/api/channels', (req, res) => {
    res.json(resolver.channels);
});

// API: Resolver un canal específico y devolver la URL del stream
app.get('/api/resolve/:code', (req, res) => {
    const code = req.params.code;
    const force = req.query.force === 'true';

    // Llamamos a tu función resolve
    resolver.resolve(code, (err, result) => {
        if (err) {
            console.error(`Error resolviendo ${code}:`, err.message);
            return res.status(404).json({ error: err.message });
        }
        // Devolvemos la URL y los headers necesarios (por si el player los necesita)
        res.json({ 
            url: result.url, 
            headers: result.headers 
        });
    }, { force: force });
});

// Ruta de salud para Render (opcional pero recomendado)
app.get('/health', (req, res) => res.send('OK'));

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor escuchando en http://0.0.0.0:${PORT}`);
});
