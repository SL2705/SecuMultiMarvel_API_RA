const assert = require('node:assert/strict');

const base = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');

let correctas = 0;
let fallidas = 0;

function comprobar(nombre, fn) {
    return Promise.resolve()
        .then(fn)
        .then(() => {
            correctas += 1;
            console.log(`OK   ${nombre}`);
        })
        .catch(error => {
            fallidas += 1;
            console.error(`FAIL ${nombre} -> ${error.message}`);
        });
}

async function pedir(ruta, opciones = {}) {
    const respuesta = await fetch(base + ruta, { redirect: 'manual', ...opciones });
    const texto = await respuesta.text();
    let cuerpo = null;
    try {
        cuerpo = texto ? JSON.parse(texto) : null;
    } catch {
        cuerpo = texto;
    }
    return { status: respuesta.status, body: cuerpo, headers: respuesta.headers };
}

function conToken(token, opciones = {}) {
    return {
        ...opciones,
        headers: { ...(opciones.headers || {}), Authorization: `Bearer ${token}` }
    };
}

async function iniciarDemo(proveedor, rol) {
    const respuesta = await pedir(`/auth/${proveedor}?rol=${rol}`, { headers: { Accept: 'application/json' } });
    assert.equal(respuesta.status, 200);
    assert.ok(respuesta.body.token);
    return respuesta.body.token;
}

async function main() {
    const tokenDirector = await iniciarDemo('github', 'director');
    const tokenAgente = await iniciarDemo('google', 'agente');

    await comprobar('GET /api/health responde 200', async () => {
        const respuesta = await pedir('/api/health');
        assert.equal(respuesta.status, 200);
        assert.equal(respuesta.body.ok, true);
    });

    await comprobar('GET /auth/perfil devuelve el rol director', async () => {
        const respuesta = await pedir('/auth/perfil', conToken(tokenDirector));
        assert.equal(respuesta.status, 200);
        assert.equal(respuesta.body.data.rol, 'director');
    });

    await comprobar('Sin token responde 401 exacto', async () => {
        const respuesta = await pedir('/api/personajes');
        assert.equal(respuesta.status, 401);
        assert.equal(respuesta.body.error, 'Acceso denegado: token no proporcionado');
    });

    await comprobar('Token alterado responde 401 exacto', async () => {
        const alterado = `${tokenDirector.slice(0, -2)}aa`;
        const respuesta = await pedir('/api/personajes', conToken(alterado));
        assert.equal(respuesta.status, 401);
        assert.equal(respuesta.body.error, 'Token inválido o expirado');
    });

    await comprobar('Agente recibe 403 al escribir', async () => {
        const respuesta = await pedir('/api/personajes', conToken(tokenAgente, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre: 'Prueba', alias: 'Prueba', equipo: 'Avengers', nivelPoder: 50, vivo: true })
        }));
        assert.equal(respuesta.status, 403);
        assert.equal(respuesta.body.error, 'Permisos insuficientes: se requiere rol director');
    });

    await comprobar('Validación 400 y recurso inexistente 404', async () => {
        const invalido = await pedir('/api/personajes', conToken(tokenDirector, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre: 'Sin alias' })
        }));
        assert.equal(invalido.status, 400);

        const inexistente = await pedir('/api/personajes/999', conToken(tokenDirector));
        assert.equal(inexistente.status, 404);
    });

    let idPersonaje;
    await comprobar('CRUD de personajes en el contenedor', async () => {
        const creado = await pedir('/api/personajes', conToken(tokenDirector, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nombre: 'Carol Danvers',
                alias: 'Captain Marvel',
                equipo: 'Avengers',
                universo: 'Tierra-616',
                nivelPoder: 97,
                vivo: true
            })
        }));
        assert.equal(creado.status, 201);
        idPersonaje = creado.body.data.id;

        const consultado = await pedir(`/api/personajes/${idPersonaje}`, conToken(tokenDirector));
        assert.equal(consultado.status, 200);
        assert.equal(consultado.body.data.alias, 'Captain Marvel');

        const actualizado = await pedir(`/api/personajes/${idPersonaje}`, conToken(tokenDirector, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nivelPoder: 98 })
        }));
        assert.equal(actualizado.status, 200);
        assert.equal(actualizado.body.data.nivelPoder, 98);

        const eliminado = await pedir(`/api/personajes/${idPersonaje}`, conToken(tokenDirector, { method: 'DELETE' }));
        assert.equal(eliminado.status, 200);
    });

    let idMision;
    let idArtefacto;
    await comprobar('CRUD de misiones y asignación', async () => {
        const creada = await pedir('/api/misiones', conToken(tokenDirector, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                titulo: 'Prueba de contenedor',
                nivelRiesgo: 'Alto',
                universo: 'Tierra-616',
                estado: 'Pendiente',
                heroesAsignados: [],
                artefactosAsignados: []
            })
        }));
        assert.equal(creada.status, 201);
        idMision = creada.body.data.id;

        const asignada = await pedir(`/api/misiones/${idMision}/asignar`, conToken(tokenDirector, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ heroes: [1, 2], artefactos: [1] })
        }));
        assert.equal(asignada.status, 200);
        assert.equal(asignada.body.data.heroesAsignados.length, 2);

        const eliminada = await pedir(`/api/misiones/${idMision}`, conToken(tokenDirector, { method: 'DELETE' }));
        assert.equal(eliminada.status, 200);
    });

    await comprobar('CRUD de artefactos', async () => {
        const creado = await pedir('/api/artefactos', conToken(tokenDirector, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nombre: 'Reliquia de prueba',
                origen: 'Tierra-616',
                nivelAmenaza: 40,
                disponible: true,
                portadorId: null
            })
        }));
        assert.equal(creado.status, 201);
        idArtefacto = creado.body.data.id;

        const reemplazado = await pedir(`/api/artefactos/${idArtefacto}`, conToken(tokenDirector, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nombre: 'Reliquia de prueba',
                origen: 'Tierra-616',
                nivelAmenaza: 45,
                disponible: false,
                portadorId: 1
            })
        }));
        assert.equal(reemplazado.status, 200);
        assert.equal(reemplazado.body.data.nivelAmenaza, 45);

        const eliminado = await pedir(`/api/artefactos/${idArtefacto}`, conToken(tokenDirector, { method: 'DELETE' }));
        assert.equal(eliminado.status, 200);
    });

    const versionEsperada = process.env.EXPECT_VERSION || '1.1.0';
    await comprobar(`GET /api/estado publica la versión ${versionEsperada}`, async () => {
        const respuesta = await pedir('/api/estado');
        assert.equal(respuesta.status, 200);
        assert.equal(respuesta.body.versionServicio, versionEsperada);
        assert.equal(respuesta.headers.get('x-service-version'), versionEsperada);
    });

    console.log(`\n${correctas} pruebas de integración correctas, ${fallidas} fallidas.`);
    if (fallidas > 0) {
        process.exitCode = 1;
    }
}

main().catch(error => {
    console.error(`No se pudo ejecutar la integración: ${error.message}`);
    process.exitCode = 1;
});
