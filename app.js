require('dotenv').config();

const express = require('express');
const path = require('path');

if (!process.env.SECRET_KEY) {
    console.error('SECRET_KEY no está configurada en el archivo .env');
    process.exit(1);
}

const authRoutes = require('./routes/auth');
const personajesRoutes = require('./routes/personajes');
const misionesRoutes = require('./routes/misiones');
const artefactosRoutes = require('./routes/artefactos');
const { responderError } = require('./utils/http');

const app = express();
const VERSION_SERVICIO = '1.1.0';

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
    res.set('X-Service-Version', VERSION_SERVICIO);
    next();
});
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/auth', authRoutes);
app.use('/api/personajes', personajesRoutes);
app.use('/api/misiones', misionesRoutes);
app.use('/api/artefactos', artefactosRoutes);

app.get('/api/health', (req, res) => {
    res.status(200).json({ ok: true, servicio: 'SecuMultiMarvel_API_RA' });
});

app.get('/api/estado', (req, res) => {
    res.status(200).json({
        ok: true,
        servicio: 'SecuMultiMarvel_API_RA',
        versionServicio: VERSION_SERVICIO,
        estado: 'operativo',
        fecha: new Date().toISOString()
    });
});

app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) {
        return responderError(res, 404, 'Ruta no encontrada');
    }
    next();
});

// Manejador de errores: JSON malformado en el body -> 400
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return responderError(res, 400, 'JSON malformado en el cuerpo de la petición.');
    }
    console.error(err);
    responderError(res, 500, 'Error interno del servidor');
});

const PORT = process.env.PORT || 3000;

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Servidor en http://localhost:${PORT}`);
    });
}

module.exports = app;
