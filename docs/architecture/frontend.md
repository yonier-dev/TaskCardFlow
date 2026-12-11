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
El movimiento REST sigue condicionado a EP-24.

La presentación no sustituye la autorización del estado REST
ni del backend. Demo conserva sus fuentes en memoria.

[Rediseño y evidencia](../frontend/responsive-redesign.md).
