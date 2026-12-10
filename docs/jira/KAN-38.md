# KAN-38 · BE-03 · Implementar autenticación y usuarios

**Estado técnico: COMPLETADA.** EP-01 a EP-03 están implementados y validados
en PostgreSQL 18.7 local. El estado oficial se gestiona por separado.
[Contrato REST V2.1](../api/rest-v2.1.md) · [Entorno local](../../README.md#ejecución-con-dos-terminales)

| Endpoint | Éxito | Errores específicos |
| --- | --- | --- |
| EP-01 POST /api/v1/auth/registro | 201 User | 409 EMAIL_DUPLICATE |
| EP-02 POST /api/v1/auth/login | 200 Login | 401 INVALID_CREDENTIALS |
| EP-03 POST /api/v1/auth/logout | 204 sin cuerpo | 401 UNAUTHENTICATED |

Se aplican los errores comunes del contrato. Registro y login reciben JSON
estricto de hasta 256 KiB y el límite de intentos incluye Retry-After. El
registro devuelve únicamente User. El login confirma la sesión en
PostgreSQL antes de firmar y devolver el JWT. Logout revoca el sid y admite
repetición con el JWT vigente de la misma sesión.

## Ejemplo HTTP

El correo y la contraseña son ficticios. Sustituir TOKEN_DE_LOGIN por el
accessToken recibido únicamente en un cliente de prueba.

~~~http
POST /api/v1/auth/registro HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{"name":"Ana Demo","email":"ana@example.org","password":"EjemploSeguro123"}

POST /api/v1/auth/login HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{"email":"ana@example.org","password":"EjemploSeguro123"}

POST /api/v1/auth/logout HTTP/1.1
Host: localhost:3000
Authorization: Bearer TOKEN_DE_LOGIN
~~~

## Evidencia y dependencias

- TypeScript y build NestJS satisfactorios. Lint sin errores y con una
  advertencia previa en DatabaseService.
- Vitest unitario con 5 casos aprobados. Suite HTTP con 11 casos aprobados,
  incluyendo el GET raíz existente, sobre PostgreSQL 18.7 temporal con TLS.
- Validación de registro simultáneo, credenciales erróneas indistinguibles,
  cotejo bajo bloqueo, correspondencia JWT–sesión, revocación concurrente,
  caducidad, límites y rollback ante demora de bloqueo.
- Fixture ejecutado con el usuario inicial de la instancia temporal. La
  prueba local verifica el flujo de aplicación y TLS. Los grants efectivos
  del rol remoto se documentan en KAN-37.
- Reutilizar el guard, la verificación scrypt y la revocación transaccional
  para perfil en KAN-41. El frontend continúa con los mocks existentes.

[Pruebas HTTP](../../backend/test/auth.e2e-spec.ts) · [KAN-37](KAN-37.md) ·
[KAN-41](KAN-41.md) · [Arquitectura](../architecture/backend.md)
