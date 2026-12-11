# ST05 · Movimiento de tarjetas por REST

ST05 conecta **EP-24** en Angular en main mediante PR #29, merge `f213062` y commit `2f86fd6`. NestJS y Angular alcanzan **38/38** en main. El movimiento original llegó en el PR #26 y la corrección KAN-44 (`191a150`) en el PR #28 (`e27f4cc`). La rama de trabajo parte de ese merge y conserva el rediseño responsive del PR #27. La aceptación manual local de los recorridos reportados está completada. La [regresión ST09](09-integrated-acceptance.md) documenta la aceptación transversal. [KAN-44](../../jira/KAN-44.md) · [Trazabilidad REST](../rest-traceability.md)

## Flujo

1. El diálogo y el arrastre resuelven el destino y el ancla activa. `beforeId: null` indica el final. En el arrastre, las dos mitades de una tarjeta determinan si se inserta antes o después de ella.
2. `KanbanState.moveCard` usa el snapshot vigente para comprobar ámbito, permiso, origen, destino, ancla, WIP y orden idéntico. El bloqueo de escrituras se mantiene durante la petición y la reconciliación. El servidor aplica las reglas bajo transacción.
3. `CardsHttp.move` envía un PATCH autenticado con `sourceId`, `destinationId` y `beforeId`. Adapta `MoveResult` conservando orden, listas vacías, selectores y WIP.
4. `BoardsState` invalida lecturas anteriores y consulta EP-11. El tablero adopta esa instantánea completa para evitar duplicados si otras operaciones concurrentes afectaron listas ausentes de MoveResult. Angular conserva las listas y tarjetas que siguen presentes por ID. Un cambio de tablero o sesión invalida respuestas tardías.
5. Los conflictos de origen/ancla y los resultados inciertos provocan reconciliación y requieren una nueva elección. Un 401 revoca el ámbito de sesión por el interceptor. Cada intención válida produce como máximo un PATCH.

## Validación automatizada en WSL Arch Linux

| Comprobación | Resultado |
| --- | --- |
| Suite frontend | 94 aprobadas, 0 fallidas, 3 omitidas. |
| ST05 en la suite frontend | 17 pruebas específicas aprobadas con dobles HTTP y lógica de interacción. |
| ST05 conectado | 1 aprobada, 0 fallidas, 0 omitidas. Incluye una respuesta perdida después de una escritura confirmada en el servidor. |
| Regresión ST06 conectada | 1 aprobada, 0 fallidas, 0 omitidas. |
| TypeScript | Aprobado con `--noEmit -p tsconfig.app.json`. |
| Build Demo de producción | Aprobado, 351,99 kB iniciales y sin advertencias. |
| Build REST de producción | Aprobado, 352,00 kB iniciales y sin advertencias. |
| `git diff --check` | Aprobado. |

La suite sin fixtures omite los casos conectados. ST05 y ST06 se ejecutaron por separado contra NestJS recién compilado y PostgreSQL local desechable. El runner de ST05 se ejecuta desde la raíz con `KAN33_FIXTURE_PORT=39175 bash frontend/tests/integration/run-movement-rest-local.sh`. La prueba verifica la identidad del fixture antes de registrar cuentas o modificar datos.

## Aceptación manual

