const base = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const totalPeticiones = 60;

async function pedir(ruta, opciones = {}) {
    const inicio = process.hrtime.bigint();
    const respuesta = await fetch(base + ruta, { redirect: 'manual', ...opciones });
    await respuesta.arrayBuffer();
    const fin = process.hrtime.bigint();
    return {
        status: respuesta.status,
        ms: Number(fin - inicio) / 1e6
    };
}

async function iniciarDemo(proveedor, rol) {
    const respuesta = await fetch(`${base}/auth/${proveedor}?rol=${rol}`, {
        headers: { Accept: 'application/json' },
        redirect: 'manual'
    });
    const cuerpo = await respuesta.json();
    if (!cuerpo.token) {
        throw new Error('No se pudo obtener un token de demostración');
    }
    return cuerpo.token;
}

async function main() {
    const director = await iniciarDemo('github', 'director');
    const agente = await iniciarDemo('google', 'agente');
    const alterado = `${director.slice(0, -2)}aa`;

    const casos = [
        { ruta: '/api/health', esperado: 200 },
        { ruta: '/api/personajes', esperado: 401 },
        { ruta: '/api/personajes', esperado: 401, token: alterado },
        { ruta: '/api/personajes', esperado: 200, token: agente },
        { ruta: '/api/misiones', esperado: 200, token: director },
        { ruta: '/api/artefactos', esperado: 200, token: director }
    ];

    const tareas = Array.from({ length: totalPeticiones }, (_, indice) => {
        const caso = casos[indice % casos.length];
        const opciones = { headers: {} };
        if (caso.token) {
            opciones.headers.Authorization = `Bearer ${caso.token}`;
        }
        return pedir(caso.ruta, opciones).then(resultado => ({ ...resultado, esperado: caso.esperado }));
    });

    const inicio = process.hrtime.bigint();
    const resultados = await Promise.all(tareas);
    const duracion = Number(process.hrtime.bigint() - inicio) / 1e6;

    const correctas = resultados.filter(resultado => resultado.status === resultado.esperado).length;
    const latencias = resultados.map(resultado => resultado.ms);
    const promedio = latencias.reduce((suma, valor) => suma + valor, 0) / latencias.length;

    console.log(`Peticiones: ${totalPeticiones}`);
    console.log(`Correctas: ${correctas} (${((correctas / totalPeticiones) * 100).toFixed(1)}%)`);
    console.log(`Tiempo promedio: ${promedio.toFixed(2)} ms`);
    console.log(`Tiempo máximo: ${Math.max(...latencias).toFixed(2)} ms`);
    console.log(`Duración total concurrente: ${duracion.toFixed(2)} ms`);

    if (correctas !== totalPeticiones) {
        process.exitCode = 1;
    }
}

main().catch(error => {
    console.error(`No se pudo ejecutar la prueba de carga: ${error.message}`);
    process.exitCode = 1;
});
