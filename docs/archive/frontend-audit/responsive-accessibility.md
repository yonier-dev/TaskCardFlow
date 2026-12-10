# Responsive, accesibilidad y referencias visuales

## Última ejecución · V2.0

Se midieron 11 estados en 13 tamaños: 320×568, 360×800, 390×844, 430×932, 768×1024, 1024×768, 1180×740, 1280×720, 1440×900, 1920×1080, 2560×1440, 767×800 y 932×430. Estados: login, registro, tableros, crear tablero, Kanban, métricas, historial, perfil, añadir lista, mover tarjeta y editar tarjeta.

143 mediciones sin desbordamiento horizontal del documento, del interior del diálogo, ni panel fuera del viewport. Se verificaron Enter y Escape en aperturas de los diálogos seleccionados y el movimiento por diálogo. Se revisaron nombres accesibles mediante localizadores basados en rol; el resultado no certifica WCAG. A15 valida contraste de borde de campos frente a fondos seleccionados. Zoom real, lector de pantalla, Tab y Shift+Tab exhaustivos, gestos táctiles y diálogos secundarios en todos los tamaños quedan pendientes.

## Evidencia histórica · V1.0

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

## Matriz de diseño

La verificación combinó referencias visuales y geometría de estados observados. La comparación directa de todas las variantes y estados sigue incompleta. La clasificación no declara fidelidad visual total. El [inventario](../../frontend/design/figma-frames.json) conserva los 22 mockups y las 44 variantes, además del frame auxiliar.

| Diseño | Escritorio | Móvil | Clasificación |
| --- | --- | --- | --- |
| 01 · Registro | [9:5](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-5) | [9:26](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-26) | Verificación parcial mediante referencias y pruebas disponibles |
| 02 · Iniciar sesión | [9:47](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-47) | [9:66](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-66) | Verificación parcial mediante referencias y pruebas disponibles |
| 03 · Mis tableros | [9:85](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-85) | [9:117](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-117) | Verificación parcial mediante referencias y pruebas disponibles |
| 04 · Crear tablero | [9:147](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-147) | [9:191](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-191) | Verificación parcial mediante referencias y pruebas disponibles |
| 05 · Editar tablero | [9:233](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-233) | [9:281](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-281) | Verificación parcial mediante referencias y pruebas disponibles |
| 06 · Archivar tablero | [9:327](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-327) | [9:368](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-368) | Verificación parcial mediante referencias y pruebas disponibles |
| 07 · Tableros archivados | [9:407](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-407) | [9:432](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-432) | Verificación parcial mediante referencias y pruebas disponibles |
| 08 · Restaurar tablero | [9:455](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-455) | [9:492](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-492) | Verificación parcial mediante referencias y pruebas disponibles |
| 09 · TaskCardFlow · Administrador | [9:2457](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2457) | [9:2521](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2521) | Diferencias justificadas: controles añadidos |
| 10 · Añadir lista | [9:2582](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2582) | [9:2662](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2662) | Verificación parcial mediante referencias y pruebas disponibles |
| 11 · Editar lista | [9:2739](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2739) | [9:2824](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2824) | Verificación parcial mediante referencias y pruebas disponibles |
| 12 · Eliminar tarjeta | [9:2906](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2906) | [9:2979](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2979) | Verificación parcial mediante referencias y pruebas disponibles |
| 13 · Archivar lista | [9:3049](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3049) | [9:3122](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3122) | Verificación parcial mediante referencias y pruebas disponibles |
| 14 · Listas archivadas | [9:3192](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3192) | [9:3271](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3271) | Verificación parcial mediante referencias y pruebas disponibles |
| 15 · Selectores de tarjeta | [9:3347](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3347) | [9:3432](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3432) | Diferencias justificadas: catálogo y selección |
| 16 · Límite de trabajo en curso | [9:3514](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3514) | [9:3585](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3585) | Verificación parcial mediante referencias y pruebas disponibles |
| 17 · Búsqueda y filtros | [9:3653](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3653) | [9:3692](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3692) | Diferencias justificadas: prioridad y limpieza |
| 18 · Historial de actividades | [9:3723](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3723) | [9:3799](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3799) | Diferencias justificadas: Cerrar y fecha absoluta |
| 19 · Métricas | [9:3872](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3872) | [9:3962](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3962) | Implementación parcial: estados sin modelo; comparación visual directa incompleta |
| 20 · Perfil de usuario | [9:4049](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4049) | [9:4133](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4133) | Verificación parcial mediante referencias y pruebas disponibles |
| 21 · Cambio de contraseña | [9:4214](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4214) | [9:4298](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4298) | Verificación parcial mediante referencias y pruebas disponibles |
| 22 · TaskCardFlow · Observador | [9:4379](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4379) | [9:4425](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4425) | Verificación parcial mediante referencias y pruebas disponibles |

La confirmación de retiro de tarjeta se contrastó históricamente con texto y geometría del diseño 12. Sus dimensiones de referencia en reposo fueron 450 × 147 px en escritorio y 324 × 147 px en móvil. Para los selectores (diseño 15) se verificaron anchos de 450 y 324 px y desplazamientos de 205 y 222 px. Sin responsables seleccionados, el panel medido fue de aproximadamente 379 px de alto respecto a 377 px del diseño. La comparación visual de controles nativos y menús desplegados quedó parcial.

Las referencias del diseño 19 identifican los tres contadores, las barras horizontales y paneles de 450 px y 324 px. La implementación añade el botón de cierre y una nota de estados, lo que amplía la altura. Se verificó el comportamiento del diálogo en cinco tamaños y la actualización de los conteos disponibles. La comparación visual directa quedó incompleta.

En la verificación histórica del perfil se documentaron edición, duplicados, cambio de contraseña y reingreso. La selección de fotografía no quedó verificada y los casos de confirmación en interfaz no se repitieron en V2.0. Consulte las [validaciones de accesibilidad pendientes](../../integration/pending-decisions.md#validaciones-pendientes).
