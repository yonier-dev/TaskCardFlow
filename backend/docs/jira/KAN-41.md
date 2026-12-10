# KAN-41 · BE-06 · Implementar gestión del perfil de usuario

**Estado técnico: COMPLETADA.** EP-04 a EP-06 se validaron con PostgreSQL
local aislado y TLS. [Contrato REST V2.1](../api-contract.md)

| Operación | Éxito | Regla |
| --- | --- | --- |
| EP-04 GET /api/v1/usuarios/me | 200 User | Identidad propia desde el bearer; sin cuerpo ni consulta. |
| EP-05 PATCH /api/v1/usuarios/me | 200 User | PATCH disperso de `name`, `email` y `photo`; `currentPassword` solo si cambia el correo. |
| EP-06 PATCH /api/v1/usuarios/me/password | 204 | Confirma `confirmPassword`, rota el hash y revoca todas las sesiones. |

## Reglas implementadas

- La proyección `User` conserva `id`, `name`, `email` y `photo`; nunca expone
  `password_hash`. `photo` es la Data URL canónica guardada en
  `usuarios.foto_perfil` o `null`.
- La omisión de un campo conserva su valor. `photo: null` elimina la foto.
  `name` y `email` no aceptan `null`. Un cuerpo vacío, una propiedad
  desconocida o un tipo incorrecto devuelven 400 `VALIDATION_ERROR`.
- `currentPassword` es obligatorio cuando el correo normalizado cambia y se
  rechaza cuando el correo no cambia. Una credencial incorrecta devuelve 403
  `CURRENT_PASSWORD_INVALID` sin revocar la sesión. Un correo ya registrado
  devuelve 409 `EMAIL_DUPLICATE`.
- Cambiar el correo revoca todas las demás sesiones en el mismo commit y
  conserva la sesión usada. Cambiar nombre o foto no invalida sesiones.
- Cambiar la contraseña verifica la credencial actual, calcula el hash nuevo y
  revoca todas las sesiones, incluida la usada, en una sola transacción. El
  éxito responde 204 sin cuerpo.
- La reautenticación consume el limitador de 10 intentos por minuto y IP y 5
  por minuto y cuenta, con 429 y `Retry-After`.

## Foto y límites HTTP

`photo` solo admite Data URLs propias `image/jpeg`, `image/png` o `image/webp`,
base64 canónico y MIME coincidente con los bytes. Se rechazan SVG, URLs
remotas, animaciones y contenido truncado con 400. El límite es de 1 a
2 097 152 bytes decodificados, 4096 px por dimensión y 16 777 216 píxeles.

EP-05 acepta hasta 3 MiB de JSON; el resto de cuerpos de la API conserva
256 KiB. Los cuerpos comprimidos devuelven 415. El exceso de tamaño devuelve
413 `BODY_TOO_LARGE` antes de validar o decodificar la imagen. La
representación canónica se comprueba antes de escribir y se conserva en la
columna existente.

## Persistencia y concurrencia

[UsersModule](../../src/users/users.module.ts) importa AuthModule y
DatabaseModule. [UsersRepository](../../src/users/users.repository.ts) usa
SQL parametrizado sobre el pool o el cliente de transacción.
[UsersService](../../src/users/users.service.ts) reutiliza `AuthGuard`,
`CurrentAuth`, `PasswordService`, `AuthRateLimiter` y
`SessionService.transaction`/`revokeForUser`.

El orden es: verificar o derivar fuera del lock, abrir transacción, bloquear
la cuenta con `FOR NO KEY UPDATE`, comparar correo/hash con la referencia
leída y después bloquear la sesión actual con `FOR UPDATE` mediante
`assertActive`. Las revocaciones bloquean las sesiones en orden UUID dentro
del mismo commit. Una credencial que cambió entre la verificación y el lock
se rechaza sin escribir.

## Pruebas y aceptación

| Evidencia | Cobertura |
| --- | --- |
| A04/A07 | Perfil exacto, 401 sin sesión o con sesión revocada, cuerpo y consulta rechazados. |
| A07 | PATCH disperso, omisión frente a `photo: null`, nombre recortado, foto canónica y revocación selectiva al cambiar correo. |
| A07 | 400 por DTO, confirmación distinta y credencial sobrante; 403 sin revocar sesión; 409 por correo duplicado. |
| A07 | Cambio de contraseña 204 sin cuerpo, revocación de todas las sesiones, login anterior rechazado y login nuevo aceptado. |
| Sección 3 | 3 MiB solo en EP-05, 256 KiB en el resto, 415 sin compresión, 413 por tamaño y 400 por formato o MIME falsos. |
| Sección 6 | Carrera entre verificación de credencial y bloqueo de cuenta, con rechazo y sin escritura parcial. |

Ejecutar `bash backend/test/run-auth-local.sh` desde la raíz en Linux, macOS o
WSL. La [suite HTTP](../../test/users.e2e-spec.ts) usa datos propios y el
[runner](../../test/run-auth-local.sh) aprovisiona PostgreSQL temporal, TLS y
el esquema. Los [unitarios](../../src/users/users.spec.ts) cubren los tres
formatos válidos, base64 canónico, animación, truncamiento, dimensiones,
límites y DTO. En Windows nativo la suite se ejecutó sobre un clúster
PostgreSQL 17.9 temporal equivalente con TLS y `kan38_isolated`.

Resultado final: 40 pruebas unitarias y 130 HTTP/integración aprobadas,
incluidas 9 unitarias y 8 HTTP nuevas. TypeScript, build NestJS, lint y
`git diff --check` finalizan correctamente.

## Limitaciones y pendientes

- El validador de PNG descomprime los `IDAT` y comprueba su longitud; los
  validadores de JPEG y WebP verifican marcadores, segmentos, MIME,
  dimensiones y límites, pero no decodifican por completo el flujo de
  entropía. Un bitstream corrupto dentro del escaneo podría superar la
  comprobación estructural. Para una garantía de decodificación total se
  requiere autorizar una dependencia nativa como `sharp`.
- El límite de 3 MiB debe replicarse en el proxy de despliegue; no es
  verificable desde la suite local.
- La conexión Angular del campo condicional `currentPassword`, la revocación
  local y la redirección tras 204 corresponden a KAN-48.
- El [inventario de integración](../integration/kan-48/01-rest-inventory.md)
  conserva el estado anterior a esta implementación hasta que KAN-48 lo
  actualice.

[Contrato](../api-contract.md) · [Arquitectura](../technical/architecture.md#perfil-de-usuario) ·
[Aceptación](../testing/acceptance.md#verificación-de-kan-41)
