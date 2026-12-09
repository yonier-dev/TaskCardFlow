# KAN-40 · BE-05 · Implementar miembros, roles y permisos

## Objetivo y estado

Implementar miembros, roles y permisos en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Membresías, FK del creador y cascada ya en DDL, controles Angular existentes.

**Evidencia.** [members.ts](../../../frontend/src/app/features/kanban/members/members.ts) y [schema.sql](../../../database/schema.sql). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-12 a EP-15. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/members/ con controller/service/repositorio, reutilizar política común. |
| DTO, servicios y controladores | Member; alta email/role, cambio role. userId en ruta; Person del dominio de EP-11 se coordina con KAN-39. |
| PostgreSQL | miembros_tablero, usuarios, tableros, asignaciones, tarjetas, historial. |
| SQL parametrizado y transacciones | WHERE id_tablero=$1 AND id_usuario=$2. Capturar tarjetas antes de DELETE, aplicar cascada y tocar filas afectadas antes de registrar evento. |
| Permisos y reglas | Solo A en tablero activo. Creador protegido incluso con otro A, mismo rol de otro miembro no-op, auto-retiro posible para A no creador. |
| Errores y casos límite | 409 MEMBER_DUPLICATE/CREATOR_PROTECTED, 404 cuenta/miembro no encontrado, 409 ARCHIVED. |
| Dependencias de entrega | [KAN-38](../jira/KAN-38.md), [KAN-39](../jira/KAN-39.md) |

## Trabajo restante y procedimiento

Gestión de miembros, directorio administrativo y reconciliación de baja/degradación.

Implementar consulta por ámbito, alta, rol y baja; coordinar invalidación del inventario, de vínculos y de filtros.

## Pruebas y aceptación

- **Evidencia disponible.** Membresías, FK del creador y cascada ya en DDL, controles Angular existentes.
- **Pruebas obligatorias antes del cierre.** Duplicado concurrente, negar M/O y ajeno, auto-degradación/auto-retiro, cascada e historial.
- **Definición de terminado.** Las mutaciones coinciden con criterio de protección del creador y no exponen correo a otros roles.
- **Criterios pendientes.** Gestión de miembros, directorio administrativo y reconciliación de baja/degradación.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)

## Responsabilidad de updatedAt

Capturar antes de retirar al miembro los IDs de tarjetas afectadas. Después de la cascada, ejecutar UPDATE sobre esas filas, incluidas retiradas afectadas, para activar tarjetas_fecha_actualizacion. Aceptación: updatedAt avanza solo en las afectadas y no se pierde su autoría. [Decisión KAN-37](KAN-37.md)
