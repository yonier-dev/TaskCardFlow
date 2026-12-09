# Modelo, conexión, transacciones y migraciones

Se consultaron las páginas vigentes y de archivo de los diagramas. El relacional V2.0 muestra DATE, posición ocupada y retiro lógico. El DER V3.0 representa categoría, prioridad y retiro. El [DDL versionado](../../../database/schema.sql) y el [contrato](../api-contract.md) gobiernan la implementación. [Modelo relacional](https://lucid.app/lucidchart/154bcaa3-f36d-480f-bf3e-a319cf0d77dd/edit) · [DER V3.0](https://lucid.app/lucidchart/6fa2d66c-2ec3-4ebf-bc78-85c8aeff0499/edit#der) · [Descripción versionada](../../../frontend/docs/integration/postgresql-model.md)

| DTO | Objetos y mapeo |
| --- | --- |
| User/Login | usuarios, hash interno y sesiones M01; foto nullable TEXT. |
| BoardSummary/Member/Person | tableros, miembros_tablero y usuarios; isCreator derivado. Person sin correo. |
| List/Wip | listas y conteo de tarjetas activas. Wip ilimitado null, available con piso cero. |
| Card/CardDetail | tarjetas, asignaciones, tarjetas_etiquetas y detalle de checklist/comentarios. DATE→medianoche UTC, prioridad SQL uppercase→UI, selectorsVersion del conjunto canónico. |
| Label | etiquetas, color hexadecimal canónico. |
| Checklist/Item/Comment | checklists, items_checklist, comentarios y autor de usuarios. Orden estable. |
| Activity/Metrics | historial con snapshot M02 y tarjeta opcional; agregación de listas/tarjetas activas. |

## Verificación real de solo lectura

Session Pooler 5432, socket cliente TLS con certificado autorizado, rol taskcardflow_app sin BYPASSRLS, 12 tablas, 12 PK, 18 FK, RLS en las 12, 13 políticas de public, trigger de tarjeta, cuatro cuentas con marcador de fixtures y cero creadores sin ADMIN en datos visibles. Historial concede SELECT/INSERT y carece de UPDATE/DELETE/TRUNCATE efectivos para el rol app. Se registraron 36 pares de rol de proveedor/tabla con al menos un grant SQL entre anon, authenticated y service_role. Esto no acredita acceso efectivo por HTTP. El interruptor de Data API desactivado es antecedente reportado. pg_stat_ssl devolvió false para el PID PostgreSQL consultado, así que queda pendiente corroborar la protección del tramo interno del proveedor; no invalida TLS verificado entre cliente y pooler. [Guía Supabase](../../../frontend/docs/integration/supabase.md)

## Scripts y protocolo

| Script | Uso |
| --- | --- |
| [schema.sql](../../../database/schema.sql) | DDL inicial para esquema vacío aislado; no reaplicar al entorno compartido. |
| [seed.sql](../../../database/seed.sql) | Fixtures ya observados; usar solo al preparar una copia aislada nueva. |
| [verify.sql](../../../database/verify.sql) | Catálogo/privilegios e integridad en solo lectura. Esta evaluación usó comprobaciones parciales con pg, no ejecutó este archivo completo. |
| [examples.sql](../../../database/examples.sql) | Ejemplos con escrituras y rollback, solo en copia aislada. |
| [tests.sql](../../../database/tests.sql) | Constraints, orden, retiro/cascadas y creador. Pendiente de ejecutar en aislamiento. |

En escritura usar un PoolClient para todo el BEGIN/COMMIT/ROLLBACK y release en finally. Bloquear sesión compartida → tablero FOR UPDATE → dependencias en orden. Revalidar estado y roles, calcular posiciones y cupo y registrar evento antes de confirmar. Consultas con parámetros separados, p. ej. `WHERE id_tablero = $1 AND id_usuario = $2`. Diferir unicidad al reordenar, usar la FK diferible al crear tablero y membresía, y READ ONLY REPEATABLE READ para snapshot coherente. Capturar tarjetas afectadas antes de cascadas de miembro o etiqueta; el trigger necesita UPDATE de tarjeta para modificar timestamp. El retiro libera cupo/posición y conserva referencias. Los locks y el token de selectores resuelven problemas distintos.

## Pendientes de KAN-37

**M01, sesiones.** UUID PK, id_usuario FK, creada_en/expira_en requeridas, revocada_en nullable, checks temporales e índice por usuario. Separar limpieza del rol app.

**M02, snapshot.** historial.actor_nombre VARCHAR(120) nullable para legado no verificable. Exigir nombre nuevo no blanco con la condición NOT VALID prevista en contrato. No inferir nombres antiguos.

Ambos cambios estaban ausentes. Crear migraciones versionadas con rol separado, probar en copia aislada, verificar grants efectivos y planificar respaldo/rollback. No se requiere migración para foto, tags, DATE, retiro, métricas o revisión de selectores. No se repite despliegue base. [KAN-37](../jira/KAN-37.md) · [Sección 9](../api-contract.md)
