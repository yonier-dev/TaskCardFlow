# Responsive, accesibilidad y Figma

## Geometría de navegador

Tamaños comprobados: 320 × 568, 390 × 844, 768 × 1024, 1024 × 768, 1180 × 740, 1440 × 900 y 1920 × 1080. Se midieron los siguientes 26 estados en esas resoluciones (182 observaciones).

- Login, registro y catálogo.
- Tableros activos y archivados. Diálogos de creación, edición, archivo y restauración.
- Kanban ADMIN y OBSERVADOR, historial, miembros, perfil y cambio de contraseña.
- Diálogos de añadir, editar y archivar lista, y listado archivado.
- Diálogos de crear, editar, mover, retirar y consultar tarjeta, selectores y catálogo de etiquetas.

Se comparó el ancho del documento con el viewport, el rectángulo de cada diálogo y su ancho de desplazamiento. No se observó desbordamiento horizontal global en los estados medidos. Con cuatro listas a 1920 px, el área Kanban midió 1753 px de ancho interno y 2341 px de contenido, mientras la página permaneció en 1920 px. Los diálogos largos dejan desplazamiento interno. A 390 y 1180 px, el historial midió 324 y 440 px.

## Accesibilidad

El recorrido verificó apertura mediante Enter, cancelación con Escape y restauración de foco al volver desde edición de tarjeta. Se ejecutó el movimiento con el diálogo y Enter. Los controles de búsqueda y formulario inspeccionados tenían nombres accesibles y el formulario de registro mostró un error de campo al enviarlo vacío.

Contrastes sRGB calculados a partir de tokens: texto principal sobre fondo 13,59:1, texto secundario sobre panel 7,05:1, acento sobre fondo 7,44:1 y error sobre tarjeta 5,10:1. Borde de campo sobre panel: 1,36:1 antes y 3,41:1 con el nuevo token. Son mediciones de pares concretos. El zoom real, lectores de pantalla, dispositivos táctiles y el recorrido exhaustivo de foco quedan sin verificar.

## Matriz visual

La clasificación combina referencias y capturas ya examinadas en las actividades anteriores con la revisión geométrica actual. «Parcial» corresponde a implementación con comprobación geométrica o documental y comparación visual completa pendiente. «Con diferencias» identifica ampliaciones visibles respecto al diseño original. Se utiliza el inventario existente sin nuevas consultas al plan Starter.

| Diseño | Escritorio | Móvil | Clasificación | Evidencia o diferencia |
| --- | --- | --- | --- | --- |
| 01 · Registro | [9:5](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-5) | [9:26](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-26) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 02 · Iniciar sesión | [9:47](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-47) | [9:66](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-66) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 03 · Mis tableros | [9:85](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-85) | [9:117](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-117) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 04 · Crear tablero | [9:147](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-147) | [9:191](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-191) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 05 · Editar tablero | [9:233](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-233) | [9:281](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-281) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 06 · Archivar tablero | [9:327](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-327) | [9:368](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-368) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 07 · Tableros archivados | [9:407](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-407) | [9:432](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-432) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 08 · Restaurar tablero | [9:455](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-455) | [9:492](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-492) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 09 · TaskCardFlow · Administrador | [9:2457](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2457) | [9:2521](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2521) | Implementado con diferencias | Incluye acciones de KAN-25 a KAN-32 sobre Kanban. |
| 10 · Añadir lista | [9:2582](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2582) | [9:2662](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2662) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 11 · Editar lista | [9:2739](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2739) | [9:2824](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2824) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 12 · Eliminar tarjeta | [9:2906](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2906) | [9:2979](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2979) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 13 · Archivar lista | [9:3049](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3049) | [9:3122](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3122) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 14 · Listas archivadas | [9:3192](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3192) | [9:3271](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3271) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 15 · Selectores de tarjeta | [9:3347](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3347) | [9:3432](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3432) | Implementado con diferencias | Incluye el catálogo y la selección ampliada de KAN-31. |
| 16 · Límite de trabajo en curso | [9:3514](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3514) | [9:3585](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3585) | Implementado con verificación parcial | Conteos y política del aviso comprobados. Comparación de captura actual pendiente. |
| 17 · Búsqueda y filtros | [9:3653](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3653) | [9:3692](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3692) | Implementado con diferencias | Añade prioridad y controles de limpieza respecto a los estados de Figma. |
| 18 · Historial de actividades | [9:3723](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3723) | [9:3799](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3799) | Implementado con diferencias | Panel de 440/324 px. Incluye Cerrar y fechas absolutas. |
| 19 · Métricas | [9:3872](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3872) | [9:3962](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3962) | Pendiente | Métricas. Pendiente de asignación. |
| 20 · Perfil de usuario | [9:4049](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4049) | [9:4133](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4133) | Implementado con verificación parcial | Diálogo o pantalla incluida en la revisión geométrica. |
| 21 · Cambio de contraseña | [9:4214](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4214) | [9:4298](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4298) | Implementado con verificación parcial | Se midió el diálogo. Revisión visual de errores y confirmación pendiente. |
| 22 · TaskCardFlow · Observador | [9:4379](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4379) | [9:4425](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4425) | Implementado con verificación parcial | Se comprobó la geometría y la ausencia de controles de escritura. |
