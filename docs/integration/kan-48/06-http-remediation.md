# KAN-48 · Bloque A.2 · Correcciones HTTP y TLS

[Índice](index.md) · [Hallazgos del diagnóstico](04-findings.md) · [Validación](05-validation.md)

Revisión base ccee2cd62c5b915717b9b5275a0e09c86a17a103, rama yonier, WSL Arch Linux. El bloque A documenta el estado antes de estas correcciones.

| Hallazgo | Problema original | Estado posterior |
| --- | --- | --- |
| F-01 | Las rutas ignoraban los parámetros de consulta. | **Corregido** en las 20 rutas registradas. Una consulta no admitida de una solicitud autenticada cuando corresponde devuelve 400 VALIDATION_ERROR. |
| F-06 | El parser admitía charsets adicionales y las escrituras nuevas podían quedar fuera del control de medio, compresión y tamaño. | **Parcial.** Las rutas JSON actuales se ajustaron a UTF-8 y se verificó su límite de 256 KiB. Quedan pendientes las rutas futuras, el límite especial de EP-05 y la paridad del proxy. |
| F-09 | El lint señalaba la copia con spread de las claves SSL, necesaria para evitar saltarlas al borrar. | **Corregido.** Se recorre una copia independiente de URLSearchParams. Lint queda en cero advertencias y cero errores. |

## Precedencia y semántica

El interceptor de configureHttp se aplica a los handlers de /api/v1 después de los guards. En las protegidas se valida primero la sesión. El rechazo por query es una validación genérica de entrada y no consulta ni revela el estado del recurso. Con solicitudes válidas, las comprobaciones de ámbito, rol y estado permanecen en los servicios y transacciones existentes. Los errores del parser conservan su precedencia. GET raíz queda fuera.

Logout mantiene su validación específica. Comprueba JWT y fila de sesión bajo bloqueo, valida query y ausencia de cuerpo, y luego revoca el sid si corresponde. Esto permite que un token aún vigente con sesión revocada repita un logout válido con 204 vacío. Con query recibe 400 y la fecha de revocación queda intacta. Con una fila ausente recibe 401. La excepción del interceptor está declarada en el handler.

La identificación de escrituras JSON se concentra en isJsonWrite. Se admite application/json sin charset explícito o con charset UTF-8, incluso entre comillas y con distinto uso de mayúsculas. Los charsets no admitidos, medios incorrectos y compresión no permitida devuelven 415 UNSUPPORTED_MEDIA_TYPE. El parser verifica los bytes de las escrituras JSON antes de decodificar. Bytes UTF-8 inválidos y JSON mal formado devuelven 400 VALIDATION_ERROR. Los cuerpos mayores que 256 KiB devuelven 413 BODY_TOO_LARGE. El middleware conserva la distinción de logout y las opciones CORS previas.

DatabaseService elimina todas las claves con prefijo ssl de la URL antes de entregarla al pool, incluidas claves consecutivas y repetidas. La CA configurada, rejectUnauthorized, los parámetros del pool y su ciclo de vida se conservan.

## Archivos y pruebas

| Archivo | Cambio |
| --- | --- |
| [http.ts](../../../backend/src/http.ts) | Clasificación de escrituras JSON, validación de medios y UTF-8, política de compresión y registro del interceptor. |
| [no-query.interceptor.ts](../../../backend/src/common/no-query.interceptor.ts) y [http-input.ts](../../../backend/src/common/http-input.ts) | Rechazo compartido de query y delegación explícita para logout. |
| [auth.controller.ts](../../../backend/src/auth/auth.controller.ts) y [session.service.ts](../../../backend/src/auth/session.service.ts) | Validación de logout bajo el mismo bloqueo y antes de revocar. |
| [database.service.ts](../../../backend/src/database/database.service.ts) | Copia estable de parámetros al limpiar la cadena de conexión. |
| [http-remediation.e2e-spec.ts](../../../backend/test/http-remediation.e2e-spec.ts) | 20 casos parametrizados por EP, 2 casos de raíz/autorización/logout y 10 de medios, UTF-8, compresión, JSON y tamaño. Las instantáneas del fixture verifican ausencia de cambios en cuentas, sesiones, registros de tablero y eventos para rechazos. |
| [database.service.spec.ts](../../../backend/src/database/database.service.spec.ts) | Una regresión con parámetros SSL consecutivos y repetidos, parámetro ajeno conservado y opciones del pool/TLS cotejadas. No abre una conexión. |

Pasaron **19 unitarios** (18 anteriores y 1 nuevo) y **80 HTTP e integración** (48 anteriores y 32 nuevos). El runner usó PostgreSQL 18.7 local aislado con TLS. TypeScript, build, lint y verificación de diff terminaron correctamente. [Comandos y resultados](05-validation.md#validación-del-bloque-a2)

## Integración posterior

- Las nuevas rutas bajo /api/v1 heredan el interceptor. Al integrar rutas con JSON, incorporar método y ruta en isJsonWrite y añadir casos de 400/413/415 y de ausencia de efectos. Conservar la distinción de rutas sin cuerpo.
- EP-05 requiere seleccionar un parser con límite de **3 MiB** exclusivamente para PATCH /usuarios/me, antes de que el parser general consuma la solicitud, y replicar el límite en el proxy. Mantener **256 KiB** para los demás cuerpos. Probar ambos umbrales por bytes y la validación de foto bajo el contrato.
- Revisar al integrar cortes externos los cambios compartidos en http.ts, http-input.ts y el arranque. Incorporar las rutas de cada corte dentro del pipeline corregido y ejecutar el conjunto aislado completo. El límite del proxy y las suites externas quedan pendientes de validación en su etapa autorizada.

**Preparación.** Apto para iniciar ST-04 y ST-05 con observaciones sobre las 18 rutas aún ausentes de esta rama y las obligaciones restantes de F-06. Esta entrega corresponde al bloque A.2.
