const responderError = (res, codigo, mensaje) =>
    res.status(codigo).json({ ok: false, error: mensaje });

const esEnteroPositivo = valor => Number.isInteger(valor) && valor > 0;

const textoValido = valor => typeof valor === 'string' && valor.trim() !== '';

const cuerpoObjeto = req => {
    const body = req.body;
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
};

module.exports = { responderError, esEnteroPositivo, textoValido, cuerpoObjeto };
