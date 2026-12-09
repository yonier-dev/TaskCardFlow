# KAN-48 · BE-13 · Completar integración y documentación API REST

## Objetivo y estado

Completar integración y documentación API REST en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: EN PROGRESO.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Contrato V2.1 y guías disponibles; Angular registra HttpClient pero lee mocks.

**Evidencia.** backend/docs/api-contract.md y [app.config.ts](../../../frontend/src/app/app.config.ts). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | Sin fichas propias. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | Servicios HTTP e integración bajo frontend/src/app/core/ y adaptadores por feature; actualización futura de README/ejemplos. |
| DTO, servicios y controladores | DTO exactos del contrato. IDs y arrays se mapean a estado existente; no duplicar rutas o lógica de dominio. |
| PostgreSQL | Consumo indirecto por API. Angular no conecta PostgreSQL ni Data API. |
| SQL parametrizado y transacciones | Sin SQL en Angular. Refetch invalidado por generación, conservar borradores y no repetir escrituras con commit incierto. |
| Permisos y reglas | Bearer solo al origen de API. 401 protegido limpia sesión; 403/404 de hijo reconcilia primero el tablero. |
| Errores y casos límite | 412 conserva borrador, 204 sin JSON y fallas de red no confirman logout/server commit. |
| Dependencias de entrega | [KAN-38](../jira/KAN-38.md) a [KAN-47](../jira/KAN-47.md), [KAN-50](../jira/KAN-50.md) |

## Trabajo restante y procedimiento

Integrar 38 operaciones, configurar base URL, estados asíncronos, guard/interceptor y reconciliación.

Integrar por cortes identidad, tablero, Kanban, colaboración e informes; conservar filtros, foco y regla de polling del contrato.

## Pruebas y aceptación

- **Evidencia disponible.** Contrato V2.1 y guías disponibles; Angular registra HttpClient pero lee mocks.
- **Pruebas obligatorias antes del cierre.** 38 rutas conectadas y 46 unidades servidor ejercitadas. Pruebas HTTP y recorrido por rol con operaciones concurrentes.
- **Definición de terminado.** Etapa documental lista; falta recorrido real integral y activar la implementación del contrato.
- **Criterios pendientes.** Integrar 38 operaciones, configurar base URL, estados asíncronos, guard/interceptor y reconciliación.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
