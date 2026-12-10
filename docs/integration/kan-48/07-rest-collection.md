# ST-04 · Colección de pruebas REST

**Estado: completada con validación estructural y comprobación HTTP mediante adaptador Node.** La ejecución desde Postman queda pendiente de un ejecutor compatible. [Importación y uso](../postman/usage.md)

| Entregable | Contenido |
| --- | --- |
| [Colección v2.1](../postman/TaskCardFlow.postman_collection.json) | 38 solicitudes canónicas en 12 carpetas funcionales y 17 escenarios en una carpeta separada. |
| [Entorno local](../postman/TaskCardFlow.local.postman_environment.json) | Origen de loopback, credenciales ficticias, tokens, prueba de aislamiento, IDs de cuenta/membresía y recursos y revisión de selectores. Tokens y prueba vacíos al importar. |
| [Validador](../../../backend/test/validate-postman.mjs) | Verificación reproducible de estructura, variables, sintaxis de scripts, cobertura del contrato y orden de ejecución. |
| [Servidor de prueba](../../../backend/test/serve-postman-local.mjs) | Variante del fixture aislado que muestra el puerto local y protege los recursos con prueba efímera. |

Las categorías son 20 disponibles, 6 externas (EP-25–28/37/38) y 12 pendientes (EP-04–06/24/29–36). El recorrido predeterminado ejecuta solo las 20 disponibles y 15 escenarios. Los dos escenarios adicionales de revisión (412 y 428) dependen de EP-25 y se omiten junto con las fichas externas y pendientes. Cada solicitud canónica identifica EP, método y función; el estado esperado se comprueba antes de capturar variables. Los scripts comprueban el formato ApiError, el cuerpo vacío en 204, formas y tipos relevantes, roles, WIP y Location. EP-14/15 usan el UUID de cuenta como parámetro. La escritura de selectores usa el UUID de membresía en assigneeIds y la revisión entre comillas en If-Match.

## Validaciones

- `node backend/test/validate-postman.mjs` terminó con código 0. Cotejó 38 operaciones con la tabla normativa, 17 escenarios adicionales, 35 pasos encadenados, variables declaradas, sintaxis JavaScript y bloqueo predeterminado.
- El JSON de colección pasó el esquema publicado de Postman Collection v2.1 con Ajv 8.20.0 ya disponible en el repositorio. Se adaptó en memoria la sintaxis de metadatos de Draft 4 a Draft 7 para el validador. El entorno pasó los controles estructurales del validador local. [Esquema Postman v2.1](https://schema.getpostman.com/json/collection/v2.1.0/collection.json)
- Un adaptador temporal Node con fetch y aserciones Chai ya instaladas evaluó los scripts sobre el servidor aislado. Aprobó las **35 solicitudes del recorrido**, comprobó la omisión de **20 referencias** (18 fichas y dos escenarios) y verificó el bloqueo sin prueba válida y la limpieza del token. Esta comprobación ejercitó HTTP y los scripts con una implementación de prueba de `pm`; el cliente o sandbox de Postman no se ejecutó.

El puerto de loopback por sí solo no habilita escrituras. La colección comprueba el origen y la prueba del proceso de fixture antes de enviar cada solicitud, y ese proceso valida la cabecera de aislamiento antes de llegar a la API. El cliente debe respetar los scripts y el bloqueo de redirecciones. [Ejecución y scripts en Postman](https://learning.postman.com/docs/tests-and-scripts/write-scripts/postman-sandbox-reference/pm-execution/)
