# KAN-33 · ST08 · Historial y métricas REST

En el corte histórico, se implementó en el árbol de trabajo de yonier sobre 1df0c1c, base compartida con la referencia local de origin/main. Angular REST cubre **37/38** operaciones localmente y **35/38** en esa base. EP-24 seguía pendiente en ese corte. Los PR #27 y #29 publicaron ST08 y ST05 respectivamente. La [regresión ST09](09-integrated-acceptance.md) verificó la cobertura vigente de 38/38 en main. [Trazabilidad REST](../rest-traceability.md)

| Operación | Comportamiento Angular |
| --- | --- |
| EP-37 · Historial | GET protegido al abrir el diálogo. Conserva orden, eventos de tarjetas retiradas y el nombre histórico del actor. Muestra «Nombre histórico no disponible» si el nombre es null. |
| EP-38 · Métricas | GET protegido al abrir el diálogo. Presenta total y filas del servidor, incluidas listas con cero tarjetas. La distribución porcentual se calcula respecto al total. Completadas y En curso conservan su valor null en el contrato, pero se retiran de la presentación. Las métricas son independientes de los filtros. |

Los diálogos existentes ofrecen carga, error con reintento y un estado para resultados vacíos. Solo se solicita un informe con rol ADMIN confirmado sobre el tablero activo. Si la API rechaza el acceso, Angular revalida el tablero. Cerrar el diálogo o cambiar de tablero o sesión descarta la lectura correspondiente. Demo conserva la consulta en memoria y adopta el rediseño de los indicadores básicos.

## Validación

- TypeScript del frontend y builds Angular Demo y REST aprobados.
- Suite Angular de tableros con 12 pruebas aprobadas, incluidas tres nuevas de ST08. Verifican rutas, Bearer, roles, carga, reintento, orden, nulidad y cancelación.
- Prueba HTTP puntual contra NestJS y PostgreSQL aislado con TLS. EP-37 y EP-38 respondieron correctamente para ADMIN, con 403 para MIEMBRO y OBSERVADOR, 401 sin sesión y 409 para el tablero archivado. Se verificaron el nombre histórico tras renombrar la cuenta, un evento de tarjeta retirada, una fila de lista vacía y los indicadores nulos. El primer intento de preparar tarjetas recibió 400 por omitir description. Con description null el recorrido pasó.
- La aceptación integral de los diálogos REST permanece dentro de ST09; las comprobaciones manuales de este corte se registran a continuación. Se reutilizó la evidencia backend ya versionada y la validación de este corte quedó en el entorno local.

Para repetir la suite Angular específica desde la raíz:

```sh
(cd frontend && node --import ./tests/audit/load-typescript.mjs --test tests/audit/rest-boards.test.ts)
(cd frontend && npx --no-install tsc --noEmit -p tsconfig.app.json && npm run build && npm run build -- --configuration rest)
git diff --check
```

## Rediseño del panel de métricas

Fecha: 10 de diciembre de 2026.

Implementación manual por Yonier Vega con asistencia de ChatGPT,
sin nuevas ejecuciones de Codex para el rediseño.

Se separaron componente, plantilla y estilos. Se añadieron
indicadores generales, gráfica circular CSS, distribución
porcentual, capacidad WIP, asignaciones, carga por responsable
y prioridades.

No se modificaron backend, contrato REST, esquema PostgreSQL,
migraciones ni dependencias para este rediseño.

### Validación manual reportada por Yonier

Historial REST: 5/5 comprobaciones aprobadas.
Métricas REST antes del rediseño: 5/5 comprobaciones aprobadas.

Validación posterior al rediseño:

| Comprobación | Resultado |
| --- | --- |
| Apertura y dimensiones del diálogo | Aprobada |
| Gráfica circular y cantidades reales | Aprobada |
| Porcentajes de distribución | Aprobada |
| Límites WIP | Aprobada |
| Actualización de carga al asignar | Aprobada |
| Actualización al retirar responsable | Aprobada |
| Actualización de prioridades | Aprobada |
| Tarjeta con varios responsables | Aprobada |
| Resolución móvil | Aprobada |
| Métricas básicas en Demo | Aprobada |
| Denegación a MIEMBRO y OBSERVADOR | Aprobada |

Resultado: 11/11 comprobaciones del rediseño aprobadas.

### Regresión posterior al rediseño

| Verificación | Resultado |
| --- | --- |
| TypeScript | Aprobado |
| Build Angular REST | Aprobado, 3.854 s |
| Build Angular Demo | Aprobado, 3.599 s |
| Suite frontend | 79 pruebas: 77 aprobadas, 0 fallidas, 2 omitidas |
| Duración de la suite | 19.81 s |
| git diff --check previo al cierre documental | Sin errores |

Las dos pruebas omitidas corresponden a ST04 y ST06 conectadas
con PostgreSQL aislado. Sus ejecuciones anteriores tienen
evidencia propia; no se repitieron en este corte.

Comando ejecutado desde frontend:

```sh
node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/*.test.ts
```

### Limitaciones y pendientes

- Las métricas ampliadas proceden del último contexto EP-11
  disponible, no de nuevos campos de EP-38.
- Las métricas avanzadas están limitadas al modo REST.
- El progreso global de checklist no está implementado.
- No se añadieron pruebas unitarias específicas para todos
  los cálculos visuales nuevos; existe validación manual.
- Pendiente publicación de ST08 y aceptación transversal ST09.
- EP-24 sigue pendiente.
