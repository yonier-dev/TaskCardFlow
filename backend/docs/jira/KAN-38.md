# KAN-38 · BE-03 · Implementar autenticación y usuarios

## Objetivo y estado

Implementar autenticación y usuarios en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Contrato, mock de identidad y tabla usuarios existentes; sin rutas o JWT de dominio en NestJS.

**Evidencia.** AuthMock en [auth.mock.ts](../../../frontend/src/app/mocks/auth.mock.ts). AppModule sin autenticación; sesiones de M01 ya está desplegada. [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-01 a EP-03. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/auth/ con módulo, controller, service, guard y repositorio; registro en AppModule mediante PR coordinado. |
| DTO, servicios y controladores | User, Login, entradas EP-01/02, salida vacía EP-03. Compartir verificación de currentPassword y revocación con perfil. |
| PostgreSQL | usuarios y sesiones; correo, password_hash, id_usuario e identidad sid. |
| SQL parametrizado y transacciones | Buscar correo vía lower(correo)=$1. Serializar bajo FOR NO KEY UPDATE de usuarios, cotejar referencia tras scrypt y confirmar sesión antes de firmar. Logout autoriza reintento regulado. |
| Permisos y reglas | EP-01/02 públicos, EP-03 sesión. Claims, límites y códigos del contrato §3. |
| Errores y casos límite | 401 INVALID_CREDENTIALS en login, UNAUTHENTICATED en protegidas, 409 EMAIL_DUPLICATE, 429. Evitar enumeración por cuerpo/tiempo y no registrar bearer. |
| Dependencias de entrega | [KAN-36](../jira/KAN-36.md), [KAN-37](../jira/KAN-37.md) |

## Trabajo restante y procedimiento

Registro, login/logout, sesión persistente, guard, rate limit y hash.

Crear guard/DTO, implementar hash, persistir/revocar y exportar infraestructura de sesión. Llevar configuración a env de ejemplo cuando se implemente.

## Pruebas y aceptación

- **Evidencia disponible.** Contrato, mock de identidad y tabla usuarios existentes; sin rutas o JWT de dominio en NestJS.
- **Pruebas obligatorias antes del cierre.** Login cruzado con rotación; logout repetido, token revocado/expirado; registro simultáneo, rate limit y 204 vacío.
- **Definición de terminado.** Registro duplicado, login erróneo/sesión activa y revocación efectiva se aceptan con pruebas HTTP.
- **Criterios pendientes.** Registro, login/logout, sesión persistente, guard, rate limit y hash.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
