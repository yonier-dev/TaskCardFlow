# Matriz funcional KAN-21 a KAN-32

Para A01–A15 ejecutar `node tests/audit/run.mjs` desde `frontend/` con las dependencias del lock instaladas. A04–A13 comparten un escenario con cuentas y tableros ficticios. Node cuenta una prueba más por el contenedor. Los totales de auditoría se refieren a filas.

| ID · Jira | Tipo | Precondición y operación | Resultado esperado y observado | Estado |
| --- | --- | --- | --- | --- |
| A01 · 21 | Estática | Comparar manifest, lock y resolución | Dependencias directas concordantes | APROBADA |
| A02 · 22 | Estática | Validar inventario y recursos del proyecto | 44 variantes y un frame auxiliar, IDs únicos, SVG y WOFF2 locales | APROBADA |
| A03 · 23 | Servicio | Registrar correos inválidos, nombres blancos/largos y contraseña vacía | Rechazo sin crear cuenta. La base aceptaba las cuatro entradas | APROBADA |
| A04 · 23 | Integración | Registrar, repetir alta concurrente y alternar inicio y cierre | Una sola alta, rechazo de credenciales inválidas y cierre de sesión | APROBADA |
| A05 · 24 | Integración | Crear, renombrar, archivar y restaurar tablero | Nombres inválidos e IDs inexistentes rechazados. Acceso tras restaurar | APROBADA |
| A06 · 25 | Integración | Incorporar usuarios, cambiar roles, duplicar alta y retirar creador | Duplicados y usuario ausente rechazados. Creador protegido | APROBADA |
| A07 · 26 | Integración | Editar identidad, probar correo duplicado/inválido y cambiar contraseña | ID y roles estables. Inicio con contraseña actualizada | APROBADA |
| A08 · 27 | Integración | Crear tres listas y probar límites inválidos | WIP cero/negativo/fraccionario/fuera de rango rechazado. Lista vacía y aislamiento | APROBADA |
| A09 · 28 | Integración | Crear y editar tarjetas, introducir título vacío/largo | Validación y posición conservada | APROBADA |
| A10 · 30–31 | Integración | Asociar responsables y etiquetas, duplicados, IDs foráneos, fechas, checklist y comentarios | Se validan relaciones y fecha. Progreso y autor correctos | APROBADA |
| A11 · 29, 32 | Integración | Mover, reordenar, filtrar y reducir/llenar WIP | Sin pérdida ni duplicados. WIP completo, rechazo de destinos archivados o ajenos | APROBADA |
| A12 · 25, 28, 31–32 | Integración | Usar tres sesiones, probar mutaciones directas y retirar miembro asignado | Roles limitados, tablero ajeno oculto y asignación retirada | APROBADA |
| A13 · 31–32 | Integración | Eliminar etiqueta asociada y retirar tarjeta | Relaciones depuradas, autor y orden correctos, historial conservado y aislado | APROBADA |
| A14 · 32 | Rendimiento | Filtrar 100, 500 y 1000 tarjetas sintéticas | Conteos correctos. Valores en [rendimiento](06-performance.md) | APROBADA |
| A15 · 22 | Estática | Calcular luminancia de borde y fondos a partir de CSS | Contraste de al menos 3:1 y uso del token en campos | APROBADA |
| B01 · 21 | CLI | `npm ci --dry-run --ignore-scripts` con copias aisladas de manifest y lock | Resolución correcta sin alterar dependencias instaladas | APROBADA |
| B02 · 21 | CLI | `npm run build` y consulta a localhost:4200 | Build sin aviso de presupuesto y HTTP 200 | APROBADA |
| B03 · 21–23 | Navegador | Enviar registro vacío, registrar, entrar y recargar Kanban | Error comprensible, acceso válido y redirección al recargar. Consola observada sin avisos | APROBADA |
| B04 · 24, 27–32 | Navegador | Crear tablero/lista WIP, mover con teclado, etiquetar, completar ítem, comentar, filtrar y archivar/restaurar | Datos conservados tras restaurar tablero y lista. Filtros bloquean el movimiento | APROBADA |
| B05 · 25, 32 | Navegador | Tres cuentas en un tablero, buscar como MIEMBRO y OBSERVADOR | Ambos consultan tarjetas. Historial y movimiento reservados a ADMIN | APROBADA |
| B06 · 22–32 | Navegador | 26 estados × 7 tamaños y cierre de edición con Escape | 182 mediciones sin desbordamiento horizontal de página observado. Foco restaurado al cerrar | APROBADA |
| B07 · 21 | CLI | `npm audit --json` | 0 avisos en el lock auditado | APROBADA |
| B08 · 29 | Navegador | A 1180 × 740, arrastrar «Diseñar login» hacia En progreso y después soltar fuera del tablero | Primer movimiento aplicado, segundo descartado y tarjeta conservada | APROBADA |
| B09 · 21–32 | CLI | Ejecutar la suite con `--coverage` | Informe real de V8 por cada módulo cargado. Ver [validación](08-final-validation.md) | APROBADA |
| P01 · 21 | Compatibilidad | Instalación completa desde cero o ejecución nativa Windows/macOS | Se usó WSL y resolución en seco | NO EJECUTADA |
| P02 · 26 | Navegador | Archivos válido, inválido y mayor de 2 MB. Confirmación de contraseña | Se abrió cada diálogo. Flujo de archivos y confirmación pendientes | NO EJECUTADA |
| P03 · 29 | Navegador | Cancelar un arrastre en curso con Escape y repetir con tacto | Se probaron arrastre con ratón, cancelación fuera y alternativa por teclado | NO EJECUTADA |
| P04 · 22–32 | Accesibilidad | Zoom, lector de pantalla y recorrido exhaustivo Tab/Shift+Tab | Se realizaron comprobaciones puntuales de teclado y contraste | NO EJECUTADA |
| P05 · 21–32 | Herramientas | Medir Lighthouse | Lighthouse local no disponible | BLOQUEADA |

B04 ejercita el ciclo de vida con las listas iniciales y una adicional. A08 crea tres listas desde el servicio. B05 y A06/A12 cubren colaboración, revocación y rechazo de mutaciones. A10–A13 prueban integridad. A03, A08–A11 y los estados vacíos del navegador cubren casos extremos seleccionados.
