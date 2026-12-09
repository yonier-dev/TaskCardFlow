# KAN-37 · BE-02 · Implementar modelo relacional y base de datos

## Objetivo y estado

Implementar modelo relacional y base de datos en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: EN PROGRESO.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Modelo original, 12 tablas, FK/PK, RLS, trigger, rol dedicado y fixtures observados. Despliegue inicial y seed ya disponibles.

**Evidencia.** 39acc44, 87a29f9, 97112e8. [schema.sql](../../../database/schema.sql), [verify.sql](../../../database/verify.sql) y sección 9 del contrato. [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | Sin fichas propias. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | Futuras migraciones numeradas en database/migrations/ y verificación asociada. Mantener schema.sql y seed.sql base. |
| DTO, servicios y controladores | Sin controlador ni DTO nuevo. Compartir interfaz de acceso a sesiones con KAN-38 y eventos con KAN-39/47. |
| PostgreSQL | sesiones (id_sesion, id_usuario, creada_en, expira_en, revocada_en) e historial.actor_nombre; 12 tablas vigentes. |
| SQL parametrizado y transacciones | Migrar con rol separado. Validar PK/FK/CHECK/índice y condición append-only. Legado conserva null sin backfill inferido. |
| Permisos y reglas | El rol app carece de mutación de historial; confirmar grants de proveedores, Data API y TLS del tramo interno antes de entregar. |
| Errores y casos límite | Evitar replay de schema/seed. La comprobación remota read-only confirma ausencia de ambas migraciones; no acredita políticas de exposición ni las pruebas de escritura. |
| Dependencias de entrega | [KAN-36](../jira/KAN-36.md) |

## Trabajo restante y procedimiento

M01 sesiones, M02 snapshot histórico, comprobar privilegios y probar ambos cambios y los scripts funcionales en copia aislada.

Preparar M01 y M02 en copia aislada y documentar versión/rollback y verificación de contrato. Validar con el rol app y propagar decisiones a KAN-38/47.

## Pruebas y aceptación

- **Evidencia disponible.** Modelo original, 12 tablas, FK/PK, RLS, trigger, rol dedicado y fixtures observados. Despliegue inicial y seed ya disponibles.
- **Pruebas obligatorias antes del cierre.** Seed de copia local, tests.sql, defaults, constraints, actor legado null, nuevos actores obligatorios, rol no propietario y sin reescritura.
- **Definición de terminado.** Cerrar el alcance original como cumplido dentro de la tarjeta. Mantener tarjeta abierta para entregar persistencia V2.1, con dos subtareas explícitas.
- **Criterios pendientes.** M01 sesiones, M02 snapshot histórico, comprobar privilegios y probar ambos cambios y los scripts funcionales en copia aislada.

El despliegue de 12 tablas, RLS y datos ficticios ya observado se marca como entregado dentro de la tarjeta. El interruptor Data API se conserva como reportado, y las pruebas SQL y M01/M02 son evidencia de cierre nueva. [Modelo y conexión](../database/postgresql.md)
