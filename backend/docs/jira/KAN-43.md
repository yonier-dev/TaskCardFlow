# KAN-43 · BE-08 · Implementar módulo de tarjetas

## Objetivo y estado

Implementar módulo de tarjetas en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Tarjetas, retiro lógico y trigger + UI de texto y detalle existentes.

**Evidencia.** [cards.mock.ts](../../../frontend/src/app/mocks/cards.mock.ts), [schema.sql](../../../database/schema.sql). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-20 a EP-23. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/cards/ con controller/service/repositorio; proyectores Card y CardDetail compartidos. |
| DTO, servicios y controladores | Card, CardDetail, title/description nullable y PATCH disperso. Coordinar snapshot con 45/46. |
| PostgreSQL | tarjetas, listas, etiquetas, vínculos, checklists, comentarios e historial. |
| SQL parametrizado y transacciones | Alta comprueba WIP bajo lock; retiro SET eliminada_en con alcance verificado; parámetros para JOIN y predicados activos. |
| Permisos y reglas | A/M alta/edición de texto, A retiro, A/M/O detalle activo. Sin selectores en PATCH de texto. |
| Errores y casos límite | 409 WIP_FULL/POSITION_LIMIT/ARCHIVED, 404 retirada en lectura, 204 idempotente para A autorizado. |
| Dependencias de entrega | [KAN-39](../jira/KAN-39.md), [KAN-42](../jira/KAN-42.md) |

## Trabajo restante y procedimiento

Detalle agregado, alta con cupo, PATCH texto y retiro idempotente.

Implementar vista perezosa y repositorio de escritura. Compartir cálculo WIP de 44 antes de cerrar alta, mapeo de revisión de 45 y orden de lectura de 46.

## Pruebas y aceptación

- **Evidencia disponible.** Tarjetas, retiro lógico y trigger + UI de texto y detalle existentes.
- **Pruebas obligatorias antes del cierre.** Dos altas último cupo, actualizar texto disjunto, retiro repetido y conservación de historial y vínculos.
- **Definición de terminado.** CardDetail estable y embebido; Card usa UUID y selectorsVersion; la acción de retiro libera cupo y conserva referencias.
- **Criterios pendientes.** Detalle agregado, alta con cupo, PATCH texto y retiro idempotente.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)

## Responsabilidad de updatedAt

El trigger conserva la marca al editar o retirar una tarjeta mediante UPDATE. Aceptación: altas con fecha inicial, updatedAt de cambios reales y ningún UPDATE ni cambio de marca ante no-op o retiro repetido. [Decisión KAN-37](KAN-37.md)
