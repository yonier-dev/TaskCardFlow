# Hallazgos

0 críticos, 0 altos, 2 medios y 2 bajos en el alcance probado.

| ID | Severidad · Jira | Ubicación | Reproducción y resultado | Impacto | Corrección o seguimiento |
| --- | --- | --- | --- | --- | --- |
| H01 | MEDIO · KAN-23/26 | `src/app/mocks/auth.mock.ts`, registro y perfil | Ejecutar A03 sobre la base. Correo inválido, nombre vacío/largo y contraseña vacía devolvían éxito. Se esperaba rechazo | Llamadas directas podían crear datos inconsistentes | El servicio valida identidad en alta y perfil. A03 y A07 pasan |
| H02 | MEDIO · KAN-22 | `src/styles.css`, `.ui-input` y tokens | Borde #383B53 contra panel #252638: 1,36:1. El objetivo para el borde identificador es 3:1 | Dificulta identificar los límites de campos | Token específico #707896. Contraste calculado 3,41:1 contra panel y 3,92:1 contra fondo. A15 pasa |
| H03 | BAJO · KAN-21 | `frontend/package.json`, `packageManager` | Valor declarado 11.21.3 frente a `npm --version` 12.2.3 en WSL | Compatibilidad entre versiones y sistemas aún sin repetir | Pendiente acordar la versión de referencia. Dry run y build pasan con 12.2.3 |
| H04 | BAJO · KAN-27/29/32 | `src/app/features/kanban/kanban.ts` y `kanban.html` | Inventariar usos de señales y eventos. 393 líneas TS y 273 HTML concentran listas, arrastre, filtros y navegación | Mayor superficie de regresión al introducir asincronía | Pendiente separar responsabilidades al adaptar flujos. Los casos de integración y navegador pasan con la estructura existente |

La ejecución inicial también encontró dos expectativas incorrectas en la suite. A02 debía excluir un frame auxiliar del conteo de 44 variantes y A13 debía incluir el evento generado al crear una lista en el segundo tablero. Se corrigieron las aserciones y se preservaron los datos del producto.
