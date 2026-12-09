# KAN-37 · BE-02 · Modelo relacional y base de datos

**COMPLETADA TÉCNICAMENTE.** M01/M02 se aplicaron y verificaron en Supabase PostgreSQL 17.12, según confirmó el responsable. La instalación nueva y actualización desde V2.0 se validaron en PostgreSQL 18.7. Los diagramas definitivos y sus páginas de archivo quedaron en sus documentos originales. Pendiente únicamente la publicación y el cierre formal por el equipo.

| Elemento | Resultado |
| --- | --- |
| Fuentes | Contrato V2.1 §§6/9, modelo original ac3053c y observación de Supabase en solo lectura. |
| M01 | [001_sesiones.sql](../../../database/migrations/001_sesiones.sql). PK UUID, FK a usuarios, tres instantes, dos CHECK e índice de usuario. RLS y SELECT/INSERT/UPDATE para taskcardflow_app. |
| M02 | [002_historial_actor_nombre.sql](../../../database/migrations/002_historial_actor_nombre.sql). Nombre histórico nullable para legado y CHECK NOT VALID para nuevas filas. Preserva privilegios existentes. |
| M03 | Conservado el trigger contractual. No hay DROP ni cambios de función. |
| Alcance REST | Sin endpoints nuevos. Prepara EP-02/03/05/06 y EP-37 y el escritor de eventos de KAN-47. |
| Estado remoto | 13 tablas, 75 columnas, 13 PK, 19 FK, 11 UNIQUE, 23 CHECK y RLS en las 13. Recuentos de 48 registros base conservados y huella de historial previa/posterior idéntica, según la verificación comunicada por el responsable. El rol de ejecución compartido taskcardflow_app sigue restringido y solo puede leer e insertar en historial. |
| Validación | Instalación limpia y actualización desde ac3053c pasaron con fixtures y 21 rechazos esperados en cada ruta. Los volcados de esquema coincidieron; recuentos y huellas de las filas de las 12 tablas base se conservaron. Se probaron RLS y grants con roles ficticios de proveedor. Supabase PostgreSQL 17.12 comprobado en READ ONLY; las migraciones no usan características exclusivas de 18. |

El runbook incluye instalación nueva, actualización, verificación, prueba de conservación exacta del historial y recuperación. [Runbook de migraciones](../../../database/migrations/README.md)

## Evidencia de cierre

- [DER Chen V4.0](https://lucid.app/lucidchart/6fa2d66c-2ec3-4ebf-bc78-85c8aeff0499/edit#der) y [modelo relacional PostgreSQL V3.0](https://lucid.app/lucidchart/154bcaa3-f36d-480f-bf3e-a319cf0d77dd/edit#page1). Las versiones DER V3.0 y relacional V2.0 se conservaron como páginas de archivo en los mismos documentos.
- [Verificación posterior comunicada](../../../database/migrations/README.md#aplicación-y-verificación-en-supabase). Los recuentos no equivalen a una comparación íntegra del contenido remoto. No se dispone aquí de evidencia de un respaldo de la base.
- La implementación funcional de autenticación y gestión de sesiones pertenece a KAN-38 y sigue fuera de esta entrega.