1. Configura REST local con el [arranque del README](../../../README.md#ejecución-con-dos-terminales) y una base aislada. Crea un tablero activo con una lista sin límite, una lista vacía y una lista llena. Prepara cuentas ADMIN, MIEMBRO y OBSERVADOR.
2. En escritorio como ADMIN, mueve una tarjeta desde el asa al inicio, entre dos tarjetas y al final. Traslada a la lista vacía y vacía la lista de origen. Comprueba el indicador, orden, WIP y persistencia al recargar. Confirma un solo PATCH por movimiento efectivo en la pestaña Red.
3. Reordena en una lista llena y saca una tarjeta de una sobreocupada. Intenta entrar en una lista llena. Suelta sobre la propia tarjeta, fuera de las listas y cancela con Escape. Comprueba que los gestos cancelados o sin cambios conservan orden e historial.
4. Abre **Opciones de tarjeta → Mover tarjeta** con teclado. Comprueba foco inicial, selección de lista y posición, confinamiento de foco, cancelación con Escape y regreso del foco al menú de la tarjeta después de confirmar. Repite con los datos de móvil real o emulación táctil. Comprueba que la distribución vertical, el desplazamiento y los controles siguen siendo utilizables.
5. Comprueba que MIEMBRO y OBSERVADOR carecen de controles de movimiento. Verifica que los recursos archivados quedan fuera del flujo. Con dos sesiones ADMIN, mueve la tarjeta o elimina el ancla desde la otra sesión y confirma el borrador obsoleto. Comprueba el mensaje, la relectura y la necesidad de elegir de nuevo.
6. En una sesión aislada, prueba pérdida de conexión y cierre de sesión durante el movimiento. Comprueba que la interfaz evita duplicados y que el estado de otro tablero permanece coherente. Repite una pasada de movimiento Demo desde su asa y diálogo.

La aceptación manual reportada cubre interacción, diálogo, teclado y emulación móvil. La certificación en dispositivos físicos y la aceptación integral de accesibilidad siguen pendientes. El rechazo POSITION_LIMIT se verifica con un doble HTTP. ST09, KAN-34 y KAN-35 conservan su aceptación propia.

## Pulido visual de ST05

Responsable: Yonier Vega.
Entorno: WSL Arch Linux y Brave.

- Icono SVG de movimiento en cuatro direcciones.
- Icono de traslado en el menú contextual.
- Estados hover, active y focus-visible.
- Diálogo Tokyo Night con selectores radio nativos.
- Identificación de tarjeta y lista de origen.
- Indicador de ocupación y disponibilidad WIP.
- Selección visual de posición mediante anclas existentes.
- Imagen flotante personalizada durante el arrastre.
- Atenuación del origen y resaltado del destino.
- Indicadores de inserción y destinos bloqueados.
- Preferencias de movimiento reducido.
- Movimiento táctil mediante diálogo, sin arrastre táctil nativo.
- Separación de estilos sin modificar presupuestos Angular.

No se modificaron el backend, PostgreSQL ni el contrato EP-24.

### Evidencia manual

| Recorrido | Resultado reportado |
| --- | ---: |
| Integración funcional original | 15/15 |
| Iconos y menú contextual | 6/6 |
| Rediseño del diálogo | 10/10 |

Total explícitamente registrado: 31/31 comprobaciones,
con posibles solapamientos.

El responsable dio por terminado el pulido del arrastre
y aceptó el movimiento móvil mediante diálogo.
No se dispone de confirmación individual de las doce
comprobaciones adicionales de arrastre.

### Regresión posterior al pulido

- 97 pruebas registradas.
- 94 aprobadas, 0 fallidas y 3 omitidas.
- 17 pruebas específicas ST05 aprobadas.
- Duración: 19,55 segundos.
- TypeScript: correcto.
- Git diff --check: correcto.

Las pruebas conectadas ST04, ST05 y ST06 se omitieron
en esta regresión estándar. Se conserva la evidencia
aislada anterior de ST05 y ST06.

### Compilación después de separar estilos

| Indicador | Demo | REST |
| --- | ---: | ---: |
| Bundle inicial | 351,99 kB | 352,00 kB |
| Transferencia estimada | 91,88 kB | 91,87 kB |
| Board context | 144,07 kB | 144,06 kB |
| Tiempo de build | 3,980 s | 4,191 s |
| Advertencias | 0 | 0 |

TypeScript y git diff --check aprobados nuevamente.

La advertencia de presupuesto CSS se resolvió separando
card-movement.css y card-movement-choices.css,
sin aumentar los límites de Angular.

### Rendimiento del filtro

| Tarjetas | Mediana |
| --- | ---: |
| 100 | 0,0844 ms |
| 500 | 0,4368 ms |
| 1000 | 0,8215 ms |

### Pendientes

- Integración de ST05 en main.
- Aceptación transversal ST09.
- Compatibilidad en dispositivos físicos y navegadores objetivo.
- Auditoría formal de accesibilidad.
- Despliegue y verificación del entorno objetivo.
