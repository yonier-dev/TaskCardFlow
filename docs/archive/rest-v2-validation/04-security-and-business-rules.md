# Seguridad, permisos y reglas de negocio

## Permisos y recursos

V2.0 conserva la política efectiva de Angular para los flujos actuales: todos los miembros del tablero activo leen Kanban, detalle y directorio mínimo; A administra membresías, listas, WIP, movimiento, retiro, selectores y estructura de checklist; A/M escriben texto de tarjeta, completan ítems y comentan. O lee. A/M pueden ver listas archivadas, solo A restaura. Solo A lee correos de los miembros, historial y métricas. La protección del creador aplica incluso si hay otros administradores. V1.1 era más permisiva en varias operaciones. [Matriz efectiva](../rest-v2-evidence/04-permissions.md) · [Guards](../../../frontend/src/app/core)

Usar membresía actual por tablero y no confiar en un rol dentro del token. Resolver cadena tarjeta→lista→tablero y las relaciones para ítem, checklist, etiqueta y asignación. Validar destino y ancla en el mismo tablero sin revelar existencia de recursos ajenos. El DDL demuestra que los vínculos no pueden cruzar tableros, pero no autoriza llamadas ni protege por sí solo datos de usuarios. Definir de forma uniforme 404 de recurso ajeno, 403 de rol insuficiente y 409 de archivo para miembro actual cuando una operación requiere estado activo. Una tarjeta retirada queda fuera del detalle activo; solo historial autorizado conserva la referencia. Corregir M.

## Identidad, sesiones y perfil

- JWT con algoritmo fijado, emisor, audiencia y caducidad exigidos. `sub` y `sid` deben corresponder a usuario y sesión guardados. Chequear revocación y vencimiento persistente en cada solicitud protegida. Descartar token ante la caducidad y evitar registrar el encabezado Bearer. §2 cubre una parte de estos requisitos. Corregir H, I y U.
- Scrypt asíncrono con sal aleatoria distinta, comparación constante y parámetros versionados. N=32768/r=8/p=3 es opción documentada, su memoria y latencia se deben medir con el presupuesto real de Node. Limitar concurrencia y frecuencia por fuente y cuenta, sin revelar existencia del usuario en login. Rechazar marcadores de seed. Acotar contraseña por unidades bien definidas y no recortarla.
- Una reautenticación fallida con sesión válida debe preservar el diálogo actual. El formulario de cambio de contraseña hoy avisa y enfoca la credencial actual. Al revocar todas las sesiones tras cambio, informar después de 204 y pedir nuevo ingreso. El correo revoca otras sesiones según §2, y debe aclararse si la actual permanece. Evitar carrera que permita crear sesión después de verificar una credencial ya rotada.
- Data URL solo propia en la fase inicial. Validar tamaño antes y después de decodificar, tipo y estructura, dimensiones y memoria. Configurar proxy/parsers de las rutas y evitar logs de cuerpo. Alinear con la previsualización local, que solo compara MIME y tamaño del archivo. [Perfil](../../../frontend/src/app/features/profile/profile.ts#L74) · [Login y cambio en mock](../../../frontend/src/app/mocks/auth.mock.ts#L53)

## Transacciones y consistencia

| Regla | Requisito verificable y caso límite |
| --- | --- |
| Tablero y creador | Insertar tablero y membresía ADMIN en una transacción con evento. Probar rechazo de degradación/retiro del creador si hay otro ADMIN. Confirmar antes de responder. |
| Patrón de bloqueo | El bloqueo inicial de tablero de §5 es suficiente como arranque simple si toda mutación relevante lo respeta, revalida identidad/estado adentro y usa siempre el mismo PoolClient. La conexión de solo lectura agrupada mantiene una instantánea sin locks de escritura. |
| WIP | Conteo no archivado/no retirado en la lista activa. Una alta o cruce concurrente por el último cupo debe permitir una sola admisión. Reorden interno es neutro. WIP estricto y admisión con exceso existente tienen políticas diferentes al reducir y restaurar. Corregir N. |
| Posición | Estable por lista, con igualdad y autoancla como no-op dentro de la misma lista. Fallar ante sourceId obsoleto. Diferir unicidad en operaciones que reescriben el orden. Incluir reservadas por archivo y excluir liberadas por retiro al decidir posición. Corregir J. |
| Formulario obsoleto | Locks serializan, no detectan un borrador antiguo. Comparar revisión/token bajo lock antes de sustituir conjuntos. Capturar IDs afectados por cascadas y asegurar que una baja invalide tokens afectados. Corregir K y R. |
| Historial | Mismo commit del evento y del cambio, rol app con append-only efectivo, actor de sesión y valores no sensibles. Catálogo de acción enumerado, snapshot con procedencia honesta y cero eventos por no-op. Evitar tratar backfill actual como historial exacto. Corregir O y S. |
| Archivos y retiro | No modificar descendientes al archivar; definir si la restauración valida ocupación futura. Retirar conserva referenciales pero no congela vínculos ante bajas posteriores. Reintentos no duplican eventos. |
| Colaboración | Checklist único, orden estable, autoría existente y cada campo autorizado. Si se añade edición de comentario, autoría y fechaEdicion requieren decisión y probablemente almacenamiento adicional. |

## Pruebas de aceptación complementarias

Además de §7.1: soltar sobre la propia tarjeta; dos administradores cambian campos de un mismo borrador; dos conexiones compiten por WIP y checklist único; login en curso se cruza con cambio de contraseña; token incorrecto frente a password actual incorrecto; auto-retiro de administrador no creador; 404 de hijo con tablero todavía accesible; out-of-order de polling y mutation; foto comprimida maliciosa de dimensiones exageradas con imagen ficticia; ancla retirada entre preparación y confirmación; snapshots anteriores marcados con procedencia. Verificar rollback de cambio cuando falla el evento, y permisos reales del rol de ejecución en una base aislada. La suite existente no ejercita estos escenarios de API.

[Correcciones y prioridad](05-required-corrections.md) · [Scripts e invariantes](03-database-compatibility.md)
