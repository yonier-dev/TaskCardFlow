# Integración REST

La arquitectura objetivo conecta Angular con un servicio NestJS y una base PostgreSQL. Los servicios simulados actuales establecen comportamientos de interfaz y validaciones de dominio en memoria. La API tendrá que aplicar autorización, consistencia y persistencia en cada operación. Los contratos, rutas y formatos de error deben acordarse antes de implementar KAN-33.

## Orden de integración

| Etapa | Adaptación de Angular | Responsabilidad de NestJS y PostgreSQL |
| --- | --- | --- |
| Identidad y sesión | Adaptar login, registro, perfil y guards. Esperar la resolución de la sesión. Cancelar o descartar respuestas obsoletas al salir o navegar. | Verificar credenciales, generar hashes, normalizar correo, aplicar unicidad compatible con `lower(correo)`, controlar la expiración y excluir hashes en las respuestas. |
| Tableros y membresías | Adaptar resúmenes de tablero y edición de rol. Actualizar la vista si cambia el acceso. | Resolver el alcance a partir de la cuenta autenticada. Proteger al creador. Crear tablero, membresía inicial y evento de creación como una operación atómica. |
| Listas y tarjetas | Sustituir resultados síncronos por estados pendiente, éxito, conflicto y error. Sincronizar posiciones tras cada confirmación. | Validar que el origen y destino pertenecen al mismo tablero, que están activos y que se respeta WIP. Bloquear recursos en orden estable y conservar posiciones únicas. Actualizar `fecha_actualizacion` en cambios de tarjeta. |
| Selectores y colaboración | Adaptar tipos de tarjeta, responsabilidades, etiquetas, checklist y comentarios. Gestionar asociaciones modificadas durante la edición. | Verificar pertenencia por membresía, unicidad de asociaciones y un checklist por tarjeta. Derivar el autor de sesión. Limpiar relaciones de etiqueta o responsables cuando proceda. |
| Búsqueda, historial y métricas | Mantener criterios al renderizar respuestas. Definir paginación y sincronización cuando el alcance lo requiera. | Autorizar lectura por tablero y rol. Registrar la actividad en la transacción de la operación. Calcular o devolver datos compatibles con el alcance general de las métricas. |

## Contrato, estado y errores

Defina DTO de solicitud y respuesta por flujo. Incluya solo los campos necesarios para la vista. Los cambios de nombre o correo deben preservar IDs internos. En Angular, indique carga, resultado vacío, guardado en curso y error. Trate de forma diferenciada la validación, sesión expirada, acceso denegado, recurso ausente y conflicto. Si una respuesta se pierde, confirme el estado persistido antes de repetir una mutación susceptible de duplicarse. La interfaz debe mantener o recuperar un estado coherente ante fallos parciales y respuestas tardías.

## PostgreSQL y transacciones

Configure el servicio mediante `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD` u otro mecanismo equivalente del entorno. Use un rol de aplicación limitado, mantenga credenciales fuera del repositorio y utilice una conexión por transacción. La identidad de los datos ficticios del seed se usa solo para pruebas SQL y su marcador de contraseña debe rechazarse en autenticación.

El [esquema](../../../database/schema.sql) aplica claves, obligatoriedad, unicidad y comprobaciones de fila. Las posiciones parten de cero y admiten huecos. V2.0 libera la posición de una tarjeta retirada y mantiene la de una tarjeta archivada sin retiro. El servidor deberá comprobar qué registros participan en WIP y respetar la unicidad incluso si hay filas archivadas. Para reordenar listas, bloquee el tablero. Para traslados, bloquee listas en orden fijo, compruebe capacidad y difiera la unicidad cuando se intercambien posiciones. Altas, traslados y cualquier operación que pueda aumentar la ocupación requieren validación en la misma transacción.

La FK de historial con tarjeta aplica `NO ACTION`. El esquema define tres acciones `ON DELETE CASCADE`. Al eliminar un registro de `checklists`, se eliminan sus filas de `items_checklist` por `id_checklist`. Al eliminar un registro de `miembros_tablero`, se eliminan sus filas de `asignaciones` por la FK `fk_asignaciones_miembro` sobre `(id_miembro, id_tablero)`. Al eliminar un registro de `etiquetas`, se eliminan sus filas de `tarjetas_etiquetas` por la FK `fk_tarjetas_etiquetas_etiqueta` sobre `(id_etiqueta, id_tablero)`. La estrategia para conservar auditoría bajo un retiro, eliminar físicamente tarjetas y gestionar relaciones referenciadas se acuerda en el [registro de decisiones](pending-decisions.md#decisiones-de-negocio). Consulte la [preparación de la base](../technical/installation.md#preparar-postgresql). [Modelo relacional PostgreSQL V3.0](https://lucid.app/lucidchart/154bcaa3-f36d-480f-bf3e-a319cf0d77dd/edit) · [DER V4.0](https://lucid.app/lucidchart/6fa2d66c-2ec3-4ebf-bc78-85c8aeff0499/edit#der) · [NestJS y bases de datos](https://docs.nestjs.com/techniques/database)

El [modelo V3.0](postgresql-model.md) describe los campos, transformaciones, claves compuestas, historial y protocolo WIP. La API sigue siendo responsable de autorizar las mutaciones y aplicar el protocolo en una sola transacción.
