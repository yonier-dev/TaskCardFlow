# KAN-33 · ST-01 · Infraestructura HTTP y autenticación REST

**Resultado: ST-01 implementada y verificada.** Base de trabajo `yonier@39ac1bf`, con el [diseño de KAN-48](../../../../backend/docs/integration/kan-48/09-angular-integration-readiness.md) publicado. El [contrato V2.1](../../../../backend/docs/api-contract.md) rige las siguientes operaciones.

| Operación | Protocolo y efecto |
| --- | --- |
| EP-01 · POST /api/v1/auth/registro | JSON con nombre, correo y contraseña. 201 User confirma el alta y dirige a login. 409 EMAIL_DUPLICATE se vincula al correo. |
| EP-02 · POST /api/v1/auth/login | JSON con correo y contraseña. 200 Login válido establece identidad y credencial con vigencia de 3600 s. 401 INVALID_CREDENTIALS queda en el formulario. |
| EP-03 · POST /api/v1/auth/logout | Bearer capturado y solicitud sin cuerpo. El acceso local se limpia al iniciar la operación. 204 se trata sin parsear JSON. Un fallo o timeout indica revocación sin confirmar y descarta la credencial. |

## Implementación

- [Configuración y proveedores](../../../src/app/app.config.ts) conservan HttpClient y asignan al formulario el servicio Demo o REST. [API base](../../../src/app/core/http/api-url.ts), [clasificador de errores](../../../src/app/core/http/api-error.ts) e [interceptor](../../../src/app/core/http/auth.interceptor.ts) son reutilizables.
- [Cliente de autenticación](../../../src/app/core/auth/auth-http.ts) separa solicitudes, respuestas y [adaptadores de DTO](../../../src/app/core/auth/auth.dto.ts) de los [modelos de vista](../../../src/app/core/auth/auth.models.ts). La proyección de usuario se valida antes de actualizar la identidad. Se conserva el formulario Angular con foco, estados de envío, mensajes y bloqueo de activaciones repetidas. 429 respeta Retry-After válido en segundos. Los mensajes usan textos locales y campos reconocidos.
- [Sesión](../../../src/app/core/auth/session.ts) mantiene identidad, credencial y expiración en memoria. Un temporizador y la recuperación de foco comprueban el vencimiento. La instancia nueva tras recargar empieza vacía. Las generaciones aíslan credenciales y 401 tardíos. El contador de intentos y el aborto de la petición impiden que un login antiguo o cerrado reactive la sesión. El cierre local no espera a la red y la confirmación se aplica solo a la generación que la inició.
- El interceptor exige contexto protegido, origen exacto y prefijo por segmento. Las peticiones públicas, archivos estáticos y terceros quedan sin Bearer. Las peticiones API usan Fetch con credenciales de navegador omitidas y redirecciones deshabilitadas. Un 401 protegido solo invalida la credencial que originó la solicitud. Los 403 conservan sesión.
- En REST, [las rutas](../../../src/app/app.routes.ts) presentan la [cuenta autenticada](../../../src/app/features/auth/rest-account.ts) en /boards. Los guards impiden resolver un tablero con datos simulados. EP-04 a EP-06 y la integración de tableros quedan pendientes. El modo Demo mantiene el flujo de tableros y Kanban con sus proveedores existentes.

## Configuración y reversión

| Modo | Comando desde frontend | API |
| --- | --- | --- |
| Demo, predeterminado | `npm start` o `npm run build` | Sin API. Conserva el recorrido completo de demostración. |
| REST local | `npm start -- --configuration rest-local --host localhost` | http://localhost:3000/api/v1. El origen Angular es http://localhost:4200. |
| REST para despliegue | `npm run build -- --configuration production,rest` | /api/v1 en el mismo origen público. Configurar proxy hacia NestJS y servir por HTTPS. |

Cuando se requiera un origen API distinto, configurar la URL HTTPS exacta en la [configuración REST](../../../src/app/core/auth/environment.rest.ts) y permitir el origen Angular exacto en `CORS_ORIGIN`. El proxy debe resolver las rutas directamente, conservar el prefijo público y evitar redirecciones entre orígenes, cambios de esquema o puerto y páginas de login intermedias. Conservar Fetch para aplicar `redirect: 'error'`. La política de errores del usuario cubre solicitudes bloqueadas y respuestas inesperadas. Para revertir el corte, volver a servir el build Demo. Una carga nueva reinicia sesión y no cambia registros persistidos.

## Pruebas ejecutadas

| Comprobación | Resultado |
| --- | --- |
| Auditoría existente · `node tests/audit/run.mjs --coverage` | 19 aprobadas, 0 fallidas. |
| [Suite REST](../../../tests/audit/rest-auth.test.ts) · `node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/rest-auth.test.ts` | 12 aprobadas, 0 fallidas. DTO y URL, restricciones de origen, registro y login, errores, logout y red, expiración, guards y generaciones, cancelación y envío duplicado. |
| TypeScript · `./node_modules/.bin/tsc --noEmit -p tsconfig.app.json` | Correcto. |
| Build y arranque | Builds Demo y REST de producción correctos. La configuración rest-local compiló y sirvió Angular en el recorrido de navegador. |
| Edge headless, Angular y NestJS con PostgreSQL aislado | CORS real. Registro 201, repetición 409, login inválido 401, login válido 200, logout 204 y nuevo login 200. Se verificaron identidad real, pantalla limitada, Bearer solo en logout, almacenamiento web y cookies vacíos, y retorno a login tras recargar la ruta protegida. |
| Preflight de logout | OPTIONS 204, origen exacto http://localhost:4200, Authorization, Content-Type e If-Match permitidos y Retry-After expuesto. |
| Revisión del diff | Referencias relativas y git diff --check comprobados. |

## Reproducción del recorrido

1. Compilar el backend con `npm run build` desde `backend/`, usando las dependencias existentes. Desde la raíz, ejecutar `bash frontend/tests/integration/run-auth-rest-local.sh`. El [fixture](../../../tests/integration/run-auth-rest-local.sh) crea un clúster temporal, verifica el directorio por socket antes de escribir, carga el esquema en `kan33_isolated` y arranca NestJS con TLS hacia PostgreSQL y un entorno independiente de archivos .env. PostgreSQL y NestJS escuchan solo en loopback. Requiere PostgreSQL, Node y OpenSSL disponibles.
2. Esperar el mensaje del fixture y comprobar `curl -fsS http://localhost:3000/__kan33_fixture`. Debe devolver `{"fixture":"kan33-local","database":"kan33_isolated"}`. Comprobar también el origen de CORS mediante OPTIONS a EP-03 con encabezados Origin, Access-Control-Request-Method y Access-Control-Request-Headers. Ejecutar escrituras solo tras comprobar el marcador.
3. En otra terminal, arrancar Angular en REST local. Abrir `http://localhost:4200/register`, registrar un correo ficticio único, repetir el alta, probar contraseña incorrecta y luego la válida. Comprobar que /boards muestra la cuenta y la indicación de tablero pendiente.
4. Ejecutar **Salir**, verificar el 204 y la confirmación. Volver a ingresar, recargar /boards y comprobar que el guard vuelve a /login. En herramientas de desarrollo, verificar que solo logout lleva Bearer y que el almacenamiento no contiene credenciales. Detener ambos procesos con Ctrl+C. El fixture elimina su instancia temporal.

La expiración, los errores de red y la protección de generaciones se verificaron con respuestas controladas. El recorrido de navegador utilizó el backend local existente. El entorno desplegado requiere comprobación propia de HTTPS, proxy y origen efectivo. La colección Postman conserva su fixture y condiciones de aislamiento.
