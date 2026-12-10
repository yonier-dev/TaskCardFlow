# ST-06 · Preparación de Angular para KAN-33

**Dictamen: APTO PARA INICIAR KAN-33 POR CORTES.** El diseño habilita la integración de las 20 operaciones disponibles. La activación completa requiere incorporar y probar las 18 restantes. KAN-48 permanece en progreso.

## Base comprobada

El análisis se realizó en WSL Arch Linux, en yonier, HEAD 84bd8fe0d14b01c26e9e7c365b00155aae385669. Al inicio el árbol estaba limpio y HEAD coincidía con origin/yonier y con la referencia publicada consultada mediante git ls-remote. El registro de módulos y decoradores se contrastó con [REST V2.1](../../api-contract.md) y la [colección Postman](../postman/README.md). Las 100 pruebas del backend son evidencia del [bloque B](08-integrated-validation.md).

| Disponibilidad | EP | Relevancia |
| --- | --- | --- |
| 20 en la rama | 01–03 y 07–23 | Registro, login y logout; inventario, miembros, Kanban, listas y tarjetas, incluida lectura de colaboración. |
| 12 pendientes | 04–06, 24, 29–36 | Perfil, movimiento, escritura de checklist y comentarios. |
| 6 con antecedente externo | 25–28, 37–38 | Selectores, etiquetas, historial y métricas requieren consolidación y pruebas en la rama de integración. |

El inventario normativo registra 69 unidades, distribuidas entre 46 de servidor, 20 locales y tres de demo/navegación. Las 38 filas del catálogo cubren las operaciones de servidor, incluidas rutas que agrupan más de una unidad. La búsqueda y los filtros usan los datos autorizados de EP-11 en el navegador. Se localizaron ocho mocks, 49 métodos públicos, dos proyecciones reactivas de lectura, dos observables y 12 consumidores directos de interfaz o rutas. No se localizó una ficha separada de KAN-33 en la revisión auditada. El plan toma su alcance del contrato, la guía existente, el código y las asignaciones del [plan técnico](../../planning/implementation-plan.md).

## Diseño entregado

- [Inventario y matriz Angular–REST](../../../../frontend/docs/integration/rest-traceability.md).
- [Arquitectura HTTP, sesión, errores y concurrencia](../../../../frontend/docs/integration/rest-integration.md).
- [Correspondencia de DTO y brechas](../../../../frontend/docs/integration/rest-dto-adapters.md).
- [Plan KAN-33, criterios, pruebas y reversión](../../../../frontend/docs/integration/kan-33-rollout.md).

Se propone conservar señales, formularios y rutas, con fachadas de estado, clientes observables y proveedores de arranque para modo REST o demo integral. La sesión usa JWT en memoria y el interceptor lo restringe al origen autorizado. Las incompatibilidades principales son las lecturas y escrituras síncronas, la siembra de datos, las diferencias entre UUID de cuenta y membresía, el perfil con reautenticación, las proyecciones agrupadas con WIP de servidor, la revisión If-Match de selectores y los valores nulos de historial y métricas.

El orden comienza con infraestructura e identidad, continúa con tableros/miembros y funcionalidades de Kanban que ya tienen rutas. Perfil y movimiento pueden incorporarse independientemente, seguidos de selectores/colaboración e informes cuando las dependencias estén consolidadas. Las validaciones por rol y de UI se ejecutan con cada corte. F-06 sigue como condición de las rutas nuevas, en especial los límites de foto en API y proxy. La configuración de CORS, los casos concurrentes y los recorridos conectados quedan para la implementación.

## Validaciones de ST-06

| Comprobación | Resultado |
| --- | --- |
| Suite existente Angular · node tests/audit/run.mjs --coverage, desde frontend | 19 aprobadas, 0 fallidas, incluidas las unidades de la suite tal como se reportan actualmente. El manifiesto carece de script npm test. |
| Build Angular · npm run build, desde frontend | Correcto. Generó el bundle de producción. |
| TypeScript · ./node_modules/.bin/tsc --noEmit -p tsconfig.app.json, desde frontend | Correcto. |
| Correspondencia documental | Contraste de las 38 operaciones con método, ruta y estado de la colección, y de las 20 disponibles con los controladores registrados. |
| Referencias, alcance del diff y espacios en blanco | Comprobación de enlaces relativos incorporados, archivos modificados de documentación y git diff --check. |

Las pruebas HTTP del backend del bloque B y la ejecución desde el cliente Postman conservan el alcance indicado en su evidencia original. ST-06 entrega el diseño para revisión. La ejecución Angular contra la API y las pruebas de aceptación del nuevo flujo quedan en [KAN-33](../../../../frontend/docs/integration/kan-33-rollout.md).
