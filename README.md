# TaskCardFlow

TaskCardFlow es una aplicación académica para organizar el trabajo en tableros Kanban, asignar responsabilidades y consultar el avance de un equipo.

El frontend permite crear y compartir tableros, administrar listas y tarjetas, gestionar responsables, prioridades, vencimientos y etiquetas, colaborar con checklist y comentarios, y mover tarjetas con límites WIP. Incluye búsqueda, filtros, historial, métricas básicas y un catálogo de diseño. En modo Demo, la cuenta y los datos de trabajo se simulan en la pestaña. En modo REST están disponibles el registro, el inicio y el cierre de sesión, el inventario y la gestión de tableros y miembros, y la gestión de listas y tarjetas en Kanban mediante NestJS.

## Arquitectura

El frontend usa Angular 22, TypeScript 6, Angular Router, Reactive Forms, signals y recursos visuales locales. La arquitectura prevista integra Angular con NestJS mediante una API REST y PostgreSQL para la persistencia. El modo Demo funciona de manera independiente de ambos servicios.

| Ruta | Contenido |
| --- | --- |
| [frontend](frontend/) | Aplicación Angular, recursos, documentación y pruebas. |
| [backend](backend/) | Espacio reservado para el servicio NestJS. |
| [database](database/) | [Esquema](database/schema.sql), [datos ficticios](database/seed.sql) y [ejemplos SQL](database/examples.sql). |

## Inicio rápido

Instale Git, Node.js compatible con Angular CLI y npm. La [guía multiplataforma](frontend/docs/technical/installation.md) incluye versiones, opciones para Windows, Linux y macOS, y comprobaciones de compatibilidad. Clone el repositorio y use la revisión aprobada por el equipo que contiene el frontend.

```text
git clone https://github.com/yonier-dev/TaskCardFlow.git
cd TaskCardFlow
```

Una vez seleccionada la revisión con el frontend, ejecute:

```text
cd frontend
npm ci
npm start
```

El modo predeterminado es Demo. Para activar autenticación REST en un entorno aislado, consulte la [guía de ST-01](frontend/docs/integration/kan-33/01-http-authentication.md). El [corte Kanban](frontend/docs/integration/kan-33/03-lists-cards-kanban.md) documenta listas, tarjetas y WIP. El [corte de tableros y miembros](frontend/docs/integration/kan-33/02-boards-members.md) describe el recorrido verificado en modo REST. La [integración de selectores y etiquetas](frontend/docs/integration/kan-33/06-selectors-labels.md) documenta EP-25 a EP-28.

Abra [localhost:4200](http://localhost:4200/) y registre una cuenta ficticia. Para verificar las pruebas y generar el build de producción, ejecute desde `frontend/`:

```text
node tests/audit/run.mjs --coverage
npm run build
```

Para preparar PostgreSQL, utilice la [guía de base de datos](frontend/docs/technical/installation.md#preparar-postgresql). El frontend simulado puede ejecutarse sin esta preparación. Para el servicio NestJS previsto, consulte la [guía de PostgreSQL compartido en Supabase](frontend/docs/integration/supabase.md).

## Documentación

- [Índice de documentación](frontend/docs/README.md) y [arquitectura del frontend](frontend/docs/technical/architecture.md).
- [Sistema de diseño](frontend/docs/technical/design-system.md) e [inventario de mockups](frontend/docs/design/figma-frames.json).
- [Auditoría consolidada](frontend/docs/audit/README.md) y [pruebas automatizadas](frontend/docs/audit/automated-tests.md).
- [Preparación de Angular para KAN-33](backend/docs/integration/kan-48/09-angular-integration-readiness.md).
- [Integración REST](frontend/docs/integration/rest-integration.md) y [decisiones y validaciones pendientes](frontend/docs/integration/pending-decisions.md).
- [Mockups de TaskCardFlow en Figma](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4).

La [candidatura de perfil KAN-41](backend/docs/jira/KAN-41.md) valida las rutas EP-04 a EP-06 para el siguiente corte de Angular.

## Colaboración y licencia

Compruebe el estado local y la rama de trabajo acordada con `git status --short --branch`. Vincule la actividad de Jira con los cambios y documente la validación en la revisión de GitHub. Actualice la actividad cuando el equipo apruebe la entrega.

El código se distribuye bajo la [licencia MIT](LICENSE). Inter se distribuye con su [SIL Open Font License 1.1](frontend/public/fonts/OFL.txt).

## Modelo SQL objetivo de REST V2.1

Consulte el [modelo relacional actualizado](frontend/docs/integration/postgresql-model.md). Con el rol taskcardflow_app ya disponible y un esquema public **aislado y vacío**, desde la raíz y con un servicio libpq local llamado `taskcardflow_test` que apunte exclusivamente a la base aislada, ejecute en este orden:

```text
psql -X -d "service=taskcardflow_test" -v ON_ERROR_STOP=1 -f database/schema.sql
psql -X -d "service=taskcardflow_test" -v ON_ERROR_STOP=1 -f database/verify.sql
psql -X -d "service=taskcardflow_test" -v ON_ERROR_STOP=1 -f database/seed.sql
psql -X -d "service=taskcardflow_test" -v ON_ERROR_STOP=1 -f database/tests.sql
psql -X -d "service=taskcardflow_test" -v ON_ERROR_STOP=1 -f database/examples.sql
psql -X -d "service=taskcardflow_test" -v ON_ERROR_STOP=1 -f database/verify.sql
```

Para una base existente, aplicar únicamente las [migraciones y verificación](database/migrations/README.md). La prueba de integridad y los ejemplos revierten sus cambios. La validación dinámica requiere un motor PostgreSQL y un cliente psql. Los scripts de creación y datos iniciales se ejecutan una sola vez.
