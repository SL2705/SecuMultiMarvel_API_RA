const { personajes, siguienteId } = require('../data/db');
const { responderError, textoValido, cuerpoObjeto } = require('../utils/http');

const CAMPOS_ORDEN = ['nombre', 'alias', 'equipo', 'nivelPoder', 'vivo'];
const CAMPOS_PATCH = ['nombre', 'alias', 'equipo', 'universo', 'nivelPoder', 'vivo'];
const CAMPOS_TEXTO = ['nombre', 'alias', 'equipo', 'universo'];

const buscarPersonaje = id => personajes.find(p => p.id === id);

const aliasOcupado = (alias, idExcluido) =>
    personajes.some(p => p.alias.toLowerCase() === alias.trim().toLowerCase() && p.id !== idExcluido);

// Valida un personaje completo (POST y PUT)
function validarPersonaje(datos) {
    const requeridos = ['nombre', 'alias', 'equipo', 'nivelPoder', 'vivo'];

    if (requeridos.some(campo => datos[campo] === undefined)) {
        return 'Todos los campos (nombre, alias, equipo, nivelPoder, vivo) son obligatorios.';
    }
    for (const campo of ['nombre', 'alias', 'equipo']) {
        if (!textoValido(datos[campo])) {
            return `El campo "${campo}" debe ser un texto válido y no estar vacío.`;
        }
    }
    if (datos.universo !== undefined && !textoValido(datos.universo)) {
        return 'El campo "universo" debe ser un texto válido y no estar vacío.';
    }
    if (typeof datos.nivelPoder !== 'number' || datos.nivelPoder < 0 || datos.nivelPoder > 100) {
        return 'El campo "nivelPoder" debe ser un número entre 0 y 100.';
    }
    if (typeof datos.vivo !== 'boolean') {
        return 'El campo "vivo" debe ser un valor booleano (true o false).';
    }
    return null;
}

// GET: listar personajes con filtros y ordenamiento
const listar = (req, res) => {
    const { equipo, vivo, sort, order } = req.query;
    let resultado = [...personajes];

    if (equipo !== undefined) {
        resultado = resultado.filter(p => p.equipo.toLowerCase() === String(equipo).trim().toLowerCase());
    }
    if (vivo !== undefined) {
        if (vivo !== 'true' && vivo !== 'false') {
            return responderError(res, 400, 'El filtro "vivo" debe ser true o false.');
        }
        resultado = resultado.filter(p => p.vivo === (vivo === 'true'));
    }
    if (order !== undefined && order !== 'asc' && order !== 'desc') {
        return responderError(res, 400, 'El orden debe ser asc o desc');
    }
    if (sort !== undefined) {
        if (!CAMPOS_ORDEN.includes(sort)) {
            return responderError(res, 400, 'Campo de ordenamiento inválido');
        }
        const factor = order === 'desc' ? -1 : 1;
        resultado.sort((a, b) => {
            const valorA = a[sort];
            const valorB = b[sort];
            return typeof valorA === 'string'
                ? valorA.localeCompare(valorB) * factor
                : (valorA - valorB) * factor;
        });
    }

    res.status(200).json({ ok: true, total: resultado.length, data: resultado });
};

// GET: un personaje por ID
const obtener = (req, res) => {
    const personaje = buscarPersonaje(Number(req.params.id));

    if (!personaje) {
        return responderError(res, 404, 'Personaje no encontrado');
    }

    res.status(200).json({ ok: true, data: personaje });
};

// GET: filtrar por equipo con estadísticas
const porEquipo = (req, res) => {
    const { nombreEquipo } = req.params;

    const personajesFiltrados = personajes.filter(
        p => p.equipo.toLowerCase() === nombreEquipo.trim().toLowerCase()
    );

    if (personajesFiltrados.length === 0) {
        return responderError(res, 404, `No se encontraron personajes pertenecientes al equipo "${nombreEquipo}".`);
    }

    const totalPersonajes = personajesFiltrados.length;
    const totalVivos = personajesFiltrados.filter(p => p.vivo).length;

    res.status(200).json({
        ok: true,
        equipo: personajesFiltrados[0].equipo,
        estadisticas: {
            totalPersonajes,
            totalVivos,
            totalFallecidos: totalPersonajes - totalVivos,
            promedioNivelPoder: Number(
                (personajesFiltrados.reduce((acc, p) => acc + p.nivelPoder, 0) / totalPersonajes).toFixed(2)
            )
        },
        data: personajesFiltrados
    });
};

