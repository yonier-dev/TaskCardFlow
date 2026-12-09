# KAN-41 · BE-06 · Implementar gestión del perfil de usuario

## Objetivo y estado

Implementar gestión del perfil de usuario en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Profile y lector local implementados, usuarios.foto_perfil TEXT existente.

**Evidencia.** [profile.ts](../../../frontend/src/app/features/profile/profile.ts), contrato §§3/7. [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-04 a EP-06. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/users/ con controller/service/repositorio de perfil, reutilizar auth y guard. Validación de imagen acotada y configuración de parser por ruta. |
| DTO, servicios y controladores | User, PATCH disperso, foto nullable; currentPassword condicional; confirmPassword requerido para cambio. |
| PostgreSQL | usuarios.nombre/correo/foto_perfil/password_hash y sesiones. |
| SQL parametrizado y transacciones | FOR NO KEY UPDATE en usuario, comparar referencia de hash, bloquear sesiones y revocar en mismo commit. No decodificar bajo lock. |
| Permisos y reglas | Perfil propio. Correo revoca otras sesiones, contraseña todas; foto no expuesta a terceros. |
| Errores y casos límite | 403 CURRENT_PASSWORD_INVALID, 409 EMAIL_DUPLICATE, 413, 415; DOM no acredita formato real. |
| Dependencias de entrega | [KAN-37](../jira/KAN-37.md), [KAN-38](../jira/KAN-38.md) |

## Trabajo restante y procedimiento

Lectura y PATCH propios, correo condicional, foto, cambio de contraseña y revocación.

Reusar auth; separar validación de bytes y metadatos de persistencia. Limitar 2 MiB decodificados, 4096 px y 3 MiB JSON según contrato.

## Pruebas y aceptación

- **Evidencia disponible.** Profile y lector local implementados, usuarios.foto_perfil TEXT existente.
- **Pruebas obligatorias antes del cierre.** Foto válida y falsificada, null frente a omisión, cambio duplicado, carrera con login y 204 con redirect.
- **Definición de terminado.** El usuario mantiene id, UI conserva sesión ante credencial actual inválida y pide reingreso después de cambiar clave.
- **Criterios pendientes.** Lectura y PATCH propios, correo condicional, foto, cambio de contraseña y revocación.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
