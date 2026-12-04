const { once } = require('events');
const jwt = require('jsonwebtoken');

process.env.PORT = '0';
process.env.SECRET_KEY = 'clave-de-prueba-oauth-secumultimarvel-2026';
process.env.ALLOW_DEMO_LOGIN = 'true';
process.env.BASE_URL = 'http://localhost:3000';
process.env.GITHUB_CLIENT_ID = 'github-client-id';
process.env.GITHUB_CLIENT_SECRET = 'github-client-secret';
process.env.GITHUB_CALLBACK_URL = 'http://localhost:3000/auth/github/callback';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';
process.env.GOOGLE_CLIENT_SECRET = 'google-client-secret';
process.env.GOOGLE_CALLBACK_URL = 'http://localhost:3000/auth/google/callback';

const app = require('../app');

const fetchReal = global.fetch;
let correctas = 0;
let fallidas = 0;

function comprobar(nombre, condicion, detalle = '') {
    if (condicion) {
        correctas += 1;
        console.log(`OK   ${nombre}`);
    } else {
        fallidas += 1;
        console.error(`FAIL ${nombre}${detalle ? ` -> ${detalle}` : ''}`);
    }
}

function respuestaJson(cuerpo) {
    return new Response(JSON.stringify(cuerpo), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

function instalarProveedoresSimulados() {
    global.fetch = async (url, opciones = {}) => {
        const destino = String(url);
        if (destino.includes('github.com/login/oauth/access_token')) {
            const cuerpo = String(opciones.body || '');
            if (!cuerpo.includes('redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fauth%2Fgithub%2Fcallback')) {
                return respuestaJson({ error: 'redirect_uri incorrecta' });
            }
            return respuestaJson({ access_token: 'github-access-token', token_type: 'bearer' });
        }
        if (destino.includes('api.github.com/user')) {
            return respuestaJson({ id: 2705, login: 'operador-github', name: 'Operador GitHub' });
        }
        if (destino.includes('oauth2.googleapis.com/token')) {
            const cuerpo = String(opciones.body || '');
            if (!cuerpo.includes('redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fauth%2Fgoogle%2Fcallback')) {
                return respuestaJson({ error: 'redirect_uri incorrecta' });
            }
            return respuestaJson({ access_token: 'google-access-token', token_type: 'Bearer' });
        }
        if (destino.includes('googleapis.com/oauth2/v3/userinfo')) {
            return respuestaJson({ sub: '987654', email: 'operador@ejemplo.com', name: 'Operador Google' });
        }
        throw new Error(`Llamada no simulada: ${destino}`);
    };
}

async function main() {
    instalarProveedoresSimulados();
    const servidor = app.listen(0);
    await once(servidor, 'listening');
    const base = `http://127.0.0.1:${servidor.address().port}`;

    const pedir = async (ruta, opciones = {}) => {
        const respuesta = await fetchReal(base + ruta, { redirect: 'manual', ...opciones });
        const texto = await respuesta.text();
        let cuerpo = null;
        try {
            cuerpo = texto ? JSON.parse(texto) : null;
        } catch {
            cuerpo = texto;
        }
        return { status: respuesta.status, body: cuerpo, location: respuesta.headers.get('location') };
    };

    const iniciarGithub = await pedir('/auth/github?rol=director');
    const autorizacionGithub = new URL(iniciarGithub.location);
    comprobar('GitHub redirige a su autorizador', iniciarGithub.status === 302 && autorizacionGithub.hostname === 'github.com');
    comprobar('GitHub usa el callback registrado', autorizacionGithub.searchParams.get('redirect_uri') === 'http://localhost:3000/auth/github/callback');
    comprobar('GitHub envía client_id y scope', autorizacionGithub.searchParams.get('client_id') === 'github-client-id' && autorizacionGithub.searchParams.get('scope') === 'read:user user:email');
    const estadoGithub = autorizacionGithub.searchParams.get('state');
    comprobar('GitHub firma el state con el rol solicitado', jwt.verify(estadoGithub, process.env.SECRET_KEY).rol === 'director');

    const callbackGithub = await pedir(`/auth/github/callback?code=codigo-github&state=${encodeURIComponent(estadoGithub)}`, {
        headers: { Accept: 'application/json' }
    });
    const payloadGithub = callbackGithub.body.token ? jwt.verify(callbackGithub.body.token, process.env.SECRET_KEY) : {};
    comprobar('El callback de GitHub entrega un JWT válido', callbackGithub.status === 200 && Boolean(callbackGithub.body.token));
    comprobar('El JWT de GitHub conserva identidad y rol', payloadGithub.usuario === 'operador-github' && payloadGithub.proveedor === 'github' && payloadGithub.rol === 'director');

    const iniciarGoogle = await pedir('/auth/google?rol=agente');
    const autorizacionGoogle = new URL(iniciarGoogle.location);
    comprobar('Google redirige a su autorizador', iniciarGoogle.status === 302 && autorizacionGoogle.hostname === 'accounts.google.com');
    comprobar('Google usa el callback registrado', autorizacionGoogle.searchParams.get('redirect_uri') === 'http://localhost:3000/auth/google/callback');
    comprobar('Google envía client_id y scope', autorizacionGoogle.searchParams.get('client_id') === 'google-client-id' && autorizacionGoogle.searchParams.get('scope') === 'openid email profile');
    const estadoGoogle = autorizacionGoogle.searchParams.get('state');

    const callbackGoogle = await pedir(`/auth/google/callback?code=codigo-google&state=${encodeURIComponent(estadoGoogle)}`, {
        headers: { Accept: 'application/json' }
    });
    const payloadGoogle = callbackGoogle.body.token ? jwt.verify(callbackGoogle.body.token, process.env.SECRET_KEY) : {};
    comprobar('El callback de Google entrega un JWT válido', callbackGoogle.status === 200 && Boolean(callbackGoogle.body.token));
    comprobar('El JWT de Google conserva identidad y rol', payloadGoogle.usuario === 'operador@ejemplo.com' && payloadGoogle.proveedor === 'google' && payloadGoogle.rol === 'agente');

    const stateCruzado = jwt.sign({ rol: 'director', proveedor: 'google', tipo: 'oauth_state' }, process.env.SECRET_KEY, { expiresIn: '5m' });
    const cruce = await pedir(`/auth/github/callback?code=x&state=${encodeURIComponent(stateCruzado)}`, {
        headers: { Accept: 'application/json' }
    });
    comprobar('Un state de otro proveedor se rechaza', cruce.status === 401);

    const proveedores = await pedir('/auth/proveedores');
    comprobar('El endpoint de proveedores publica los callbacks', proveedores.status === 200 && proveedores.body.data.every(p => p.configurado && p.callback.includes('/auth/')));

    process.env.GITHUB_CLIENT_ID = 'tu_client_id_de_github';
    const plantilla = await pedir('/auth/github?rol=agente', { headers: { Accept: 'application/json' } });
    comprobar('Los valores de plantilla activan el modo demo', plantilla.status === 200 && plantilla.body.demo === true);
    process.env.GITHUB_CLIENT_ID = 'github-client-id';

    global.fetch = fetchReal;
    servidor.close();
    console.log(`\n${correctas} pruebas OAuth correctas, ${fallidas} fallidas.`);
    process.exit(fallidas === 0 ? 0 : 1);
}

main().catch(error => {
    global.fetch = fetchReal;
    console.error(error);
    process.exit(1);
});
