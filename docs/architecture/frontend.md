# Arquitectura del frontend

El frontend usa Angular 22, TypeScript 6, Angular Router, Reactive Forms, signals y CSS. Los componentes standalone declaran sus dependencias de plantilla. Los módulos de pantalla se cargan bajo demanda mediante `loadComponent`. El enrutador y los proveedores comunes se configuran en [app.config.ts](../../frontend/src/app/app.config.ts).

## Organización

| Ruta | Responsabilidad |
| --- | --- |
| [src/app/features](../../frontend/src/app/features) | Vistas, formularios y coordinación de tareas de interfaz. Kanban reúne listas y compone los diálogos de tarjetas, miembros, historial, métricas y perfil. |
| [src/app/core](../../frontend/src/app/core) | Guards de sesión y acceso al tablero activo. |
| [src/app/mocks](../../frontend/src/app/mocks) | Datos de sesión y servicios de demostración. Las mutaciones validan el alcance y los permisos aplicables. |
| [src/app/models](../../frontend/src/app/models) | Tipos de dominio, validadores y cálculos independientes de la presentación. |
| [src/app/shared/ui](../../frontend/src/app/shared/ui) | Navegación y diálogo nativo compartidos. |
| [src/styles](../../frontend/src/styles), [estilos globales](../../frontend/src/styles.css) y [public](../../frontend/public) | Tokens, clases de interfaz, emblema y tipografía local. |
| [tests/audit](../../frontend/tests/audit) | Suite de integración de servicios, cálculos y verificaciones reproducibles. |

## Navegación

| Ruta | Vista o redirección |
| --- | --- |
| `/` y rutas desconocidas | Redirigen a `/login`. |
| `/login`, `/register` | Comparten el componente de autenticación con configuraciones de ruta diferentes. |
| `/boards` | Mis tableros. Requiere una sesión en el modo configurado. |
| `/boards/:boardId` | Kanban. Requiere sesión y membresía de un tablero activo. |
| `/design-system` | Catálogo de componentes y estados visuales. |

La definición vive en [app.routes.ts](../../frontend/src/app/app.routes.ts). El guard de sesión devuelve `/login` si falta la identidad. El guard de tablero devuelve `/boards` cuando el tablero activo resulta inaccesible. Kanban también vuelve a una ruta de acceso apropiada si pierde la sesión o la membresía visible durante su ciclo de vida.

## Flujo y dependencias

```mermaid
flowchart LR
    Router["Angular Router y guards"] --> Vista["Vista standalone"]
    Vista --> Form["Formulario reactivo"]
    Vista --> Lectura["Signals y valores derivados"]
    Form --> Servicio["Servicio simulado"]
    Servicio --> Estado["Estado en memoria"]
    Estado --> Lectura
```

Los formularios conservan valores de edición hasta confirmar. Los servicios actualizan las colecciones de dominio y las señales derivadas actualizan la vista. `AuthMock` conserva cuentas y sesión. `BoardsMock` consulta la identidad activa y administra tableros y membresías. `ListsMock` agrupa listas por tablero. `CardsMock` usa esos servicios y el catálogo de etiquetas para enriquecer y verificar las tarjetas. Las bajas de etiquetas y membresías notifican a `CardsMock`, que elimina sus asociaciones. Las suscripciones se liberan con `takeUntilDestroyed`.

`CardActivityMock` administra checklist y comentarios por tarjeta. `HistoryMock` recibe eventos de las operaciones confirmadas y `BoardsMock.historyFor` aplica la autorización de lectura. La búsqueda es una proyección local sobre las tarjetas activas. `BoardMetricsMock` entrega la colección completa de un tablero autorizado al cálculo puro de métricas. Ambas lecturas se recalculan sin escribir en el estado de las tarjetas.

## Integración REST

