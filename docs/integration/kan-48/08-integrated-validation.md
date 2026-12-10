# ST-05 · Validación integrada de los módulos existentes

**Estado: completada. Dictamen para ST-06: apto para continuar con observaciones.** Base `yonier`, commit `174cf6d41bfdede21f7562d845e12a93cdd7f49a`, árbol inicialmente limpio. Los 38 EP y las 46 unidades del servidor describen el alcance contractual; la validación se circunscribe a las 20 operaciones presentes.

## Recorridos y evidencia

| Recorrido | Comprobaciones ejecutadas | Cobertura reutilizada |
| --- | --- | --- |
| Identidad | Registro y duplicado, credenciales, sesión persistida; inventario protegido; logout, rechazo de token revocado y logout idempotente. Una segunda sesión de la misma cuenta conserva su vigencia. | [Auth](../../../backend/test/auth.e2e-spec.ts) · [tableros](../../../backend/test/boards.e2e-spec.ts#L149) · [bloque A.2](../../../backend/test/http-remediation.e2e-spec.ts) |
| Tableros y miembros | Creación con membresía ADMIN, alta de cuenta registrada, transiciones ADMIN/MIEMBRO/OBSERVADOR, protección del creador, alcance, permisos, retiro y reevaluación por sesión. | [Tableros](../../../backend/test/boards.e2e-spec.ts) · [miembros](../../../backend/test/members.e2e-spec.ts) |
| Listas y tarjetas | Altas, edición, Kanban/Detalle, último cupo WIP y concurrencia, bloqueo al superar capacidad, retiro lógico y liberación de cupo. Archivo y restauración de lista y tablero con conservación de hijos, vínculos y posiciones. | [Listas](../../../backend/test/lists.e2e-spec.ts) · [tarjetas](../../../backend/test/cards.e2e-spec.ts) · [tableros](../../../backend/test/boards.e2e-spec.ts#L527) |
| Integridad y seguridad | Persistencia post-commit, rollback ante fallos inducidos de evento, ausencia de efectos ante rechazos, instantánea Kanban y WIP coherentes, sesión y roles vigentes al mutar; query, JWT, medio, UTF-8, compresión y tamaño. | [Bloque A.2](../../../backend/test/http-remediation.e2e-spec.ts) · [miembros](../../../backend/test/members.e2e-spec.ts#L435) · [tableros](../../../backend/test/boards.e2e-spec.ts#L606) · [tarjetas](../../../backend/test/cards.e2e-spec.ts#L681) |

Se añadió **una prueba transversal** en cards.e2e-spec.ts. Una cuenta con dos sesiones crea una tarjeta, observa el archivo y restauración del tablero y pasa de MIEMBRO a OBSERVADOR. Se comprueban la pérdida de permiso de edición, la revocación de una sola sesión, la lectura desde la otra, la identidad y posición de la tarjeta restaurada, el WIP lleno y liberado y la pérdida de acceso tras retirar membresía, con persistencia y eventos coherentes. Se reutilizaron **99 pruebas** anteriores.

## Comandos y resultados finales

| Directorio | Comando | Código | Resultado |
| --- | --- | --- | --- |
| backend | `CI=1 NO_COLOR=1 npm test` | 0 | 8 archivos, 19/19 pruebas unitarias. |
| Raíz | `CI=1 NO_COLOR=1 bash backend/test/run-auth-local.sh` | 0 | 7 archivos, 81/81 HTTP/integración (80 existentes y 1 nueva). Auth 10, tableros 12, miembros 9, listas 7, tarjetas 10, remediación HTTP 32, raíz 1. |
| backend | `./node_modules/.bin/tsc --noEmit --incremental false` | 0 | Sin diagnósticos. |
| backend | `npm run build` | 0 | Build NestJS completado. |
| backend | `npm run lint` | 0 | 0 errores, 0 advertencias. |
| Raíz | `node backend/test/validate-postman.mjs` | 0 | Estructura, variables, scripts y 38 correspondencias verificadas. |
| Raíz | `bash backend/test/run-auth-local.sh --postman` y adaptador Node | 0 en el adaptador | 35 solicitudes aprobadas con fixture aislado y prueba de bloqueo. El proceso temporal se cerró al finalizar. |
| Raíz | `git diff --check` y `git diff --no-index --check` para archivos nuevos | 0 de la comprobación | Sin diagnósticos de espacios; comprobados enlaces locales de la documentación nueva y actualizada. |

**Total de la suite: 100/100.** PostgreSQL 18.7 temporal con TLS, Node 24.22.3, Vitest 4.1.12. Las 35 solicitudes del adaptador se reportan aparte. El ensayo de datos se limitó al fixture aislado.

## Riesgos y continuidad

La regresión no detectó defectos de producción en el alcance local. Permanecen las 18 rutas ausentes, las pruebas de integración con los cortes externos y F-06 respecto de nuevas escrituras y el límite de EP-05 en API y proxy. La colección no acredita permisos del PostgreSQL desplegado, un recorrido Angular conectado ni la ejecución desde el cliente Postman. El bloque B permite preparar ST-06 sobre los módulos disponibles. El cierre integral de KAN-48 requiere integrar y validar el resto del contrato.
