const state = {
    token: null,
    perfil: null,
    demo: false,
    personajes: [],
    misiones: [],
    artefactos: [],
    seleccion: { heroes: new Set(), artefactos: new Set() },
    misionDestino: null
};

const $ = selector => document.querySelector(selector);

const esc = valor => String(valor).replace(/[&<>"']/g, caracter => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[caracter]));

const pad = id => String(id).padStart(2, '0');

function mostrarToast(mensaje, tipo = '') {
    const toast = $('#toast');
    toast.textContent = mensaje;
    toast.className = `toast ${tipo}`.trim();
    clearTimeout(mostrarToast.temporizador);
    mostrarToast.temporizador = setTimeout(() => toast.classList.add('hidden'), 4200);
}

async function api(ruta, { auth = true, ...opciones } = {}) {
    const headers = { ...(opciones.headers || {}) };
    if (auth) {
        headers.Authorization = `Bearer ${state.token}`;
    }
    if (opciones.body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    const respuesta = await fetch(ruta, { ...opciones, headers });
    const texto = await respuesta.text();
    let cuerpo = null;

    if (texto) {
        try {
            cuerpo = JSON.parse(texto);
        } catch {
            cuerpo = texto;
        }
    }

    return { status: respuesta.status, ok: respuesta.ok, body: cuerpo };
}

function claseEstado(status) {
    if (status >= 200 && status < 300) return 'ok';
    if (status === 401) return 'error';
    if (status === 403) return 'warn';
    if (status >= 400) return 'warn';
    return '';
}

function mostrarLogin(mensaje = '') {
    $('#app-view').classList.add('hidden');
    $('#login-view').classList.remove('hidden');
    const error = $('#login-error');
    if (mensaje) {
        error.textContent = mensaje;
        error.classList.remove('hidden');
    } else {
        error.classList.add('hidden');
    }
}

function mostrarApp() {
    $('#login-view').classList.add('hidden');
    $('#app-view').classList.remove('hidden');
}

function actualizarEnlacesLogin() {
    const rol = $('#login-role').value;
    $('#login-github').href = `/auth/github?rol=${encodeURIComponent(rol)}`;
    $('#login-google').href = `/auth/google?rol=${encodeURIComponent(rol)}`;
}

function limpiarUrl() {
    if (window.location.search) {
        window.history.replaceState({}, document.title, window.location.pathname);
    }
}

function cerrarSesion(mensaje = '') {
    localStorage.removeItem('shield_token');
    sessionStorage.removeItem('shield_demo');
    state.token = null;
    state.perfil = null;
    state.demo = false;
    state.personajes = [];
    state.misiones = [];
    state.artefactos = [];
    state.seleccion.heroes.clear();
    state.seleccion.artefactos.clear();
    state.misionDestino = null;
    mostrarLogin(mensaje);
}

function decodificarJwt(token) {
    const partes = token.split('.');
    if (partes.length !== 3) return null;

    const decodificar = segmento => {
        const base64 = segmento.replace(/-/g, '+').replace(/_/g, '/');
        const relleno = '='.repeat((4 - (base64.length % 4)) % 4);
        const bytes = Uint8Array.from(atob(base64 + relleno), caracter => caracter.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
    };

    try {
        return { header: decodificar(partes[0]), payload: decodificar(partes[1]) };
    } catch {
        return null;
    }
}

function renderPerfil() {
    const perfil = state.perfil || {};
    $('#user-name').textContent = `${perfil.usuario || 'Operador'} · ${perfil.proveedor || 'local'}`;
    $('#user-role').textContent = perfil.rol || 'agente';
    $('#demo-banner').classList.toggle('hidden', !state.demo);
}

function renderStats() {
    $('#stat-heroes').textContent = state.personajes.length;
    $('#stat-misiones').textContent = state.misiones.length;
    $('#stat-artefactos').textContent = state.artefactos.length;
}

function renderHeroes() {
    const contenedor = $('#grid-heroes');
    if (!state.personajes.length) {
        contenedor.innerHTML = '<p class="muted">No hay héroes registrados.</p>';
        return;
    }

    contenedor.innerHTML = state.personajes.map(personaje => {
        const seleccionado = state.seleccion.heroes.has(personaje.id);
        return `
            <article class="card ${seleccionado ? 'selected' : ''}">
                <div class="card-head">
                    <div>
                        <span class="card-id">HERO-${pad(personaje.id)}</span>
                        <p class="card-title">${esc(personaje.alias)}</p>
                        <p class="card-subtitle">${esc(personaje.nombre)}</p>
                    </div>
                    <span class="tag">${personaje.vivo ? 'Activo' : 'Inactivo'}</span>
                </div>
                <div class="card-meta">
                    <span class="tag">${esc(personaje.equipo)}</span>
                    ${personaje.universo ? `<span class="tag">${esc(personaje.universo)}</span>` : ''}
                </div>
                <div>
                    <div class="meter"><span style="width: ${Number(personaje.nivelPoder)}%"></span></div>
                    <div class="card-footer">
                        <span class="power-label">Poder <strong>${personaje.nivelPoder}</strong></span>
                        <button class="card-btn" data-action="toggle-heroe" data-id="${personaje.id}" type="button">
                            ${seleccionado ? 'Quitar' : 'Seleccionar'}
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

function renderMisiones() {
    const contenedor = $('#grid-misiones');
    if (!state.misiones.length) {
        contenedor.innerHTML = '<p class="muted">No hay misiones registradas.</p>';
        return;
    }

    contenedor.innerHTML = state.misiones.map(mision => {
        const destino = state.misionDestino === mision.id;
        const riesgo = String(mision.nivelRiesgo).toLowerCase();
        return `
            <article class="card ${destino ? 'selected' : ''}">
                <div class="card-head">
                    <div>
                        <span class="card-id">MISION-${pad(mision.id)}</span>
                        <p class="card-title">${esc(mision.titulo)}</p>
                        <p class="card-subtitle">${esc(mision.universo)}</p>
                    </div>
                    <span class="tag risk-${riesgo}">${esc(mision.nivelRiesgo)}</span>
                </div>
                <div class="card-meta">
                    <span class="tag state">${esc(mision.estado)}</span>
                    <span class="tag">${mision.heroesAsignados.length} héroes</span>
                    <span class="tag">${mision.artefactosAsignados.length} artefactos</span>
                </div>
                <div class="card-footer">
                    <span class="power-label">Destino de despliegue</span>
                    <button class="card-btn ${destino ? 'target' : ''}" data-action="fijar-mision" data-id="${mision.id}" type="button">
                        ${destino ? 'Seleccionada' : 'Fijar destino'}
                    </button>
                </div>
            </article>
        `;
    }).join('');
}

function renderArtefactos() {
    const contenedor = $('#grid-artefactos');
    if (!state.artefactos.length) {
        contenedor.innerHTML = '<p class="muted">No hay artefactos registrados.</p>';
        return;
    }

    contenedor.innerHTML = state.artefactos.map(artefacto => {
        const seleccionado = state.seleccion.artefactos.has(artefacto.id);
        return `
            <article class="card ${seleccionado ? 'selected' : ''}">
                <div class="card-head">
                    <div>
                        <span class="card-id">ART-${pad(artefacto.id)}</span>
                        <p class="card-title">${esc(artefacto.nombre)}</p>
                        <p class="card-subtitle">${esc(artefacto.origen)}</p>
                    </div>
                    <span class="tag">${artefacto.disponible ? 'Disponible' : 'Resguardado'}</span>
                </div>
                <div class="card-meta">
                    <span class="tag">Portador: ${artefacto.portadorId === null ? 'sin asignar' : `#${artefacto.portadorId}`}</span>
                </div>
                <div>
                    <div class="meter"><span style="width: ${Number(artefacto.nivelAmenaza)}%"></span></div>
                    <div class="card-footer">
                        <span class="power-label">Amenaza <strong>${artefacto.nivelAmenaza}</strong></span>
                        <button class="card-btn" data-action="toggle-artefacto" data-id="${artefacto.id}" type="button">
                            ${seleccionado ? 'Quitar' : 'Seleccionar'}
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

function renderPanel() {
    const mision = state.misiones.find(m => m.id === state.misionDestino);
    $('#target-mission').textContent = mision ? `#${pad(mision.id)} · ${mision.titulo}` : 'Sin misión seleccionada';

    const heroes = state.personajes.filter(p => state.seleccion.heroes.has(p.id));
    const artefactos = state.artefactos.filter(a => state.seleccion.artefactos.has(a.id));

    $('#selected-heroes').innerHTML = heroes.length
        ? heroes.map(p => `<span class="chip">${esc(p.alias)}</span>`).join('')
        : '<span class="muted">Ninguno</span>';
    $('#selected-artefactos').innerHTML = artefactos.length
        ? artefactos.map(a => `<span class="chip">${esc(a.nombre)}</span>`).join('')
        : '<span class="muted">Ninguno</span>';

    $('#count-heroes').textContent = heroes.length;
    $('#count-artefactos').textContent = artefactos.length;
    const total = heroes.length + artefactos.length;
    $('#total-seleccion').textContent = total;
    $('#confirmar-despliegue').disabled = !mision || total === 0;
}

function renderJwt() {
    if (!state.token) {
        $('#jwt-header').textContent = '{}';
        $('#jwt-payload').textContent = '{}';
        $('#jwt-exp').textContent = '';
        $('#jwt-raw').textContent = '';
        return;
    }

    const decodificado = decodificarJwt(state.token);
    if (!decodificado) {
        $('#jwt-header').textContent = 'Token no decodificable';
        $('#jwt-payload').textContent = '';
        $('#jwt-exp').textContent = '';
        $('#jwt-raw').textContent = state.token;
        return;
    }

    $('#jwt-header').textContent = JSON.stringify(decodificado.header, null, 2);
    $('#jwt-payload').textContent = JSON.stringify(decodificado.payload, null, 2);
    $('#jwt-raw').textContent = state.token;

    if (decodificado.payload.exp) {
        const fecha = new Date(decodificado.payload.exp * 1000);
        const minutos = Math.max(0, Math.round((fecha.getTime() - Date.now()) / 60000));
        $('#jwt-exp').textContent = `Expira: ${fecha.toLocaleString('es-MX')} · ${minutos} min restantes`;
    } else {
        $('#jwt-exp').textContent = 'El token no incluye expiración.';
    }
}

function renderTodo() {
    renderPerfil();
    renderStats();
    renderHeroes();
    renderMisiones();
    renderArtefactos();
    renderPanel();
    renderJwt();
}

async function cargarDatos() {
    const [personajes, misiones, artefactos] = await Promise.all([
        api('/api/personajes'),
        api('/api/misiones'),
        api('/api/artefactos')
    ]);

    if ([personajes, misiones, artefactos].some(respuesta => respuesta.status === 401)) {
        cerrarSesion('La sesión expiró. Inicia sesión de nuevo.');
        return false;
    }

    if (!personajes.ok || !misiones.ok || !artefactos.ok) {
        mostrarToast('No se pudieron cargar todos los recursos del multiverso.', 'error');
    }

    state.personajes = personajes.body?.data || [];
    state.misiones = misiones.body?.data || [];
    state.artefactos = artefactos.body?.data || [];
    return true;
}

function mostrarDiagnostico(status, peticion, cuerpo) {
    const pill = $('#diag-status');
    pill.textContent = String(status);
    pill.className = `status-pill ${claseEstado(status)}`;
    $('#diag-request').textContent = peticion;
    $('#diag-body').textContent = JSON.stringify(cuerpo, null, 2);
}

async function probarSinToken() {
    const { status, body } = await api('/api/personajes', { auth: false });
    mostrarDiagnostico(status, 'GET /api/personajes · sin Authorization', body);
}

async function probarTokenAlterado() {
    if (!state.token) {
        mostrarToast('No hay un token activo para alterar.', 'error');
        return;
    }

    const partes = state.token.split('.');
    if (partes.length !== 3) {
        mostrarToast('El token activo no tiene el formato esperado.', 'error');
        return;
    }

    const firma = partes[2];
    partes[2] = firma.slice(0, -2) + (firma.endsWith('aa') ? 'bb' : 'aa');
    const alterado = partes.join('.');

    const { status, body } = await api('/auth/perfil', {
        auth: false,
        headers: { Authorization: `Bearer ${alterado}` }
    });
    mostrarDiagnostico(status, 'GET /auth/perfil · firma alterada', body);
}

async function probarOperacionProtegida() {
    const mision = state.misiones[0];
    const heroe = state.personajes[0];

    if (!mision || !heroe) {
        mostrarToast('No hay datos suficientes para ejecutar la prueba.', 'error');
        return;
    }

    const { status, body } = await api(`/api/misiones/${mision.id}/asignar`, {
        method: 'POST',
        body: JSON.stringify({ heroes: [heroe.id] })
    });
    mostrarDiagnostico(
        status,
        `POST /api/misiones/${mision.id}/asignar · rol ${state.perfil?.rol || 'desconocido'}`,
        body
    );
}

async function confirmarDespliegue() {
    const mision = state.misiones.find(m => m.id === state.misionDestino);
    const heroes = [...state.seleccion.heroes];
    const artefactos = [...state.seleccion.artefactos];

    if (!mision || (heroes.length === 0 && artefactos.length === 0)) {
        return;
    }

    const boton = $('#confirmar-despliegue');
    boton.disabled = true;
    boton.textContent = 'Enviando...';

    try {
        const { status, body } = await api(`/api/misiones/${mision.id}/asignar`, {
            method: 'POST',
            body: JSON.stringify({ heroes, artefactos })
        });

        const resultado = $('#deploy-result');
        const pill = $('#deploy-status');
        resultado.classList.remove('hidden');
        pill.textContent = String(status);
        pill.className = `status-pill ${claseEstado(status)}`;
        $('#deploy-body').textContent = JSON.stringify(body, null, 2);

        if (status === 200) {
            mostrarToast('Despliegue confirmado por el servidor.');
            state.seleccion.heroes.clear();
            state.seleccion.artefactos.clear();
            await cargarDatos();
            renderTodo();
        } else if (status === 403) {
            mostrarToast('El rol agente no puede confirmar despliegues.', 'error');
        } else {
            mostrarToast('El servidor rechazó el despliegue.', 'error');
        }
    } catch {
        mostrarToast('No se pudo contactar al servidor.', 'error');
    } finally {
        boton.textContent = 'Confirmar Despliegue';
        renderPanel();
    }
}

async function iniciar() {
    const parametros = new URLSearchParams(window.location.search);
    const tokenUrl = parametros.get('token');
    const demoUrl = parametros.get('demo') === '1';
    const errorUrl = parametros.get('error');

    if (tokenUrl) {
        localStorage.setItem('shield_token', tokenUrl);
        if (demoUrl) {
            sessionStorage.setItem('shield_demo', '1');
        }
        limpiarUrl();
    } else if (errorUrl) {
        limpiarUrl();
        mostrarLogin(`No se pudo completar el inicio de sesión: ${errorUrl}`);
        return;
    }

    state.demo = sessionStorage.getItem('shield_demo') === '1';
    state.token = localStorage.getItem('shield_token');

    if (!state.token) {
        mostrarLogin();
        return;
    }

    const { status, body } = await api('/auth/perfil');
    if (status !== 200) {
        cerrarSesion('La sesión no es válida. Inicia sesión de nuevo.');
        return;
    }

    state.perfil = body.data;
    mostrarApp();
    renderPerfil();

    const cargado = await cargarDatos();
    if (cargado) {
        renderTodo();
    }
}

function configurarEventos() {
    $('#login-role').addEventListener('change', actualizarEnlacesLogin);
    $('#logout').addEventListener('click', () => cerrarSesion());
    $('#confirmar-despliegue').addEventListener('click', confirmarDespliegue);
    $('#test-sin-token').addEventListener('click', probarSinToken);
    $('#test-token-alterado').addEventListener('click', probarTokenAlterado);
    $('#test-operacion').addEventListener('click', probarOperacionProtegida);

    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.add('hidden'));
            $(`#tab-${tab.dataset.tab}`).classList.remove('hidden');
        });
    });

    $('.content').addEventListener('click', evento => {
        const boton = evento.target.closest('[data-action]');
        if (!boton) return;

        const id = Number(boton.dataset.id);
        if (boton.dataset.action === 'toggle-heroe') {
            if (state.seleccion.heroes.has(id)) {
                state.seleccion.heroes.delete(id);
            } else {
                state.seleccion.heroes.add(id);
            }
            renderHeroes();
        }
        if (boton.dataset.action === 'toggle-artefacto') {
            if (state.seleccion.artefactos.has(id)) {
                state.seleccion.artefactos.delete(id);
            } else {
                state.seleccion.artefactos.add(id);
            }
            renderArtefactos();
        }
        if (boton.dataset.action === 'fijar-mision') {
            state.misionDestino = id;
            renderMisiones();
        }
        renderPanel();
    });
}

configurarEventos();
actualizarEnlacesLogin();
iniciar();
