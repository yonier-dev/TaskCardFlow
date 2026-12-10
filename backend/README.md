# Backend de TaskCardFlow

NestJS y PostgreSQL mediante pg y DatabaseService. El esquema PostgreSQL V3.0 existe en Supabase. KAN-38 implementa registro, inicio y cierre de sesión. KAN-39 añade inventario, creación, renombrado, archivo y lectura Kanban de tableros. KAN-40 añade la gestión de miembros y roles por ADMIN de tablero activo. GET raíz sigue disponible para infraestructura.

El [contrato REST V2.1](docs/api-contract.md) es normativo para rutas, DTO, roles, transacciones y pruebas. Se cotejaron sus 1 524 párrafos y celdas con el Word equivalente. Se conservan los informes de [evidencia](docs/rest-v2-evidence/00-summary.md) y [validación previa](docs/rest-v2-validation/00-verdict.md).

| Necesidad | Guía |
| --- | --- |
| Qué se puede cerrar | [Estado y 16 guías Jira](docs/planning/current-status.md) |
| Cómo repartir el trabajo | [Plan para cuatro integrantes](docs/planning/implementation-plan.md) |
| Preparar el entorno y los módulos | [Arquitectura](docs/technical/architecture.md) |
| Aplicar seguridad y errores | [Seguridad](docs/technical/security.md) |
| Conocer los módulos funcionales | [Recorridos](docs/functional/modules.md) |
| Usar el modelo y preparar migraciones | [PostgreSQL](docs/database/postgresql.md) y [migraciones](../database/migrations/README.md) |
| Consultar cobertura REST y conformidad actual | [Auditoría KAN-48](docs/integration/kan-48/README.md) |
| Revisar preparación de Angular para KAN-33 | [Dictamen ST-06](docs/integration/kan-48/09-angular-integration-readiness.md) |
| Sustituir mocks | [Integración Angular](docs/integration/angular-http.md) |
| Recorrer la API REST disponible | [Colección Postman y fixture aislado](docs/integration/postman/README.md) |
| Ejecutar aceptación | [Pruebas](docs/testing/acceptance.md) |

M01/M02 pasaron la validación aislada en PostgreSQL 18.7. El responsable confirmó su aplicación y verificación posterior en Supabase PostgreSQL 17.12. Reutilizar el proyecto NestJS, el pool y TLS. Para pruebas que escriben, usar una base aislada.

## Autenticación local

Con las dependencias ya disponibles, iniciar desde backend con npm run start:dev.
Configurar DATABASE_URL y DATABASE_CA_PATH para el entorno autorizado con TLS
verificado. Definir JWT_SECRET como base64url canónico sin relleno de al menos
32 bytes aleatorios. El arranque falla si falta o si no cumple el formato.
Este comando genera una clave local que se debe guardar mediante el mecanismo
privado del entorno.

~~~sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
~~~

PORT toma 3000 por defecto. CORS_ORIGIN toma http://localhost:4200 y admite
un origen exacto. Configurar ese origen si Angular se sirve desde otra URL.

Desde la raíz del repositorio, ejecutar la suite de escritura con PostgreSQL,
Node.js y OpenSSL disponibles en WSL o Linux.

~~~sh
bash backend/test/run-auth-local.sh
~~~

El script levanta PostgreSQL temporal en loopback, configura TLS con una CA
de prueba, instala el esquema con la cuenta inicial de la instancia y limpia
el entorno al terminar. Usar npm test desde backend para los unitarios.
Consultar los [ejemplos HTTP y el alcance de KAN-38](docs/jira/KAN-38.md).

Las pruebas aisladas también ejecutan [KAN-39](docs/jira/KAN-39.md). La vista de Kanban devuelve tablero, listas, tarjetas, personas, etiquetas y WIP desde la misma instantánea.

El mismo ejecutor valida [KAN-40](docs/jira/KAN-40.md), incluida la baja con cascada de asignaciones y la revisión de selectores en Kanban.

[KAN-42](docs/jira/KAN-42.md) añade consulta de archivadas, alta, edición dispersa y archivo/restauración. El runner local incluye las pruebas de listas y la regresión de módulos anteriores.

[KAN-43](docs/jira/KAN-43.md) añade detalle, alta, edición de texto y retiro lógico de tarjetas. El runner local incluye las pruebas de admisión WIP concurrente y la regresión de los módulos anteriores.

[KAN-45](docs/jira/KAN-45.md) añade el reemplazo de selectores con
`If-Match` y el catálogo de etiquetas administrado por tablero. El runner
local cubre revisiones obsoletas, pérdida de permisos durante la espera,
cascadas y rollback de los cuatro endpoints.

[KAN-47](docs/jira/KAN-47.md) incorpora el historial por tablero para ADMIN
y verifica que la vista Kanban entregue los datos requeridos para búsqueda
y filtros locales. La suite comprueba el historial con el rol de aplicación
local, separado del propietario de la base temporal.

[KAN-50](docs/jira/KAN-50.md) incorpora EP-38 para consultar, como ADMIN,
el total de tarjetas activas y su distribución por lista. La integración
local comprueba conteos, restauración de listas y consistencia de lectura.

La rama candidata de [KAN-46](docs/jira/KAN-46.md) añade EP-29 a EP-36 para
checklist, ítems y comentarios. La [validación de integración](docs/integration/kan-46-controlled-integration.md)
incluye EP-20, eventos EP-37 y controles HTTP del corte.

La [candidatura KAN-41](docs/jira/KAN-41.md) incorpora EP-04 a EP-06. sharp se instala como dependencia de producción, con binarios opcionales para la plataforma de destino. El parser y el futuro proxy requieren un límite de 3 MiB exclusivo para EP-05.
