# KAN-45 · BE-10 · Implementar responsables, etiquetas, prioridades y vencimientos

## Objetivo y estado

Implementar responsables, etiquetas, prioridades y vencimientos en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** DDL de vínculos intra-tablero y enum; borrador local y catálogo.

**Evidencia.** [card-dialog.ts](../../../frontend/src/app/features/kanban/cards/card-dialog.ts) y [schema.sql](../../../database/schema.sql). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-25 a EP-28. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/selectors/ y src/labels/ con servicios/repositorios y controladores. Proyector selectorsVersion único reutilizado en Card. |
| DTO, servicios y controladores | Card, Label, reemplazo de cuatro campos, If-Match obligatorio, 412/428; PATCH disperso de etiqueta. |
| PostgreSQL | tarjetas.fecha_vencimiento/prioridad, miembros_tablero, etiquetas, tarjetas_etiquetas, asignaciones e historial. |
| SQL parametrizado y transacciones | Comparar SHA-256 canónico bajo lock, validar IDs con selección parametrizada, reemplazar sets diferencialmente, capturar vínculos antes de cascada. |
| Permisos y reglas | Solo A. AssigneeId es id_miembro; UUID de otra tabla/tablero se rechaza. []/null limpian. |
| Errores y casos límite | 400 o 409 INVALID_RELATION, 412 STALE_EDIT, 428 PRECONDITION_REQUIRED, 409 ARCHIVED. |
| Dependencias de entrega | [KAN-39](../jira/KAN-39.md), [KAN-40](../jira/KAN-40.md), [KAN-43](../jira/KAN-43.md) |

## Trabajo restante y procedimiento

Selectores con If-Match y catálogo, limpieza de vínculos y revisión derivada.

Acordar función canónica con 43, implementar PUT y catálogo independiente, actualizar proyecciones y timestamps afectados.

## Pruebas y aceptación

- **Evidencia disponible.** DDL de vínculos intra-tablero y enum; borrador local y catálogo.
- **Pruebas obligatorias antes del cierre.** Precondición ausente, IDs duplicados/ajenos, conjuntos sin cambios, dos editores y cascadas.
- **Definición de terminado.** Dos borradores no pierden cambios; 412 deja estado y evento intactos; fecha DATE y prioridad se traducen.
- **Criterios pendientes.** Selectores con If-Match y catálogo, limpieza de vínculos y revisión derivada.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)

## Responsabilidad de updatedAt

Actualizar la fila de tarjeta al cambiar selectores, incluso si solo cambian vínculos. Para la baja de etiqueta, capturar IDs antes de cascada y actualizar todas las afectadas, incluidas retiradas vinculadas. Aceptación: updatedAt avanza en afectadas, no en no-op ni en rechazo 412/428. [Decisión KAN-37](KAN-37.md)
