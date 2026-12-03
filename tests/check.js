const { once } = require('events');
const jwt = require('jsonwebtoken');

process.env.PORT = '0';
process.env.SECRET_KEY = 'clave-de-prueba-secumultimarvel-2026';
process.env.ALLOW_DEMO_LOGIN = 'true';
process.env.GITHUB_CLIENT_ID = '';
process.env.GITHUB_CLIENT_SECRET = '';
process.env.GOOGLE_CLIENT_ID = '';
process.env.GOOGLE_CLIENT_SECRET = '';

const app = require('../app');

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

async function main() {
    const servidor = app.listen(0);
    await once(servidor, 'listening');
    const base = `http://127.0.0.1:${servidor.address().port}`;

    const pedir = async (ruta, opciones = {}) => {
        const respuesta = await fetch(base + ruta, { redirect: 'manual', ...opciones });
        const texto = await respuesta.text();
        let cuerpo = null;
        try {
            cuerpo = texto ? JSON.parse(texto) : null;
        } catch {
            cuerpo = texto;
        }
        return { status: respuesta.status, body: cuerpo, location: respuesta.headers.get('location') };
    };

    const conToken = (token, opciones = {}) => ({
        ...opciones,
        headers: { ...(opciones.headers || {}), Authorization: `Bearer ${token}` }
    });

    const demo = await pedir('/auth/github?rol=director');
    comprobar('Login demo de director responde con redirección', demo.status === 302 && Boolean(demo.location));
    const urlDemo = new URL(demo.location, base);
    const tokenDirector = urlDemo.searchParams.get('token');
    comprobar('El callback demo entrega un JWT', Boolean(tokenDirector));

    const payloadDirector = jwt.verify(tokenDirector, process.env.SECRET_KEY);
    comprobar('El JWT incluye id, usuario, proveedor y rol', Boolean(
        payloadDirector.id && payloadDirector.usuario && payloadDirector.proveedor === 'github' && payloadDirector.rol === 'director'
    ));
    comprobar('El JWT expira en una hora', payloadDirector.exp - payloadDirector.iat === 3600);

    const demoAgente = await pedir('/auth/google?rol=agente');
    const tokenAgente = new URL(demoAgente.location, base).searchParams.get('token');
    comprobar('Login demo de agente entrega un JWT', Boolean(tokenAgente));
    comprobar('El rol por defecto es agente', jwt.verify(tokenAgente, process.env.SECRET_KEY).rol === 'agente');

    const demoJson = await pedir('/auth/github?rol=director', { headers: { Accept: 'application/json' } });
    comprobar('El flujo OAuth devuelve JSON cuando se solicita', demoJson.status === 200 && Boolean(demoJson.body.token));

    const salud = await pedir('/api/health');
    comprobar('GET /api/health responde 200', salud.status === 200 && salud.body.ok === true);

    const inicio = await fetch(`${base}/`);
    const html = await inicio.text();
    comprobar('La interfaz web se sirve desde public/', inicio.status === 200 && html.includes('Consola del Multiverso'));

    const sinToken = await pedir('/api/personajes');
    comprobar('Sin token responde 401 con el mensaje exacto', sinToken.status === 401 && sinToken.body.error === 'Acceso denegado: token no proporcionado');

    const formatoInvalido = await pedir('/api/personajes', { headers: { Authorization: 'Basic abc' } });
    comprobar('Cabecera sin formato Bearer responde 401', formatoInvalido.status === 401 && formatoInvalido.body.error === 'Acceso denegado: token no proporcionado');

    const tokenAlterado = `${tokenDirector.slice(0, -2)}aa`;
    const alterado = await pedir('/api/personajes', { headers: { Authorization: `Bearer ${tokenAlterado}` } });
    comprobar('Token con firma alterada responde 401', alterado.status === 401 && alterado.body.error === 'Token inválido o expirado');

    const tokenExpirado = jwt.sign({ id: '1', usuario: 'prueba', proveedor: 'github', rol: 'director' }, process.env.SECRET_KEY, { expiresIn: '-1s' });
    const expirado = await pedir('/api/personajes', { headers: { Authorization: `Bearer ${tokenExpirado}` } });
    comprobar('Token expirado responde 401', expirado.status === 401 && expirado.body.error === 'Token inválido o expirado');

    const listadoAgente = await pedir('/api/personajes', conToken(tokenAgente));
    comprobar('Agente puede consultar personajes', listadoAgente.status === 200 && listadoAgente.body.total === 8);

    const escrituraAgente = await pedir('/api/personajes', conToken(tokenAgente, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: 'Prueba', alias: 'Prueba', equipo: 'Avengers', nivelPoder: 50, vivo: true })
    }));
    comprobar('Agente recibe 403 al crear personajes', escrituraAgente.status === 403 && escrituraAgente.body.error === 'Permisos insuficientes: se requiere rol director');

    const borradoAgente = await pedir('/api/personajes/1', conToken(tokenAgente, { method: 'DELETE' }));
    comprobar('Agente recibe 403 al eliminar personajes', borradoAgente.status === 403);

    const ordenInvalido = await pedir('/api/personajes?sort=edad&order=asc', conToken(tokenDirector));
    comprobar('Sort inválido responde 400', ordenInvalido.status === 400 && ordenInvalido.body.error === 'Campo de ordenamiento inválido');

    const direccionInvalida = await pedir('/api/personajes?sort=alias&order=xyz', conToken(tokenDirector));
    comprobar('Order inválido responde 400', direccionInvalida.status === 400 && direccionInvalida.body.error === 'El orden debe ser asc o desc');

    const ordenado = await pedir('/api/personajes?sort=nivelPoder&order=desc', conToken(tokenDirector));
    comprobar('El ordenamiento por nivelPoder funciona', ordenado.status === 200 && ordenado.body.data[0].nivelPoder >= ordenado.body.data[1].nivelPoder);

    const noEncontrado = await pedir('/api/personajes/999', conToken(tokenDirector));
    comprobar('Personaje inexistente responde 404', noEncontrado.status === 404 && noEncontrado.body.error === 'Personaje no encontrado');

    const porEquipo = await pedir('/api/personajes/equipo/Avengers', conToken(tokenDirector));
    comprobar('El filtro por equipo devuelve estadísticas', porEquipo.status === 200 && porEquipo.body.estadisticas.totalPersonajes >= 4);

    const nuevo = {
        nombre: 'Carol Danvers',
        alias: 'Captain Marvel',
        equipo: 'Avengers',
        universo: 'Tierra-616',
        nivelPoder: 97,
        vivo: true
    };
    const creado = await pedir('/api/personajes', conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevo)
    }));
    comprobar('Director crea un personaje con 201', creado.status === 201 && creado.body.data.alias === 'Captain Marvel');
    const idCreado = creado.body.data.id;

    const duplicado = await pedir('/api/personajes', conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevo, alias: 'Iron Man' })
    }));
    comprobar('Alias duplicado responde 409', duplicado.status === 409);

    const faltante = await pedir('/api/personajes', conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: 'Sin alias' })
    }));
    comprobar('Campos faltantes responden 400', faltante.status === 400);

    const poderInvalido = await pedir('/api/personajes', conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevo, alias: 'Otro Alias', nivelPoder: 101 })
    }));
    comprobar('nivelPoder fuera de rango responde 400', poderInvalido.status === 400);

    const reemplazo = await pedir(`/api/personajes/${idCreado}`, conToken(tokenDirector, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevo, nivelPoder: 98 })
    }));
    comprobar('PUT reemplaza el personaje con 200', reemplazo.status === 200 && reemplazo.body.data.nivelPoder === 98);

    const reemplazoInexistente = await pedir('/api/personajes/999', conToken(tokenDirector, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevo)
    }));
    comprobar('PUT de un id inexistente responde 404', reemplazoInexistente.status === 404);

    const reemplazoDuplicado = await pedir(`/api/personajes/${idCreado}`, conToken(tokenDirector, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevo, alias: 'Iron Man' })
    }));
    comprobar('PUT con alias duplicado responde 409', reemplazoDuplicado.status === 409);

    const patchVacio = await pedir(`/api/personajes/${idCreado}`, conToken(tokenDirector, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
    }));
    comprobar('PATCH con body vacío responde 400', patchVacio.status === 400 && patchVacio.body.error === 'Debes enviar al menos un campo para actualizar');

    const patchCampo = await pedir(`/api/personajes/${idCreado}`, conToken(tokenDirector, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'x' })
    }));
    comprobar('PATCH con campo no permitido responde 400', patchCampo.status === 400 && patchCampo.body.error === 'Campo no permitido: password');

    const patchPoder = await pedir(`/api/personajes/${idCreado}`, conToken(tokenDirector, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nivelPoder: 101 })
    }));
    comprobar('PATCH con poder inválido responde 400', patchPoder.status === 400);

    const patchValido = await pedir(`/api/personajes/${idCreado}`, conToken(tokenDirector, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vivo: false })
    }));
    comprobar('PATCH parcial responde 200 y conserva los demás campos', patchValido.status === 200 && patchValido.body.data.vivo === false && patchValido.body.data.alias === 'Captain Marvel');

    const idInvalido = await pedir('/api/personajes/abc', conToken(tokenDirector, { method: 'DELETE' }));
    comprobar('DELETE con id no numérico responde 400', idInvalido.status === 400 && idInvalido.body.error === 'El id debe ser numérico');

    const deleteInexistente = await pedir('/api/personajes/999', conToken(tokenDirector, { method: 'DELETE' }));
    comprobar('DELETE de un id inexistente responde 404', deleteInexistente.status === 404);

    const eliminado = await pedir(`/api/personajes/${idCreado}`, conToken(tokenDirector, { method: 'DELETE' }));
    comprobar('DELETE exitoso responde 200 con el mensaje de S.H.I.E.L.D.', eliminado.status === 200 && eliminado.body.mensaje.includes('Captain Marvel'));

    const misiones = await pedir('/api/misiones', conToken(tokenDirector));
    comprobar('GET /api/misiones devuelve las misiones', misiones.status === 200 && misiones.body.total === 6);

    const misionInexistente = await pedir('/api/misiones/999', conToken(tokenDirector));
    comprobar('Misión inexistente responde 404', misionInexistente.status === 404 && misionInexistente.body.error === 'Misión no encontrada');

    const nuevaMision = {
        titulo: 'Prueba de misión',
        nivelRiesgo: 'Alto',
        universo: 'Tierra-616',
        estado: 'Pendiente',
        heroesAsignados: [1],
        artefactosAsignados: [1]
    };
    const misionCreada = await pedir('/api/misiones', conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevaMision)
    }));
    comprobar('POST /api/misiones crea una misión con 201', misionCreada.status === 201);
    const idMision = misionCreada.body.data.id;

    const riesgoInvalido = await pedir('/api/misiones', conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevaMision, nivelRiesgo: 'Extremo' })
    }));
    comprobar('Nivel de riesgo inválido responde 400', riesgoInvalido.status === 400);

    const misionReemplazada = await pedir(`/api/misiones/${idMision}`, conToken(tokenDirector, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevaMision, estado: 'En curso' })
    }));
    comprobar('PUT /api/misiones/:id responde 200', misionReemplazada.status === 200 && misionReemplazada.body.data.estado === 'En curso');

    const misionParcial = await pedir(`/api/misiones/${idMision}`, conToken(tokenDirector, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: 'Completada' })
    }));
    comprobar('PATCH /api/misiones/:id responde 200', misionParcial.status === 200 && misionParcial.body.data.estado === 'Completada');

    const asignacion = await pedir(`/api/misiones/${idMision}/asignar`, conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ heroes: [2], artefactos: [2] })
    }));
    comprobar('POST /api/misiones/:id/asignar agrega héroes y artefactos', asignacion.status === 200 && asignacion.body.data.heroesAsignados.includes(2) && asignacion.body.data.artefactosAsignados.includes(2));

    const asignacionVacia = await pedir(`/api/misiones/${idMision}/asignar`, conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ heroes: [], artefactos: [] })
    }));
    comprobar('Asignación vacía responde 400', asignacionVacia.status === 400);

    const misionEliminada = await pedir(`/api/misiones/${idMision}`, conToken(tokenDirector, { method: 'DELETE' }));
    comprobar('DELETE /api/misiones/:id responde 200', misionEliminada.status === 200);

    const artefactos = await pedir('/api/artefactos', conToken(tokenDirector));
    comprobar('GET /api/artefactos devuelve los artefactos', artefactos.status === 200 && artefactos.body.total === 6);

    const artefactoInexistente = await pedir('/api/artefactos/999', conToken(tokenDirector));
    comprobar('Artefacto inexistente responde 404', artefactoInexistente.status === 404 && artefactoInexistente.body.error === 'Artefacto no encontrado');

    const nuevoArtefacto = {
        nombre: 'Artefacto de prueba',
        origen: 'Tierra-616',
        nivelAmenaza: 50,
        disponible: true,
        portadorId: null
    };
    const artefactoCreado = await pedir('/api/artefactos', conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevoArtefacto)
    }));
    comprobar('POST /api/artefactos crea un artefacto con 201', artefactoCreado.status === 201);
    const idArtefacto = artefactoCreado.body.data.id;

    const amenazaInvalida = await pedir('/api/artefactos', conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevoArtefacto, nivelAmenaza: 101 })
    }));
    comprobar('Nivel de amenaza inválido responde 400', amenazaInvalida.status === 400);

    const artefactoReemplazado = await pedir(`/api/artefactos/${idArtefacto}`, conToken(tokenDirector, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevoArtefacto, portadorId: 1 })
    }));
    comprobar('PUT /api/artefactos/:id responde 200', artefactoReemplazado.status === 200 && artefactoReemplazado.body.data.portadorId === 1);

    const artefactoParcial = await pedir(`/api/artefactos/${idArtefacto}`, conToken(tokenDirector, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disponible: false })
    }));
    comprobar('PATCH /api/artefactos/:id responde 200', artefactoParcial.status === 200 && artefactoParcial.body.data.disponible === false);

    const artefactoEliminado = await pedir(`/api/artefactos/${idArtefacto}`, conToken(tokenDirector, { method: 'DELETE' }));
    comprobar('DELETE /api/artefactos/:id responde 200', artefactoEliminado.status === 200);

    const perfilDirector = await pedir('/auth/perfil', conToken(tokenDirector));
    comprobar('GET /auth/perfil devuelve el rol director', perfilDirector.status === 200 && perfilDirector.body.data.rol === 'director');

    const perfilAgente = await pedir('/auth/perfil', conToken(tokenAgente));
    comprobar('GET /auth/perfil devuelve el rol agente', perfilAgente.status === 200 && perfilAgente.body.data.rol === 'agente');

    const rutaInexistente = await pedir('/api/inexistente', conToken(tokenDirector));
    comprobar('Ruta de API inexistente responde 404', rutaInexistente.status === 404);

    const jsonMalformado = await pedir('/api/personajes', conToken(tokenDirector, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{'
    }));
    comprobar('JSON malformado responde 400', jsonMalformado.status === 400 && jsonMalformado.body.error === 'JSON malformado en el cuerpo de la petición.');

    servidor.close();
    console.log(`\n${correctas} pruebas correctas, ${fallidas} fallidas.`);
    process.exit(fallidas === 0 ? 0 : 1);
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
