# Sustitución progresiva de mocks

[app.config.ts](../../../frontend/src/app/app.config.ts) registra HttpClient; los componentes aún usan mocks. Mantener signals, formularios, rutas, selección y foco, y cambiar la frontera de datos por corte. [Contrato y 69 unidades](../api-contract.md) · [Consumidores por unidad](../rest-v2-evidence/10-coverage-matrix.md)

El [diseño ST-06](../../../frontend/docs/integration/rest-integration.md) y el [plan KAN-33](../../../frontend/docs/integration/kan-33-rollout.md) detallan proveedores, estados, activación por disponibilidad y pruebas. Los siguientes puntos resumen el objetivo completo del contrato.

1. Identidad: servicios de sesión, interceptor Bearer solo para la API y guard. Tratar 401 protegido de manera distinta de login inválido y 403 CURRENT_PASSWORD_INVALID. Mantener token en memoria. Perfil agrega contraseña actual condicional, preserva previsualización y redirige al confirmar cambio de contraseña.
2. Tableros y Kanban: mapear Card[] por lista, respetar orden y conservar listas vacías. Separar Person y Member. Refrescar roles y ámbitos tras baja, archivo y restauración. Un 404 de hijo no implica abandonar el tablero sin comprobar acceso.
3. Tarjetas y colaboración: aplicar MoveResult por lista y WIP real; PATCH disperso; If-Match del borrador desde su apertura. Ante 412 releer sin perder borrador y confirmar reaplicación. Refrescar catálogo y tarjetas tras cascadas y recalcular progreso de ítems.
4. Búsqueda e informes: conservar búsqueda local sobre datos completos, OR dentro del criterio, AND entre criterios y hoy de navegador. Mantener métricas fuera del filtro y null para indicadores semánticos/actor legado donde se especifica.
5. Efectos asíncronos: manejar 204 sin JSON, invalidar lecturas anteriores a una mutación y a cambios de sesión/tablero. Pausar polling cuando no se muestra vista, no sobrescribir borrador ni reintentar automáticamente escrituras de resultado incierto.

Validar el flujo con A/M/O y cuenta ajena. No usar Data API ni conexión PostgreSQL desde Angular. [KAN-48](../jira/KAN-48.md) · [Cobertura y brechas de DTO del bloque A](kan-48/README.md)
