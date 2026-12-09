# KAN-42 · BE-07 · Implementar módulo de listas

## Objetivo y estado

Implementar módulo de listas en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Modelo y posiciones, categoría y WIP de fila existentes.

**Evidencia.** [lists.mock.ts](../../../frontend/src/app/mocks/lists.mock.ts), [schema.sql](../../../database/schema.sql). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-16 a EP-19. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/lists/ con controller/service/repositorio; compartir proyección List y posición. |
| DTO, servicios y controladores | List, wipLimit nullable, name opcional en EP-18 y archived boolean. Categoría solo lectura. |
| PostgreSQL | listas, tableros, tarjetas, historial. |
| SQL parametrizado y transacciones | Máximo de posición por tablero bajo lock. Cambiar solo campos presentes; no tocar tarjetas al archivar. |
| Permisos y reglas | A/M leen archivadas de tablero activo, O no. A gestiona. Permitir sobreocupación tras bajar límite/restaurar. |
| Errores y casos límite | 409 ARCHIVED, ALREADY_IN_STATE, POSITION_LIMIT y 403. |
| Dependencias de entrega | [KAN-39](../jira/KAN-39.md) |

## Trabajo restante y procedimiento

Lectura de archivadas, alta, edición y archivo/restauración.

Reutilizar provider de tablero y definir lectura ordenada y operaciones atómicas. Alinear con el helper WIP de 44.

## Pruebas y aceptación

- **Evidencia disponible.** Modelo y posiciones, categoría y WIP de fila existentes.
- **Pruebas obligatorias antes del cierre.** Orden con archivadas, alta concurrente, WIP null/0/límite, conservación de hijos y no-op.
- **Definición de terminado.** Orden estable, parche disperso y conservación de hijos; reducción WIP conserva tarjetas.
- **Criterios pendientes.** Lectura de archivadas, alta, edición y archivo/restauración.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
