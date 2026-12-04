# SecuMultiMarvel_API_RA

API REST del multiverso Marvel construida con Node.js y Express. El proyecto conserva el CRUD de personajes de la práctica anterior y agrega misiones, artefactos, autenticación OAuth 2.0 con GitHub y Google, tokens JWT y control de acceso por roles.

## Tecnologías

- Node.js 18 o superior
- Express 5
- JSON Web Tokens (`jsonwebtoken`)
- Variables de entorno con `dotenv`
- HTML, CSS y JavaScript sin frameworks para la interfaz

## Estructura del proyecto

```text
SecuMultiMarvel_API_RA/
├── app.js
├── controllers/
│   ├── artefactosController.js
│   ├── authController.js
│   ├── misionesController.js
│   └── personajesController.js
├── data/
│   └── db.js
├── middlewares/
│   └── authMiddleware.js
├── public/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── routes/
│   ├── artefactos.js
│   ├── auth.js
│   ├── misiones.js
│   └── personajes.js
├── tests/
│   └── check.js
├── utils/
│   └── http.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

Los datos viven en arreglos en memoria dentro de `data/db.js`. Al reiniciar el servidor se recuperan los registros iniciales.

## Instalación y ejecución

```bash
npm install
copy .env.example .env
npm start
```

El servidor queda disponible en `http://localhost:3000`. Para desarrollo con recarga automática se puede usar `npm run dev`.

## Variables de entorno

El archivo `.env` no se versiona. `.env.example` contiene la plantilla.

| Variable | Descripción |
| --- | --- |
| `PORT` | Puerto del servidor. Por defecto `3000`. |
| `SECRET_KEY` | Clave usada para firmar y verificar los JWT. Debe ser larga y aleatoria. |
| `GITHUB_CLIENT_ID` | Client ID de la OAuth App de GitHub. |
| `GITHUB_CLIENT_SECRET` | Client Secret de la OAuth App de GitHub. |
| `GITHUB_CALLBACK_URL` | URL de retorno de GitHub. Debe coincidir exactamente con la registrada. |
| `GOOGLE_CLIENT_ID` | Client ID de la aplicación de Google Cloud. |
| `GOOGLE_CLIENT_SECRET` | Client Secret de la aplicación de Google Cloud. |
| `GOOGLE_CALLBACK_URL` | URL de retorno de Google. Debe coincidir exactamente con la registrada. |
| `BASE_URL` | Origen público del servicio. Se usa para construir los callbacks si no se define una URL específica. |
| `ALLOW_DEMO_LOGIN` | Permite emitir un JWT local cuando no hay credenciales OAuth. Solo para desarrollo. |

## Configuración de OAuth

### GitHub

1. Entrar a GitHub, abrir `Settings > Developer settings > OAuth Apps > New OAuth App`.
2. Registrar la aplicación con estos valores:
   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/auth/github/callback`
3. Copiar el Client ID y el Client Secret en `GITHUB_CLIENT_ID` y `GITHUB_CLIENT_SECRET`.
4. Mantener `GITHUB_CALLBACK_URL=http://localhost:3000/auth/github/callback`.

GitHub solo admite una URL de callback por OAuth App. Si se abre la aplicación desde `http://127.0.0.1:3000`, hay que registrar esa variante o cambiar `GITHUB_CALLBACK_URL` para que coincida exactamente. La URL enviada al proveedor se toma de `GITHUB_CALLBACK_URL`; si está vacía, se construye con `BASE_URL`.

### Google

1. Entrar a Google Cloud Console y crear un proyecto.
2. Configurar la pantalla de consentimiento OAuth.
3. Crear credenciales de tipo `OAuth client ID` para aplicación web.
4. Registrar estos URIs:
   - Origen autorizado: `http://localhost:3000`
   - URI de redirección autorizado: `http://localhost:3000/auth/google/callback`
5. Copiar el Client ID y el Client Secret en `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.
6. Mantener `GOOGLE_CALLBACK_URL=http://localhost:3000/auth/google/callback`.

Google permite agregar varias URI de redirección, pero la que llega al servidor debe estar registrada. El endpoint `GET /auth/proveedores` devuelve la URL de callback que el servidor está usando y si cada proveedor tiene credenciales válidas. Es útil para comparar ese valor con el registrado en GitHub o Google Cloud Console antes de probar el inicio de sesión.

### Modo de demostración

Si `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GOOGLE_CLIENT_ID` o `GOOGLE_CLIENT_SECRET` están vacíos y `ALLOW_DEMO_LOGIN=true`, los endpoints `/auth/github` y `/auth/google` emiten un JWT local con el rol solicitado. Este modo permite probar la interfaz y los roles sin credenciales externas. En producción se debe configurar OAuth real y cambiar `ALLOW_DEMO_LOGIN` a `false`.

## Flujo de autenticación

1. El cliente entra a `GET /auth/github?rol=director` o `GET /auth/google?rol=agente`.
2. El servidor crea un `state` firmado con el rol solicitado y un nonce, y redirige al proveedor con la `redirect_uri` configurada.
3. El proveedor devuelve el código a `/auth/github/callback` o `/auth/google/callback`.
4. El servidor valida el `state`, intercambia el código por un access token y consulta el perfil.
5. Se firma un JWT con `SECRET_KEY`, expiración de una hora y el payload `{ id, usuario, proveedor, rol }`.
6. El token se entrega en la URL `/?token=<jwt>` o como JSON si el cliente envía `Accept: application/json`.

