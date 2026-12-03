const { misiones, personajes, artefactos, siguienteId } = require('../data/db');
const { responderError, esEnteroPositivo, textoValido, cuerpoObjeto } = require('../utils/http');

const RIESGOS = ['Bajo', 'Medio', 'Alto', 'Omega'];
const ESTADOS = ['Pendiente', 'En curso', 'Completada'];
const CAMPOS_PATCH = ['titulo', 'nivelRiesgo', 'universo', 'estado', 'heroesAsignados', 'artefactosAsignados'];

const buscarMision = id => misiones.find(m => m.id === id);

function validarHeroes(ids) {
    if (!Array.isArray(ids)) {
        return 'El campo "heroesAsignados" debe ser un arreglo de ids.';
    }
    for (const id of ids) {
        if (!esEnteroPositivo(id)) {
            return 'El campo "heroesAsignados" debe contener ids numéricos positivos.';
        }
        if (!personajes.some(p => p.id === id)) {
            return `El héroe con id ${id} no existe.`;
        }
    }
    return null;
}

function validarArtefactos(ids) {
    if (!Array.isArray(ids)) {
        return 'El campo "artefactosAsignados" debe ser un arreglo de ids.';
    }
    for (const id of ids) {
        if (!esEnteroPositivo(id)) {
            return 'El campo "artefactosAsignados" debe contener ids numéricos positivos.';
        }
        if (!artefactos.some(a => a.id === id)) {
            return `El artefacto con id ${id} no existe.`;
        }
    }
    return null;
}

function validarMision(datos) {
    if (!textoValido(datos.titulo)) {
        return 'El campo "titulo" debe ser un texto válido y no estar vacío.';
    }
    if (!RIESGOS.includes(datos.nivelRiesgo)) {
        return 'El campo "nivelRiesgo" debe ser Bajo, Medio, Alto u Omega.';
    }
    if (!textoValido(datos.universo)) {
        return 'El campo "universo" debe ser un texto válido y no estar vacío.';
    }
    if (!ESTADOS.includes(datos.estado)) {
        return 'El campo "estado" debe ser Pendiente, En curso o Completada.';
    }
    const errorHeroes = validarHeroes(datos.heroesAsignados === undefined ? [] : datos.heroesAsignados);
    if (errorHeroes) {
        return errorHeroes;
    }
    const errorArtefactos = validarArtefactos(datos.artefactosAsignados === undefined ? [] : datos.artefactosAsignados);
    if (errorArtefactos) {
        return errorArtefactos;
    }
    return null;
}

const listar = (req, res) => {
    res.status(200).json({ ok: true, total: misiones.length, data: misiones });
};

const obtener = (req, res) => {
    const mision = buscarMision(Number(req.params.id));
    if (!mision) {
        return responderError(res, 404, 'Misión no encontrada');
    }
    res.status(200).json({ ok: true, data: mision });
};

const crear = (req, res) => {
    const datos = cuerpoObjeto(req);
    if (!datos) {
        return responderError(res, 400, 'El cuerpo de la petición debe ser un objeto JSON válido.');
    }

    const error = validarMision(datos);
    if (error) {
        return responderError(res, 400, error);
    }

    const nuevaMision = {
        id: siguienteId(misiones),
        titulo: datos.titulo.trim(),
        nivelRiesgo: datos.nivelRiesgo,
        universo: datos.universo.trim(),
        estado: datos.estado,
        heroesAsignados: [...new Set(datos.heroesAsignados || [])],
        artefactosAsignados: [...new Set(datos.artefactosAsignados || [])]
    };

    misiones.push(nuevaMision);
    res.status(201).json({ ok: true, mensaje: 'Misión creada con éxito', data: nuevaMision });
};

