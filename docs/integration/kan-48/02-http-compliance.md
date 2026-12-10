# ST-02 · Conformidad HTTP y configuración

[Índice](index.md) · [Contrato V2.1, §§2–3 y 6](../../api/rest-v2.1.md) · [Resultados](05-validation.md)

## Estado posterior al bloque A.2

F-01 se corrigió en las 20 rutas presentes y F-09 se cerró con lint sin advertencias. F-06 queda parcial: se verificaron UTF-8, ApiError y 256 KiB para las escrituras JSON actuales; siguen pendientes las rutas futuras y el límite especial de EP-05 en API y proxy. [Correcciones y evidencia](06-http-remediation.md)

## Diagnóstico histórico del bloque A

Evaluación sobre HEAD. «Código» indica inspección estática. «Ejecución» indica evidencia de la suite local aprobada sobre las rutas presentes. El estado de cada control incluye el alcance indicado en su fila.

| Control | Estado | Código | Ejecución o límite |
| --- | --- | --- | --- |
| Prefijo | Conforme | configureHttp registra /api/v1 con excepción GET raíz. | Solicitudes de dominio usan el prefijo; smoke y suite de identidad prueban GET raíz. |
| CORS | Conforme | Origen único por CORS_ORIGIN, default http://localhost:4200; métodos GET, POST, PATCH, PUT, DELETE y OPTIONS; permite Authorization, Content-Type e If-Match y expone Retry-After. | Preflight POST desde origen local aprobado; otros métodos/orígenes y proxy por inspección o pendientes de entorno. |
| Authorization Bearer | Conforme | TokenService fija HS256, issuer, audience, duración, firma y UUID; AuthGuard revalida sid/sub en sesión. Logout usa TokenService y SessionService para admitir revocación idempotente. | Identidad comprueba tokens inválidos y sesiones inactivas; tableros comprueba sesión revocada. |
| Content-Type y Content-Encoding | Parcial | Validación de JSON e identity mediante regex de rutas existentes con excepción de logout para cuerpo vacío; parser sin inflate. El body-parser instalado acepta charsets con prefijo utf- y el middleware no restringe a UTF-8. El alta de rutas con cuerpo exige revisar el middleware. | 415 en suites de identidad, tableros, miembros, listas y tarjetas; faltan casos de charset y por ruta futura. F-06. |
| If-Match | Pendiente | CORS permite la cabecera y se proyecta selectorsVersion. EP-25 no se registra en HEAD. | Sin verificación de 400/412/428 en HEAD. F-05. |
| Cache-Control | Conforme | Middleware y filtro de errores fijan no-store en /api/v1. | Verificación por código; no se acredita una matriz de cabeceras de éxito/error/proxy. |
| Límite de cuerpos HTTP | Parcial | 256 KiB JSON. EP-05 requiere límite diferenciado de 3 MiB y paridad en proxy. | 413 comprobado en registro y tableros; EP-05 y proxy pendientes. F-02, F-06, F-08. |
| UUID, tipos y cuerpo | Conforme | DTO por módulo, parseUuid/parseBoardId y requireNoBody. Guard antes del controlador, con errores del parser antes del guard cuando corresponde. PATCH disperso estricto y booleanos sin coerción. | Casos de UUID/cuerpo/tipos en suites de dominio; lecturas y operaciones sin cuerpo cubiertas por controles del controlador. |
| Query params | No conforme | Ni configureHttp ni los controladores o parseadores rechazan query params. | Inspección estática. Sin caso negativo dedicado en la suite actual. F-01. |
| Campos adicionales | Conforme | Parseadores con listas de claves y validación de forma; rechazan campos extra y PATCH vacío donde aplica. | Unitarios y casos HTTP de identidad y dominio. |
| Status de éxito y Location | Conforme | 201 por POST de alta; EP-02 fuerza 200 y EP-21 fija Location hacia EP-20. Sin Location sintético. | Registro/login y altas verificadas; suite de tarjetas comprueba Location. |
| ApiError | Conforme | code y message obligatorios y field opcional; errores genéricos para estado interno y dependencia. | Suites verifican casos 400/401/403/404/409/413/415/429/500/503. Los específicos de rutas ausentes siguen pendientes. |
| 204 sin cuerpo | Conforme | EP-03/15/23 devuelven void con HttpCode(204). | Cierre idempotente y retiros; comprobaciones explícitas de cuerpo vacío en las suites respectivas. EP-06/28/31/35 pendientes. |
| Excepciones y transacciones | Conforme | AuthHttpFilter traduce errores de parser, dominio, excepciones de BD transitorias y errores inesperados. BoardTransactions controla rollback y commit incierto. | Unitarios de reintento y commit incierto; 503 por timeout de sesión y rollback/500 por fallos inducidos de integridad/evento. |
| Expiración y revocación | Parcial | TTL 3600, JWT y fila vigentes, logout revoca solo sid y respeta locks. revokeForUser existe; EP-05/06 carecen de consumidor. | Expiración, revocación y carrera escritura/logout ejecutadas. Rotación de correo/clave pendiente. F-02. |
| Variables de entorno | Parcial | ConfigModule desactiva lectura de archivo en test; arranque exige DATABASE_URL y JWT_SECRET válido, lee CA y configura PORT/CORS_ORIGIN. | Fixture suministra configuración explícita; falta demostrar los valores efectivos y la configuración del proxy desplegado. F-08. |
| Protección de credenciales | Conforme | Valores en entorno; archivo real ignorado; se versiona plantilla. Hash scrypt y serialización explícita sin hash ni campos internos. | Suite verifica hash y ausencia de campos internos. Entropía real, rotación y procedimiento de almacenamiento remoto quedan fuera de la evidencia local. |
| Pool y TLS | Parcial | CA, rejectUnauthorized, limpieza de opciones ssl, max 3, idle 30 s, conexión 10 s, SELECT 1 y cierre. | TLS local positivo. Session Pooler remoto, prueba negativa de CA/hostname y grants efectivos no se acreditan aquí. F-08, F-09. |
| HTTPS externo y proxy | Pendiente | Nest inicia HTTP; la terminación HTTPS y sus límites corresponden al despliegue. El limitador actual identifica IP por socket e ignora X-Forwarded-For. | Se comprobó que X-Forwarded-For arbitrario no evita el 429 local. Identificación de cliente detrás de proxy, TLS externo y paridad de límites pendientes. F-08. |

**Balance.** 11 conformes, 5 parciales, 1 no conforme y 2 pendientes. El perfil y las nuevas escrituras requieren pruebas por ruta para medio, tamaño y query params. Se distingue el control de TLS hacia PostgreSQL de la terminación HTTPS para Angular.

[Código HTTP](../../../backend/src/http.ts) · [Filtro](../../../backend/src/auth/auth-http.ts) · [Sesiones](../../../backend/src/auth/session.service.ts) · [Pool](../../../backend/src/database/database.service.ts)
