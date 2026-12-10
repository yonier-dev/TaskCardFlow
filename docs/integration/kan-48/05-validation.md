# Validación técnica del bloque A

[Índice](index.md) · [Aceptación previa por corte](../../testing/acceptance.md)

## Entorno y revisión

WSL 2, distribución archlinux. Checkout en /home/yonier_vega/proyectos/TaskCardFlow, rama yonier, revisión ccee2cd62c5b915717b9b5275a0e09c86a17a103, igual a origin/yonier. origin/main resolvió e681a36e2869f018aeeea243bf8e5c029171b2d4 con HEAD como ancestro y sin diferencias en backend/src y backend/test. Node 24.22.3, npm 12.2.3, Vitest 4.1.12 y PostgreSQL 18.7. Se utilizaron las dependencias ya instaladas.

## Comandos ejecutados y resultado

| Directorio | Comando | Código | Resultado |
| --- | --- | --- | --- |
| Raíz | `pwd -P`, `git branch --show-current`, `git rev-parse HEAD`, `git status --short --branch` | 0 | Ruta y revisión autorizadas; árbol inicialmente limpio, sin divergencia mostrada con origin/yonier. |
| Raíz | `git merge-base --is-ancestor HEAD origin/main` y `git diff --exit-code HEAD..origin/main -- backend/src backend/test` | 0 | main contiene HEAD; diff de código y pruebas vacío. |
| Raíz | `git log --oneline HEAD..6b7f15f` y lecturas de referencia con git ls-tree, git grep y git show | 0 | Identificados tres commits externos y sus seis rutas, sin cambiar de checkout. |
| backend | `npm test` | 0 | 7 archivos, 18/18 aprobadas. Auth 4, tableros 4, miembros 2, listas 2, tarjetas 2, transacciones 3, raíz 1. Duración Vitest 2,31 s. |
| Raíz | `CI=1 NO_COLOR=1 bash backend/test/run-auth-local.sh` | 0 | 6 archivos, 48/48 aprobadas. Auth 10, tableros 12, miembros 9, listas 7, tarjetas 9, raíz 1. Duración Vitest 9,64 s. |
| Raíz | `TZ=Pacific/Auckland CI=1 NO_COLOR=1 bash backend/test/run-auth-local.sh` | 0 | 6 archivos, 48/48 aprobadas, misma distribución. Duración Vitest 9,38 s. Comprobación adicional de fecha de calendario con zona de proceso distinta. |
| backend | `./node_modules/.bin/tsc --noEmit --incremental false` | 0 | Sin diagnósticos. |
| backend | `npm run build` | 0 | nest build completó sin errores. |
| backend | `npm run lint` | 0 | 1 advertencia, 0 errores; 60 archivos, 111 reglas. unicorn(no-useless-spread) en DatabaseService, línea 28. |
| Raíz | `git check-ignore backend/.env` | 0 | Ruta ignorada, verificación sin lectura de su contenido. |
| Raíz | `git diff --check` y verificación de espacios en los seis archivos nuevos mediante `git diff --no-index --check` | 0 | Sin diagnósticos de espacios en archivos nuevos o modificados. |
| Raíz | `git status --short --branch --untracked-files=all` | 0 | Cuatro documentos existentes modificados y seis nuevos sin seguimiento; HEAD permanece en ccee2cd. |

La repetición con otra zona ejecutó la misma suite, por lo que no aumenta el número de casos distintos. La [prueba de detalle](../../../backend/test/cards.e2e-spec.ts#L349) conserva el vencimiento del 29 de febrero de 2028 en 2028-02-29T00:00:00.000Z.

## Aislamiento y límites de la evidencia

Se revisaron [run-auth-local.sh](../../../backend/test/run-auth-local.sh), [require-isolated-db.ts](../../../backend/test/require-isolated-db.ts) y [configuración E2E](../../../backend/vitest.config.e2e.ts) antes de ejecutar. El runner limpia variables libpq de destino, inicia PostgreSQL temporal en 127.0.0.1 con puerto dinámico, CA temporal y autenticación SCRAM, instala schema.sql, exporta una URL local y retira el clúster al salir. requireIsolatedDb exige NODE_ENV=test, nombre de fixture, loopback y puerto explícito. El rol inicial del fixture puede instrumentar fallos SQL para confirmar rollbacks. La suite raíz sustituye DatabaseService.

Las 48 pruebas incluyen el smoke de infraestructura. Las pruebas existentes ejercitan las 20 rutas registradas y verifican escenarios de roles, aislamiento, proyección, sesiones y concurrencia; faltan casos de rechazo de query params y las 18 rutas restantes. La instalación limpia ejercita M01/M02 desde el esquema consolidado. No se repitió el ensayo histórico de actualización. No hubo ejecución contra Supabase, verificación del proxy de despliegue, recorrido Angular conectado ni ejecución de las suites de las referencias externas. Las 92 pruebas comunicadas para otro corte quedan como antecedente separado.

## Validación del bloque A.2

Misma rama y revisión base, con las correcciones sin commit. Se reutilizó el runner revisado del bloque A y las dependencias instaladas.

| Directorio | Comando | Código | Resultado |
| --- | --- | --- | --- |
| backend | `CI=1 NO_COLOR=1 npm test` | 0 | 8 archivos, 19/19 pruebas, 18 anteriores y 1 nueva. |
| Raíz | `CI=1 NO_COLOR=1 bash backend/test/run-auth-local.sh` | 0 | 7 archivos, 80/80 pruebas, 48 anteriores y 32 nuevas. PostgreSQL 18.7 local aislado con TLS. |
| backend | `./node_modules/.bin/tsc --noEmit --incremental false` | 0 | Sin diagnósticos. |
| backend | `npm run build` | 0 | nest build completó correctamente. |
| backend | `npm run lint` | 0 | 0 advertencias y 0 errores; 63 archivos, 111 reglas. |
| Raíz | `git diff --check` y revisión de archivos nuevos con `git diff --no-index --check` | 0 | Sin diagnósticos de espacios. |

**Total.** 99 pruebas aprobadas, 66 de regresión y 33 nuevas. Las suites externas, los límites del proxy y el límite diferenciado de EP-05 quedan fuera de esta ejecución. [Alcance y evidencia](06-http-remediation.md)
