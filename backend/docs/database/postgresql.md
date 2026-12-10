# Modelo, conexión, transacciones y migraciones

El [DDL versionado](../../../database/schema.sql) y el [contrato](../api-contract.md) rigen la implementación. El modelo relacional PostgreSQL V3.0 tiene 13 tablas y 75 columnas. La página vigente de cada diagrama conserva su enlace original. [Modelo relacional V3.0](https://lucid.app/lucidchart/154bcaa3-f36d-480f-bf3e-a319cf0d77dd/edit#page1) · [DER Chen V4.0](https://lucid.app/lucidchart/6fa2d66c-2ec3-4ebf-bc78-85c8aeff0499/edit#der)

| DTO | Objetos y mapeo |
| --- | --- |
| User/Login | usuarios, hash interno y sesiones M01; foto nullable TEXT. |
| BoardSummary/Member/Person | tableros, miembros_tablero y usuarios; isCreator derivado. Person sin correo. |
| List/Wip | listas y conteo de tarjetas activas. Wip ilimitado null, available con piso cero. |
| Card/CardDetail | tarjetas, asignaciones, tarjetas_etiquetas y detalle de checklist/comentarios. DATE→medianoche UTC, prioridad SQL uppercase→UI, selectorsVersion del conjunto canónico. |
| Label | etiquetas, color hexadecimal canónico. |
| Checklist/Item/Comment | checklists, items_checklist, comentarios y autor de usuarios. Orden estable. |
| Activity/Metrics | historial con snapshot M02 y tarjeta opcional; agregación de listas/tarjetas activas. |

## Línea base antes de M01/M02

Session Pooler 5432, socket cliente TLS con certificado autorizado, rol taskcardflow_app sin BYPASSRLS, 12 tablas, 12 PK, 18 FK, RLS en las 12, 13 políticas de public, trigger de tarjeta, cuatro cuentas con marcador de fixtures y cero creadores sin ADMIN en datos visibles. Historial concede SELECT/INSERT y carece de UPDATE/DELETE/TRUNCATE efectivos para el rol app. Se registraron 36 pares de rol de proveedor/tabla con al menos un grant SQL entre anon, authenticated y service_role. Esto no acredita acceso efectivo por HTTP. El interruptor de Data API desactivado es antecedente reportado. pg_stat_ssl devolvió false para el PID PostgreSQL consultado, así que queda pendiente corroborar la protección del tramo interno del proveedor; no invalida TLS verificado entre cliente y pooler. [Guía Supabase](../../../frontend/docs/integration/supabase.md)

## Scripts y protocolo

| Script | Uso |
| --- | --- |
| [schema.sql](../../../database/schema.sql) | DDL inicial para esquema vacío aislado; no reaplicar al entorno compartido. |
| [seed.sql](../../../database/seed.sql) | Fixtures ya observados; usar solo al preparar una copia aislada nueva. |
| [verify.sql](../../../database/verify.sql) | Catálogo/privilegios e integridad en solo lectura. Pasó completo en los dos recorridos de PostgreSQL 18.7; Supabase solo se inspeccionó con consultas READ ONLY. |
| [examples.sql](../../../database/examples.sql) | Ejemplos con escrituras y rollback, solo en copia aislada. |
| [tests.sql](../../../database/tests.sql) | Constraints, orden, retiro/cascadas y creador. Ejecutado en los dos recorridos aislados, con 21 rechazos esperados en cada uno. |

En escritura usar un PoolClient para todo el BEGIN/COMMIT/ROLLBACK y release en finally. Bloquear sesión compartida → tablero FOR UPDATE → dependencias en orden. Revalidar estado y roles, calcular posiciones y cupo y registrar evento antes de confirmar. Consultas con parámetros separados, p. ej. `WHERE id_tablero = $1 AND id_usuario = $2`. Diferir unicidad al reordenar, usar la FK diferible al crear tablero y membresía, y READ ONLY REPEATABLE READ para snapshot coherente. Capturar tarjetas afectadas antes de cascadas de miembro o etiqueta; el trigger necesita UPDATE de tarjeta para modificar timestamp. El retiro libera cupo/posición y conserva referencias. Los locks y el token de selectores resuelven problemas distintos.

## Migraciones aplicadas

**M01, sesiones.** UUID PK, id_usuario FK, creada_en/expira_en requeridas, revocada_en nullable, checks temporales e índice por usuario. Separar limpieza del rol app.

**M02, snapshot.** historial.actor_nombre VARCHAR(120) nullable para legado no verificable. Exigir nombre nuevo no blanco con la condición NOT VALID prevista en contrato. No inferir nombres antiguos.

El responsable confirmó M01 y M02 aplicadas y verificadas en Supabase PostgreSQL 17.12. La instalación nueva y la actualización pasaron en PostgreSQL 18.7 local. El recuento de 48 registros base se conservó y la huella del historial anterior y posterior coincidió. Los recuentos no acreditan igualdad de contenido para todas las tablas. [Resultados y alcance de las comprobaciones](../../../database/migrations/README.md#aplicación-y-verificación-en-supabase)

## Diagramas vigentes

El DER Chen V4.0 incorpora SESION y el vínculo de cada sesión con un único USUARIO. La participación del usuario es de cero a muchas sesiones. Actor_Nombre se añade a HISTORIAL y puede faltar en el legado. La FK física id_usuario de sesiones se representa mediante la relación conceptual.

El modelo relacional V3.0 incorpora las cinco columnas de sesiones, PK UUID con gen_random_uuid(), FK obligatoria sin cascada, los checks temporales, ix_sesiones_usuario y la política del rol compartido. Historial incorpora actor_nombre VARCHAR(120), nullable para legado, con ck_historial_actor_nombre NOT VALID. Las relaciones compuestas y tarjetas_fecha_actualizacion se conservan. NestJS debe actualizar filas de tarjetas afectadas por cambios reales para activar el trigger, sin reescribir no-ops.

Las páginas anteriores están archivadas dentro de los mismos documentos. [Archivo DER V3.0](https://lucid.app/lucidchart/6fa2d66c-2ec3-4ebf-bc78-85c8aeff0499/edit#P1-TjQ2fAk3o) · [Archivo relacional V2.0](https://lucid.app/lucidchart/154bcaa3-f36d-480f-bf3e-a319cf0d77dd/edit#A1-TqzIo5g6b) · [Cierre técnico KAN-37](../jira/KAN-37.md)
