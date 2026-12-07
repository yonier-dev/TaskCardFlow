# Arquitectura y seguridad

| Jira | Inventario inspeccionado |
| --- | --- |
| 21 | Angular, TypeScript, lock, rutas perezosas y guards de sesión y tablero activo |
| 22 | Tokens, catálogo, estilos, navegación y diálogo reutilizables, SVG e Inter Variable locales |
| 23 | Formularios reactivos, control de envío, cancelación del login y AuthMock |
| 24 | Mis tableros, BoardsMock y modelo de tablero |
| 25 | Diálogo de miembros, roles y permisos en BoardsMock |
| 26 | Perfil, lectura local de foto, identidad estable y formulario de contraseña |
| 27 | Kanban, formularios, ListsMock y modelos de lista |
| 28–30 | Diálogos de tarjeta, CardsMock, movimiento, orden, WIP, responsables y fechas |
| 31 | Componentes de etiquetas y actividad, modelos y servicios de colaboración |
| 32 | Proyección card-search, panel board-history y almacén HistoryMock |

Los servicios usan signals. CardsMock escucha el borrado de etiquetas y el retiro de miembros mediante suscripciones con `takeUntilDestroyed`. El historial depende de autenticación y registra desde servicios. La consulta autorizada pasa por BoardsMock, con el almacén interno en el mismo proceso del navegador. La estructura inspeccionada carece de un ciclo en estas dependencias. El acceso directo al DOM se usa para foco y geometría del arrastre. Los formularios y diálogos compartidos evitan duplicaciones; Kanban concentra las responsabilidades descritas en H04.

La búsqueda estática no encontró `innerHTML`, omisiones explícitas de sanitización ni escrituras en `localStorage` o `sessionStorage`. Los textos de usuario se interpolan. La foto usa FileReader, MIME JPEG/PNG/WebP y 2 MiB como máximo. El servidor tendrá que verificar contenido real y tamaño. `npm audit --json` devolvió 0 avisos, sin aplicar correcciones al lock.

El hash de demostración, los guards y las restricciones del mock son funcionales dentro del navegador. La verificación segura de credenciales y los controles de autorización son responsabilidad del backend. La [matriz REST](07-api-readiness.md) detalla qué validaciones deben trasladarse.
