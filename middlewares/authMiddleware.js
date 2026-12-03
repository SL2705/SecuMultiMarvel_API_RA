const jwt = require('jsonwebtoken');

const denegar = (res, codigo, mensaje) =>
    res.status(codigo).json({ ok: false, error: mensaje });

// Exige un JWT válido enviado en la cabecera Authorization: Bearer <token>
function verificarToken(req, res, next) {
    const header = req.headers.authorization;

    if (!header) {
        return denegar(res, 401, 'Acceso denegado: token no proporcionado');
    }

    const [esquema, token] = String(header).trim().split(/\s+/);
    if (esquema !== 'Bearer' || !token) {
        return denegar(res, 401, 'Acceso denegado: token no proporcionado');
    }

    try {
        req.usuario = jwt.verify(token, process.env.SECRET_KEY);
    } catch {
        return denegar(res, 401, 'Token inválido o expirado');
    }

    next();
}

// Restringe una ruta a un rol específico
function requerirRol(rol) {
    return (req, res, next) => {
        if (!req.usuario || req.usuario.rol !== rol) {
            return denegar(res, 403, `Permisos insuficientes: se requiere rol ${rol}`);
        }
        next();
    };
}

module.exports = { verificarToken, requerirRol };
