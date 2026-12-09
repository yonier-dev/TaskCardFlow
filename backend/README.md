# Backend de TaskCardFlow

NestJS y PostgreSQL mediante pg y DatabaseService. El esquema PostgreSQL base existe en Supabase. El único controlador existente expone GET raíz. Las 38 rutas de dominio son trabajo de implementación.

El [contrato REST V2.1](docs/api-contract.md) es normativo para rutas, DTO, roles, transacciones y pruebas. Se cotejaron sus 1 524 párrafos y celdas con el Word equivalente. Se conservan los informes de [evidencia](docs/rest-v2-evidence/00-summary.md) y [validación previa](docs/rest-v2-validation/00-verdict.md).

| Necesidad | Guía |
| --- | --- |
| Qué se puede cerrar | [Estado y 16 guías Jira](docs/planning/current-status.md) |
| Cómo repartir el trabajo | [Plan para cuatro integrantes](docs/planning/implementation-plan.md) |
| Preparar el entorno y los módulos | [Arquitectura](docs/technical/architecture.md) |
| Aplicar seguridad y errores | [Seguridad](docs/technical/security.md) |
| Conocer los módulos funcionales | [Recorridos](docs/functional/modules.md) |
| Usar el modelo y preparar migraciones | [PostgreSQL](docs/database/postgresql.md) y [migraciones](../database/migrations/README.md) |
| Sustituir mocks | [Integración Angular](docs/integration/angular-http.md) |
| Ejecutar aceptación | [Pruebas](docs/testing/acceptance.md) |

M01/M02 pasaron la validación aislada en PostgreSQL 18.7. El responsable confirmó su aplicación y verificación posterior en Supabase PostgreSQL 17.12. Reutilizar el proyecto NestJS, el pool y TLS. Para pruebas que escriben, usar una base aislada.