Roles disponibles:

- `agente`: consulta de personajes, misiones y artefactos.
- `director`: consulta y operaciones de escritura, modificación, eliminación y asignación.

## Endpoints

### Autenticación

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/auth/github` | Inicia el flujo OAuth con GitHub. Acepta `?rol=agente` o `?rol=director`. |
| GET | `/auth/github/callback` | Recibe la respuesta de GitHub y entrega el JWT. |
| GET | `/auth/google` | Inicia el flujo OAuth con Google. Acepta `?rol=agente` o `?rol=director`. |
| GET | `/auth/google/callback` | Recibe la respuesta de Google y entrega el JWT. |
| GET | `/auth/perfil` | Devuelve el payload del JWT. Requiere `Authorization: Bearer <token>`. |

### Personajes

| Método | Ruta | Rol | Descripción |
| --- | --- | --- | --- |
| GET | `/api/personajes` | agente | Lista con filtros `equipo`, `vivo` y ordenamiento `sort`/`order`. |
| GET | `/api/personajes/:id` | agente | Consulta un personaje. |
| GET | `/api/personajes/equipo/:nombreEquipo` | agente | Consulta por equipo con estadísticas. |
| POST | `/api/personajes` | director | Crea un personaje. |
| PUT | `/api/personajes/:id` | director | Reemplazo completo. |
| PATCH | `/api/personajes/:id` | director | Actualización parcial con lista blanca de campos. |
| DELETE | `/api/personajes/:id` | director | Elimina un personaje. |

Campos del personaje: `id`, `nombre`, `alias`, `equipo`, `universo`, `nivelPoder` (0 a 100) y `vivo`.

Campos válidos en `sort`: `nombre`, `alias`, `equipo`, `nivelPoder` y `vivo`. Valores válidos en `order`: `asc` y `desc`.

### Misiones

| Método | Ruta | Rol | Descripción |
| --- | --- | --- | --- |
| GET | `/api/misiones` | agente | Lista las misiones. |
| GET | `/api/misiones/:id` | agente | Consulta una misión. |
| POST | `/api/misiones` | director | Crea una misión. |
| PUT | `/api/misiones/:id` | director | Reemplazo completo. |
| PATCH | `/api/misiones/:id` | director | Actualización parcial. |
| DELETE | `/api/misiones/:id` | director | Elimina una misión. |
| POST | `/api/misiones/:id/asignar` | director | Asigna héroes y artefactos a una misión. |

Campos de la misión: `id`, `titulo`, `nivelRiesgo` (`Bajo`, `Medio`, `Alto`, `Omega`), `universo`, `estado` (`Pendiente`, `En curso`, `Completada`), `heroesAsignados` y `artefactosAsignados`.

El cuerpo de `/api/misiones/:id/asignar` usa `{ "heroes": [1, 2], "artefactos": [1] }`.

### Artefactos

| Método | Ruta | Rol | Descripción |
| --- | --- | --- | --- |
| GET | `/api/artefactos` | agente | Lista los artefactos. |
| GET | `/api/artefactos/:id` | agente | Consulta un artefacto. |
| POST | `/api/artefactos` | director | Crea un artefacto. |
| PUT | `/api/artefactos/:id` | director | Reemplazo completo. |
| PATCH | `/api/artefactos/:id` | director | Actualización parcial. |
| DELETE | `/api/artefactos/:id` | director | Elimina un artefacto. |

Campos del artefacto: `id`, `nombre`, `origen`, `nivelAmenaza` (0 a 100), `disponible` y `portadorId` (número o `null`).

## Códigos y mensajes de seguridad

| Situación | Código | Respuesta |
| --- | --- | --- |
| Falta el token o el formato no es `Bearer <token>` | 401 | `{ "ok": false, "error": "Acceso denegado: token no proporcionado" }` |
| Token inválido, alterado o expirado | 401 | `{ "ok": false, "error": "Token inválido o expirado" }` |
| Rol insuficiente | 403 | `{ "ok": false, "error": "Permisos insuficientes: se requiere rol director" }` |

## Interfaz web

La interfaz se sirve desde `public/` y permite:

- Iniciar sesión con GitHub o Google y elegir el rol de prueba.
- Consultar tarjetas de héroes, misiones y artefactos.
- Seleccionar héroes y artefactos, fijar una misión destino y confirmar el despliegue.
- Revisar el JWT activo con cabecera, payload y expiración.
- Ejecutar pruebas de seguridad para observar respuestas 401 y 403 en vivo.

## Pruebas

```bash
npm test
```

El script `tests/check.js` levanta la aplicación en un puerto temporal y verifica 55 casos: autenticación demo, roles, tokens alterados y expirados, CRUD de personajes, misiones y artefactos, filtros, ordenamiento, validaciones y códigos HTTP.

```bash
npm run test:oauth
```

El script `tests/oauth.test.js` verifica 14 casos del flujo OAuth con proveedores simulados: URL de autorización, callback exacto, scopes, state firmado, identidad y rol del JWT, rechazo de state cruzado y detección de credenciales de plantilla.
