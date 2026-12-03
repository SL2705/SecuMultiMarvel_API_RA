const { artefactos, personajes, siguienteId } = require('../data/db');
const { responderError, esEnteroPositivo, textoValido, cuerpoObjeto } = require('../utils/http');

const CAMPOS_PATCH = ['nombre', 'origen', 'nivelAmenaza', 'disponible', 'portadorId'];

const buscarArtefacto = id => artefactos.find(a => a.id === id);

function validarArtefacto(datos) {
    if (!textoValido(datos.nombre)) {
        return 'El campo "nombre" debe ser un texto válido y no estar vacío.';
    }
    if (!textoValido(datos.origen)) {
        return 'El campo "origen" debe ser un texto válido y no estar vacío.';
    }
    if (typeof datos.nivelAmenaza !== 'number' || datos.nivelAmenaza < 0 || datos.nivelAmenaza > 100) {
        return 'El campo "nivelAmenaza" debe ser un número entre 0 y 100.';
    }
    if (typeof datos.disponible !== 'boolean') {
        return 'El campo "disponible" debe ser un valor booleano (true o false).';
    }
    if (datos.portadorId !== undefined && datos.portadorId !== null) {
        if (!esEnteroPositivo(datos.portadorId)) {
            return 'El campo "portadorId" debe ser un id numérico o null.';
        }
        if (!personajes.some(p => p.id === datos.portadorId)) {
            return 'El portador indicado no existe.';
        }
    }
    return null;
}

const listar = (req, res) => {
    res.status(200).json({ ok: true, total: artefactos.length, data: artefactos });
};

const obtener = (req, res) => {
    const artefacto = buscarArtefacto(Number(req.params.id));
    if (!artefacto) {
        return responderError(res, 404, 'Artefacto no encontrado');
    }
    res.status(200).json({ ok: true, data: artefacto });
};

const crear = (req, res) => {
    const datos = cuerpoObjeto(req);
    if (!datos) {
        return responderError(res, 400, 'El cuerpo de la petición debe ser un objeto JSON válido.');
    }

    const error = validarArtefacto(datos);
    if (error) {
        return responderError(res, 400, error);
    }

    const nuevoArtefacto = {
        id: siguienteId(artefactos),
        nombre: datos.nombre.trim(),
        origen: datos.origen.trim(),
        nivelAmenaza: datos.nivelAmenaza,
        disponible: datos.disponible,
        portadorId: datos.portadorId === undefined ? null : datos.portadorId
    };

    artefactos.push(nuevoArtefacto);
    res.status(201).json({ ok: true, mensaje: 'Artefacto registrado con éxito', data: nuevoArtefacto });
};

const reemplazar = (req, res) => {
    const id = Number(req.params.id);
    const artefacto = buscarArtefacto(id);

    if (!artefacto) {
        return responderError(res, 404, 'Artefacto no encontrado');
    }

    const datos = cuerpoObjeto(req);
    if (!datos) {
        return responderError(res, 400, 'El cuerpo de la petición debe ser un objeto JSON válido.');
    }

    const error = validarArtefacto(datos);
    if (error) {
        return responderError(res, 400, error);
    }

    artefacto.nombre = datos.nombre.trim();
    artefacto.origen = datos.origen.trim();
    artefacto.nivelAmenaza = datos.nivelAmenaza;
    artefacto.disponible = datos.disponible;
    artefacto.portadorId = datos.portadorId === undefined ? null : datos.portadorId;

    res.status(200).json({ ok: true, mensaje: 'Artefacto reemplazado con éxito', data: artefacto });
};

const actualizar = (req, res) => {
    const id = Number(req.params.id);
    const artefacto = buscarArtefacto(id);

    if (!artefacto) {
        return responderError(res, 404, 'Artefacto no encontrado');
    }

    const datos = cuerpoObjeto(req);
    if (!datos || Object.keys(datos).length === 0) {
        return responderError(res, 400, 'Debes enviar al menos un campo para actualizar');
    }

    const noPermitido = Object.keys(datos).find(campo => !CAMPOS_PATCH.includes(campo));
    if (noPermitido) {
        return responderError(res, 400, `Campo no permitido: ${noPermitido}`);
    }

    const error = validarArtefacto({ ...artefacto, ...datos });
    if (error) {
        return responderError(res, 400, error);
    }

    Object.assign(artefacto, datos);
    if (datos.nombre !== undefined) {
        artefacto.nombre = datos.nombre.trim();
    }
    if (datos.origen !== undefined) {
        artefacto.origen = datos.origen.trim();
    }

    res.status(200).json({ ok: true, mensaje: 'Artefacto actualizado parcialmente', data: artefacto });
};

const eliminar = (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return responderError(res, 400, 'El id debe ser numérico');
    }

    const indice = artefactos.findIndex(a => a.id === id);
    if (indice === -1) {
        return responderError(res, 404, 'Artefacto no encontrado');
    }

    const [eliminado] = artefactos.splice(indice, 1);
    res.status(200).json({
        ok: true,
        mensaje: `El artefacto "${eliminado.nombre}" fue retirado del inventario de S.H.I.E.L.D.`,
        data: eliminado
    });
};

module.exports = { listar, obtener, crear, reemplazar, actualizar, eliminar };