En REST, NestJS aplica validación, autorización y transacciones sobre PostgreSQL. Angular usa HttpClient y mantiene la credencial en Session. El perfil propio de EP-04 y EP-05 actualiza la identidad de esa sesión sin cambiar su generación. La navegación, las proyecciones visibles de la cuenta en el tablero y el padrón autorizado consumen esa identidad. EP-06 confirmado retira la sesión y el flujo de autenticación muestra el aviso de nuevo ingreso. [Integración REST](../integration/rest-integration.md) · [Evidencia de ST04](../integration/kan-33/04-profile.md)


## Composición visual de Kanban

El tablero REST utiliza componentes standalone y estilos
específicos para sus diálogos. El detalle de tarjeta separa
contenido y propiedades en escritorio y usa pestañas en móvil.

Los diálogos administrativos comparten encabezados contextuales,
acciones y patrones visuales Tokyo Night. Historial y etiquetas
separan plantilla, lógica y estilos. Los estilos de gestión,
confirmación y herramientas se mantienen por responsabilidad.

El tablero REST mantiene una composición horizontal
de listas en escritorio y vertical en móvil.

Los estilos específicos se separan en:

| Archivo CSS | Responsabilidad |
| --- | --- |
| board-lists.css | Distribución y contenedores de listas. |
| board-options.css | Menús de acciones. |
| board-wip.css | Indicadores de capacidad. |
| board-cards.css | Presentación de tarjetas enriquecidas. |
| board-empty.css | Estados vacíos y botones de creación. |

Las tarjetas utilizan los datos existentes del contexto
Kanban EP-11 para mostrar sus propiedades.
Los indicadores WIP utilizan la capacidad confirmada
por el servidor, no el número de tarjetas filtradas.

No se agregan dependencias ni operaciones REST.
En [ST05](../integration/kan-33/05-card-movement.md), CardMovement traduce diálogo y arrastre a una intención por ancla. KanbanState comparte el bloqueo de escritura y comprueba el ámbito de tablero y sesión. CardsHttp adapta la respuesta EP-24. BoardsState invalida lecturas previas y reconcilia con un snapshot completo EP-11 tras un intento, incluido un resultado incierto.

La presentación no sustituye la autorización del estado REST
ni del backend. Demo conserva sus fuentes en memoria.

[Rediseño y evidencia](../frontend/responsive-redesign.md).

## Composición visual de autenticación y espacio de trabajo

Las rutas de login y registro comparten el componente Auth.
La presentación utiliza dos paneles en escritorio y una
composición adaptada a pantallas pequeñas.

Mis tableros deriva su inventario, búsqueda y contadores
mediante signals y valores computados. Los filtros operan
sobre los datos autorizados existentes, sin solicitudes
HTTP adicionales por cada búsqueda.

Las operaciones administrativas reciben el tablero objetivo
y comprueban sus permisos. Los menús utilizan popover
nativo y los formularios reutilizan el diálogo compartido.

Perfil y contraseña mantienen sus operaciones independientes,
validaciones y tratamiento de sesión.

### Organización modular de estilos

| Módulo | Archivo | Responsabilidad |
| --- | --- | --- |
| Auth | auth.css | Composición principal y responsive. |
| Auth | auth-preview.css | Ilustración visual Kanban. |
| Auth | auth-form.css | Formularios y estados de autenticación. |
| Boards | boards.css | Estilos base compartidos del componente. |
| Boards | workspace.css | Espacio de trabajo y resumen. |
| Boards | workspace-controls.css | Filtros y búsqueda. |
| Boards | workspace-cards.css | Tarjetas de tableros. |
| Boards | workspace-menu.css | Menús contextuales. |
| Boards | workspace-dialogs.css | Formularios y confirmaciones. |
| Boards | workspace-empty.css | Carga, errores y estados vacíos. |
| Profile | profile.css | Identidad y fotografía. |
| Profile | password.css | Formulario de cambio de contraseña. |

Los estilos se registran mediante styleUrls en sus
componentes standalone. La presentación no modifica
el contrato REST ni sustituye la autorización del backend.

[Evidencia responsive](../frontend/responsive-redesign.md).
