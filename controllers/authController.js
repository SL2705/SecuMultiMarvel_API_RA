const jwt = require('jsonwebtoken');

const PROVEEDORES = {
    github: {
        etiqueta: 'GitHub',
        clientId: () => process.env.GITHUB_CLIENT_ID,
        clientSecret: () => process.env.GITHUB_CLIENT_SECRET,
        callbackUrl: () => process.env.GITHUB_CALLBACK_URL || 'http://localhost:3000/auth/github/callback',
        authorizeUrl: 'https://github.com/login/oauth/authorize',
        tokenUrl: 'https://github.com/login/oauth/access_token',
        userUrl: 'https://api.github.com/user',
        scope: 'read:user user:email',
        extras: { response_type: 'code', allow_signup: 'true' }
    },
    google: {
        etiqueta: 'Google',
        clientId: () => process.env.GOOGLE_CLIENT_ID,
        clientSecret: () => process.env.GOOGLE_CLIENT_SECRET,
        callbackUrl: () => process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/auth/google/callback',
        authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenUrl: 'https://oauth2.googleapis.com/token',
        userUrl: 'https://www.googleapis.com/oauth2/v3/userinfo',
        scope: 'openid email profile',
        extras: { response_type: 'code', access_type: 'online', prompt: 'select_account' }
    }
};

const configurado = proveedor => {
    const cfg = PROVEEDORES[proveedor];
    return Boolean(cfg.clientId() && cfg.clientSecret());
};

const quiereJson = req => String(req.get('accept') || '').includes('application/json');

const firmarToken = usuario => {
    if (!process.env.SECRET_KEY) {
        throw new Error('SECRET_KEY no configurada');
    }
    return jwt.sign(usuario, process.env.SECRET_KEY, { expiresIn: '1h' });
};

const rolSolicitado = req => (String(req.query.rol || '').toLowerCase() === 'director' ? 'director' : 'agente');

const responderFallo = (res, req, mensaje) => {
    if (quiereJson(req)) {
        return res.status(401).json({ ok: false, error: mensaje });
    }
    return res.redirect(`/?error=${encodeURIComponent(mensaje)}`);
};

async function obtenerIdentidad(proveedor, code) {
    const cfg = PROVEEDORES[proveedor];
    const parametros = new URLSearchParams({
        code,
        client_id: cfg.clientId(),
        client_secret: cfg.clientSecret(),
        redirect_uri: cfg.callbackUrl(),
        grant_type: 'authorization_code'
    });

    const respuestaToken = await fetch(cfg.tokenUrl, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: parametros
    });
    const datosToken = await respuestaToken.json();

    if (!respuestaToken.ok || !datosToken.access_token) {
        throw new Error(datosToken.error_description || datosToken.error || 'No se obtuvo el access token');
    }

    if (proveedor === 'github') {
        const respuestaPerfil = await fetch(cfg.userUrl, {
            headers: {
                Authorization: `Bearer ${datosToken.access_token}`,
                Accept: 'application/vnd.github+json',
                'User-Agent': 'SecuMultiMarvel-API'
            }
        });
        const perfil = await respuestaPerfil.json();
        if (!respuestaPerfil.ok || !perfil.id) {
            throw new Error(perfil.message || 'No se obtuvo el perfil de GitHub');
        }
        return {
            id: String(perfil.id),
            usuario: perfil.login || perfil.name || `github-${perfil.id}`
        };
    }

    const respuestaPerfil = await fetch(cfg.userUrl, {
        headers: { Authorization: `Bearer ${datosToken.access_token}` }
    });
    const perfil = await respuestaPerfil.json();
    if (!respuestaPerfil.ok || !perfil.sub) {
        throw new Error(perfil.error_description || 'No se obtuvo el perfil de Google');
    }
    return {
        id: String(perfil.sub),
        usuario: perfil.email || perfil.name || `google-${perfil.sub}`
    };
}

const iniciar = proveedor => (req, res) => {
    const cfg = PROVEEDORES[proveedor];
    const rol = rolSolicitado(req);

    if (!configurado(proveedor)) {
        if (process.env.ALLOW_DEMO_LOGIN !== 'true') {
            return res.status(503).json({
                ok: false,
                error: 'OAuth no configurado. Define las credenciales del proveedor o habilita ALLOW_DEMO_LOGIN.'
            });
        }

        const usuario = {
            id: `${proveedor}-demo`,
            usuario: `demo-${proveedor}`,
            proveedor,
            rol
        };
        const token = firmarToken(usuario);

        if (quiereJson(req)) {
            return res.status(200).json({ ok: true, demo: true, token, usuario });
        }
        return res.redirect(`/?token=${encodeURIComponent(token)}&demo=1`);
    }

    const state = jwt.sign(
        { rol, proveedor, tipo: 'oauth_state' },
        process.env.SECRET_KEY,
        { expiresIn: '10m' }
    );

    const parametros = new URLSearchParams({
        client_id: cfg.clientId(),
        redirect_uri: cfg.callbackUrl(),
        scope: cfg.scope,
        state,
        ...cfg.extras
    });

    res.redirect(`${cfg.authorizeUrl}?${parametros.toString()}`);
};

const callback = proveedor => async (req, res) => {
    const { code, state, error } = req.query;

    if (error) {
        return responderFallo(res, req, 'El proveedor canceló el acceso.');
    }
    if (!state) {
        return responderFallo(res, req, 'Falta el parámetro state en la respuesta OAuth.');
    }

    let datosEstado;
    try {
        datosEstado = jwt.verify(String(state), process.env.SECRET_KEY);
    } catch {
        return responderFallo(res, req, 'El state de OAuth es inválido o expiró.');
    }

    if (datosEstado.tipo !== 'oauth_state' || datosEstado.proveedor !== proveedor) {
        return responderFallo(res, req, 'El state de OAuth no corresponde al proveedor.');
    }
    if (!code) {
        return responderFallo(res, req, 'El proveedor no devolvió el código de autorización.');
    }
    if (!configurado(proveedor)) {
        return responderFallo(res, req, 'OAuth no está configurado en el servidor.');
    }

    try {
        const identidad = await obtenerIdentidad(proveedor, String(code));
        const usuario = {
            id: identidad.id,
            usuario: identidad.usuario,
            proveedor,
            rol: datosEstado.rol
        };
        const token = firmarToken(usuario);

        if (quiereJson(req)) {
            return res.status(200).json({ ok: true, token, usuario });
        }
        return res.redirect(`/?token=${encodeURIComponent(token)}`);
    } catch (err) {
        console.error(`Error al validar OAuth con ${proveedor}: ${err.message}`);
        return responderFallo(res, req, 'No se pudo validar la identidad con el proveedor.');
    }
};

const perfil = (req, res) => {
    res.status(200).json({ ok: true, data: req.usuario });
};

module.exports = { iniciar, callback, perfil };
