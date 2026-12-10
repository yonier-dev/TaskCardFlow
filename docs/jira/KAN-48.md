# KAN-48 · BE-13 · Completar integración y documentación API REST

## Objetivo y estado

Completar integración y documentación API REST en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: EN PROGRESO.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado.** REST V2.1 documentado. En main hay 37 operaciones backend y 32 conectadas en Angular. El [estado vigente](../PROJECT_STATUS.md) enumera las operaciones pendientes.

**Evidencia.** docs/api/rest-v2.1.md y [app.config.ts](../../frontend/src/app/app.config.ts). [Trazabilidad consolidada](../archive/backend-planning/current-status.md)

## Bloque A · Diagnóstico de la rama yonier

ST-01, ST-02 y ST-03 documentadas sobre ccee2cd62c5b915717b9b5275a0e09c86a17a103. Se verificó ejecución de 20 de las 38 operaciones, todas con observaciones por una desviación HTTP transversal. Hay 12 rutas pendientes y seis con implementación visible en referencias externas sin ejecución en la rama. Dictamen **APTO PARA CONTINUAR CON OBSERVACIONES**.

La [auditoría del bloque A](../integration/kan-48/index.md) reúne el inventario, las matrices HTTP y DTO, los hallazgos y la evidencia de 18 unitarios y 48 pruebas HTTP e integración aprobadas con PostgreSQL local aislado.

## Bloque A.2 · Correcciones HTTP y TLS

[F-01 y F-09 corregidos; F-06 parcial](../integration/kan-48/06-http-remediation.md). Las 20 rutas existentes se verificaron con la matriz de query. Los casos nuevos validan UTF-8, errores 400/413/415, el umbral de 256 KiB y el filtrado de parámetros SSL. Pasaron 19 unitarios y 80 HTTP e integración en PostgreSQL local aislado. Queda pendiente aplicar las obligaciones de F-06 en las rutas futuras, incluido el límite de EP-05 en API y proxy. El bloque queda apto para iniciar ST-04 y ST-05 con observaciones.

## Bloque B · Colección y validación integrada

[ST-04](../integration/kan-48/07-rest-collection.md) entrega una colección Postman v2.1 con 38 fichas y recorrido de 20 rutas disponibles. [ST-05](../integration/kan-48/08-integrated-validation.md) registra 19 unitarias y 81 HTTP/integración aprobadas. Preparación para ST-06 con observaciones sobre rutas pendientes y externas, F-06 y ejecución desde Postman. KAN-48 continúa en progreso.

## Bloque C · Preparación de Angular

[ST-06](../integration/kan-48/09-angular-integration-readiness.md) completa el diseño para KAN-33 sobre 84bd8fe. El corte disponible habilita infraestructura, identidad básica, tableros, miembros, Kanban, listas y tarjetas. La integración funcional y 18 operaciones ausentes mantienen KAN-48 en progreso.

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | Sin fichas propias. [Contrato normativo V2.1](../api/rest-v2.1.md). |
| Archivos y módulos | Servicios HTTP e integración bajo frontend/src/app/core/ y adaptadores por feature; actualización futura de README/ejemplos. |
| DTO, servicios y controladores | DTO exactos del contrato. IDs y arrays se mapean a estado existente; no duplicar rutas o lógica de dominio. |
| PostgreSQL | Consumo indirecto por API. Angular no conecta PostgreSQL ni Data API. |
| SQL parametrizado y transacciones | Sin SQL en Angular. Refetch invalidado por generación, conservar borradores y no repetir escrituras con commit incierto. |
| Permisos y reglas | Bearer solo al origen de API. 401 protegido limpia sesión; 403/404 de hijo reconcilia primero el tablero. |
| Errores y casos límite | 412 conserva borrador, 204 sin JSON y fallas de red no confirman logout/server commit. |
| Dependencias de entrega | [KAN-38](KAN-38.md) a [KAN-47](KAN-47.md), [KAN-50](KAN-50.md) |

## Trabajo restante y procedimiento

Completar EP-24 en backend y conectar en Angular perfil, movimiento, historial y métricas. Actualizar la cobertura de la colección y validar la API y el proxy con el recorrido integral.

Integrar por cortes identidad, tablero, Kanban, colaboración e informes; conservar filtros, foco y regla de polling del contrato.

## Pruebas y aceptación

- **Evidencia disponible.** Los bloques A–C conservan la validación histórica. El estado vigente remite a las pruebas de los cortes integrados.
- **Pruebas obligatorias antes del cierre.** 38 rutas conectadas y 46 unidades servidor ejercitadas. Pruebas HTTP y recorrido por rol con operaciones concurrentes.
- **Definición de terminado.** Catálogo completo, Angular conectado y recorrido de aceptación por rol con evidencia reproducible.
- **Criterios pendientes.** Completar EP-24 en backend y conectar en Angular perfil, movimiento, historial y métricas. Actualizar la cobertura de la colección y validar la API y el proxy con el recorrido integral.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