// POST: crear personaje
const crear = (req, res) => {
    const datos = cuerpoObjeto(req);
    if (!datos) {
        return responderError(res, 400, 'El cuerpo de la petición debe ser un objeto JSON válido.');
    }

    const error = validarPersonaje(datos);
    if (error) {
        return responderError(res, 400, error);
    }
    if (aliasOcupado(datos.alias, null)) {
        return responderError(res, 409, `El alias "${datos.alias.trim()}" ya está en uso por otro personaje.`);
    }

    const nuevoPersonaje = {
        id: siguienteId(personajes),
        nombre: datos.nombre.trim(),
        alias: datos.alias.trim(),
        equipo: datos.equipo.trim(),
        nivelPoder: datos.nivelPoder,
        vivo: datos.vivo
    };
    if (datos.universo !== undefined) {
        nuevoPersonaje.universo = datos.universo.trim();
    }

    personajes.push(nuevoPersonaje);
    res.status(201).json({ ok: true, msg: 'Personaje creado con éxito', data: nuevoPersonaje });
};

// PUT: reemplazo completo (mismos campos que el POST)
const reemplazar = (req, res) => {
    const id = Number(req.params.id);
    const personaje = buscarPersonaje(id);

    if (!personaje) {
        return responderError(res, 404, 'Personaje no encontrado');
    }

    const datos = cuerpoObjeto(req);
    if (!datos) {
        return responderError(res, 400, 'El cuerpo de la petición debe ser un objeto JSON válido.');
    }

    const error = validarPersonaje(datos);
    if (error) {
        return responderError(res, 400, error);
    }
    if (aliasOcupado(datos.alias, id)) {
        return responderError(res, 409, `El alias "${datos.alias.trim()}" ya está en uso por otro personaje.`);
    }

    personaje.nombre = datos.nombre.trim();
    personaje.alias = datos.alias.trim();
    personaje.equipo = datos.equipo.trim();
    personaje.nivelPoder = datos.nivelPoder;
    personaje.vivo = datos.vivo;
    if (datos.universo !== undefined) {
        personaje.universo = datos.universo.trim();
    } else {
        delete personaje.universo;
    }

    res.status(200).json({ ok: true, mensaje: 'Personaje reemplazado con éxito', data: personaje });
};

// PATCH: actualización parcial
const actualizar = (req, res) => {
    const id = Number(req.params.id);
    const personaje = buscarPersonaje(id);

    if (!personaje) {
        return responderError(res, 404, 'Personaje no encontrado');
    }

    const datos = cuerpoObjeto(req);
    if (!datos) {
        return responderError(res, 400, 'Debes enviar al menos un campo para actualizar');
    }

    const campos = Object.keys(datos);
    if (campos.length === 0) {
        return responderError(res, 400, 'Debes enviar al menos un campo para actualizar');
    }

    const noPermitido = campos.find(campo => !CAMPOS_PATCH.includes(campo));
    if (noPermitido) {
        return responderError(res, 400, `Campo no permitido: ${noPermitido}`);
    }

    const cambios = { ...datos };
    for (const campo of CAMPOS_TEXTO) {
        if (typeof cambios[campo] === 'string') {
            cambios[campo] = cambios[campo].trim();
        }
    }

    // Se valida el personaje resultante para no romper los datos ya guardados
    const error = validarPersonaje({ ...personaje, ...cambios });
    if (error) {
        return responderError(res, 400, error);
    }
    if (cambios.alias !== undefined && aliasOcupado(cambios.alias, id)) {
        return responderError(res, 409, `El alias "${cambios.alias}" ya está en uso por otro personaje.`);
    }

    Object.assign(personaje, cambios);
    res.status(200).json({ ok: true, mensaje: 'Personaje actualizado parcialmente', data: personaje });
};

// DELETE: eliminar personaje
const eliminar = (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return responderError(res, 400, 'El id debe ser numérico');
    }

    const indice = personajes.findIndex(p => p.id === id);
    if (indice === -1) {
        return responderError(res, 404, 'Personaje no encontrado');
    }

    const [eliminado] = personajes.splice(indice, 1);
    res.status(200).json({
        ok: true,
        mensaje: `El personaje "${eliminado.alias}" fue eliminado del archivo de S.H.I.E.L.D.`,
        data: eliminado
    });
};

module.exports = { listar, obtener, porEquipo, crear, reemplazar, actualizar, eliminar };