const reemplazar = (req, res) => {
    const id = Number(req.params.id);
    const mision = buscarMision(id);

    if (!mision) {
        return responderError(res, 404, 'Misión no encontrada');
    }

    const datos = cuerpoObjeto(req);
    if (!datos) {
        return responderError(res, 400, 'El cuerpo de la petición debe ser un objeto JSON válido.');
    }

    const error = validarMision(datos);
    if (error) {
        return responderError(res, 400, error);
    }

    mision.titulo = datos.titulo.trim();
    mision.nivelRiesgo = datos.nivelRiesgo;
    mision.universo = datos.universo.trim();
    mision.estado = datos.estado;
    mision.heroesAsignados = [...new Set(datos.heroesAsignados || [])];
    mision.artefactosAsignados = [...new Set(datos.artefactosAsignados || [])];

    res.status(200).json({ ok: true, mensaje: 'Misión reemplazada con éxito', data: mision });
};

const actualizar = (req, res) => {
    const id = Number(req.params.id);
    const mision = buscarMision(id);

    if (!mision) {
        return responderError(res, 404, 'Misión no encontrada');
    }

    const datos = cuerpoObjeto(req);
    if (!datos || Object.keys(datos).length === 0) {
        return responderError(res, 400, 'Debes enviar al menos un campo para actualizar');
    }

    const noPermitido = Object.keys(datos).find(campo => !CAMPOS_PATCH.includes(campo));
    if (noPermitido) {
        return responderError(res, 400, `Campo no permitido: ${noPermitido}`);
    }

    const error = validarMision({ ...mision, ...datos });
    if (error) {
        return responderError(res, 400, error);
    }

    Object.assign(mision, datos);
    if (datos.titulo !== undefined) {
        mision.titulo = datos.titulo.trim();
    }
    if (datos.universo !== undefined) {
        mision.universo = datos.universo.trim();
    }

    res.status(200).json({ ok: true, mensaje: 'Misión actualizada parcialmente', data: mision });
};

const eliminar = (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return responderError(res, 400, 'El id debe ser numérico');
    }

    const indice = misiones.findIndex(m => m.id === id);
    if (indice === -1) {
        return responderError(res, 404, 'Misión no encontrada');
    }

    const [eliminada] = misiones.splice(indice, 1);
    res.status(200).json({
        ok: true,
        mensaje: `La misión "${eliminada.titulo}" fue eliminada del registro de S.H.I.E.L.D.`,
        data: eliminada
    });
};

const asignar = (req, res) => {
    const mision = buscarMision(Number(req.params.id));

    if (!mision) {
        return responderError(res, 404, 'Misión no encontrada');
    }

    const datos = cuerpoObjeto(req);
    if (!datos) {
        return responderError(res, 400, 'El cuerpo de la petición debe ser un objeto JSON válido.');
    }

    const heroes = datos.heroes === undefined ? [] : datos.heroes;
    const artefactosAsignar = datos.artefactos === undefined ? [] : datos.artefactos;

    if (!Array.isArray(heroes) || !Array.isArray(artefactosAsignar)) {
        return responderError(res, 400, 'Los campos "heroes" y "artefactos" deben ser arreglos de ids.');
    }
    if (heroes.length === 0 && artefactosAsignar.length === 0) {
        return responderError(res, 400, 'Debes enviar al menos un héroe o artefacto para asignar.');
    }

    const errorHeroes = validarHeroes(heroes);
    if (errorHeroes) {
        return responderError(res, 400, errorHeroes);
    }
    const errorArtefactos = validarArtefactos(artefactosAsignar);
    if (errorArtefactos) {
        return responderError(res, 400, errorArtefactos);
    }

    mision.heroesAsignados = [...new Set([...mision.heroesAsignados, ...heroes])];
    mision.artefactosAsignados = [...new Set([...mision.artefactosAsignados, ...artefactosAsignar])];

    res.status(200).json({
        ok: true,
        mensaje: `Despliegue asignado a la misión "${mision.titulo}"`,
        data: mision
    });
};

module.exports = { listar, obtener, crear, reemplazar, actualizar, eliminar, asignar };
