# KAN-51 · BE-16 · Preparar backend para despliegue y entrega

## Objetivo y estado

Preparar backend para despliegue y entrega en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: BLOQUEADA.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Session Pooler, CA, rol app, TLS cliente, config, scripts y lifecycle disponibles.

**Evidencia.** efbd21a; frontend/docs/integration/supabase.md y lectura remota de esta evaluación. [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | Sin fichas propias. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | Runbook y artefactos de despliegue en futuras tareas; reutilizar main y DatabaseService. Definir gestión segura de variables y rollback. |
| DTO, servicios y controladores | Sin ruta funcional nueva. Mantener contrato, HTTP smoke y gestión de errores del despliegue. |
| PostgreSQL | Esquema base, sesiones e historial.actor_nombre en destino tras migraciones autorizadas. |
| SQL parametrizado y transacciones | Separar rol migrador/app, respaldar y verificar pre/post. No volver a ejecutar schema ni seed donde ya existe la base. |
| Permisos y reglas | Comprobar Data API/grants, TLS y mínimo privilegio con responsable del entorno; no compartir credenciales. |
| Errores y casos límite | Fallo de TLS, secreto no definido, migración incompleta y 503 de servicio. Evitar logs de PII. |
| Dependencias de entrega | [KAN-37](../jira/KAN-37.md), [KAN-48](../jira/KAN-48.md), [KAN-49](../jira/KAN-49.md), [KAN-50](../jira/KAN-50.md) |

## Trabajo restante y procedimiento

Checklist de despliegue, verificación de grants/configuración del proveedor, evidencia de aplicación de migraciones y aceptación en entorno autorizado.

Definir checklist, confirmar artefactos/variables y ejecutar aceptación en entorno de destino solo cuando se autorice.

## Pruebas y aceptación

- **Evidencia disponible.** Session Pooler, CA, rol app, TLS cliente, config, scripts y lifecycle disponibles.
- **Pruebas obligatorias antes del cierre.** Build de entrega, arranque/smoke, TLS/grants, restauración o rollback practicable y aprobación académica.
- **Definición de terminado.** Base de conexión instalada; release no acreditado y cambios externos fuera de esta evaluación.
- **Criterios pendientes.** Checklist de despliegue, verificación de grants/configuración del proveedor, evidencia de aplicación de migraciones y aceptación en entorno autorizado.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
