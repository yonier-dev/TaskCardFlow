# Recorridos funcionales

El frontend dispone de estos flujos mediante mocks. Las operaciones y reglas normativas están en el [contrato](../api/rest-v2.1.md).

| Módulo | Rutas | Reglas de uso |
| --- | --- | --- |
| Identidad y perfil | EP-01–06 | Registro, login, logout, datos propios, foto, cambio de correo y contraseña con revocación. |
| Tableros y Kanban | EP-07–11 | Inventario por pertenencia, creador, archivo y restauración; vista agrupada coherente con WIP, directorio y catálogo. |
| Miembros | EP-12–15 | Gestión ADMIN; alta por correo; objetivo por userId, vínculos por id de membresía. |
| Listas | EP-16–19 | Archivadas visibles A/M; administración A; categoría solo lectura y sin pérdida de hijos. |
| Tarjetas | EP-20–23 | Detalle con checklist/comentarios, texto A/M, retiro lógico ADMIN. |
| Movimiento y WIP | EP-24 y reglas compartidas con altas/archivo | Ancla, autoancla sin cambios, cupo de admisión y coherencia de listas. |
| Selectores y etiquetas | EP-25–28 | Reemplazo bajo If-Match; catálogo independiente, vínculos intra-tablero, prioridad y vencimiento. |
| Checklist y comentarios | EP-29–36, lectura EP-20 | ADMIN gestiona estructura; A/M marcan y comentan. |
| Búsqueda e historial | EP-11/37, evento F64 | Búsqueda y filtros en Angular; historial ADMIN, snapshot de actor y eventos atómicos. |
| Métricas | EP-38 | ADMIN activo, totales de tarjetas activas y filas incluso vacías. Null para indicadores semánticos aún sin datos. |

Las siete ampliaciones reservadas requieren confirmación oficial. [Guías Jira y responsables](../archive/backend-planning/current-status.md) · [Integración Angular](../integration/angular-http.md)
