# Sistema de diseño

La aplicación usa [tokens CSS](../../frontend/src/styles/tokens.css), [clases globales](../../frontend/src/styles.css) y una biblioteca de controles compartidos. El catálogo disponible en `/design-system` muestra sus estados con datos de ejemplo. Los [mockups de alta fidelidad](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4) son la referencia visual. El [inventario](design/figma-frames.json) conserva los 22 diseños con sus 44 variantes y el frame auxiliar `15:4`. Un valor `jira: null` indica que el inventario carece de una actividad vinculada.

## Paleta y proporciones

| Propiedad | Valor | Capas |
| --- | --- | --- |
| Fondo y entradas | `#1A1B26` | `9:5`, `9:13` |
| Navegación y listas | `#212231` | `20:4`, `9:2492` |
| Formulario y diálogo | `#252638` | `9:9`, `9:180` |
| Tarjeta y secundario | `#2B2D42` | `9:2496`, `9:189` |
| Acento y texto sobre acento | `#8CA9F8` / `#1A1B26` | `9:24`, `9:25` |
| Texto principal, secundario, marca y Salir | `#E0E5F5`, `#A9B2D0`, `#DEE3F2`, `#AFB8D0` | `9:10`, `9:12`, `20:10`, `20:50` |
| Borde y divisor | `#383B53`, `#3A3D55` | `9:13`, `20:43` |
| Borde de campo | `#707896` | Ajuste de contraste en la implementación |
| Destructivo y WIP | `#F7768E` | `9:2976`, `9:3560`, `9:3574` |
| Prioridad alta | `#4F3E26` / `#E0AF68` | `21:512`, `9:2498` |
| Prioridad media | `#3C3F57` / `#A9B2D0` | `21:513`, `9:2501` |
| Completado | `#9ECE6A` | `9:3944` |
| Fondo superpuesto | `#11121B`, 72 % | `9:179` |

### Tipografía y medidas

Inter Regular 400 y Semi Bold 600. Figma usa altura de línea Auto y espaciado entre caracteres 0 % en las capas inspeccionadas. CSS usa `line-height: normal` con la fuente local. Medidas en píxeles.

| Patrón | Escritorio / celular | Capas |
| --- | --- | --- |
| Título de página | 30 / 24 | `9:96`, `9:126` |
| Marca | 22 / 16 | `20:10`, `20:18` |
| Título de diálogo | 21 en ambos | `9:181` |
| Título de tablero, entrada y etiqueta | 16, 14 y 12 | `9:109`, `9:14`, `9:12` |
| Títulos de lista y tarea Kanban | 15 y 15 / 11 y 13 | `9:2494`, `9:2497`, `9:2550`, `9:2553` |
| Prioridad, WIP, estado vacío y cifra de métrica | 11, 10, 20 y 23 | `9:2498`, `9:3574`, `9:3688`, `9:3944` |
| Navegación | Alto 72 / 58, padding horizontal 30 / 16, separación 20 / 10 | `20:36`, `20:51` |
| Diálogo | Ancho 450 / 324, padding 20, separación 15, trazo interior 1, radio 12 | `9:180`, `9:222` |
| Entradas | Padding 11, trazo 1, radio 6 | `9:13` |
| Botones | Padding 9 vertical y 12 horizontal, radio 7 | `9:24` |
| Listas y tareas | Lista con radio 8, tarea con radio 6. Separación entre listas 12 / 8 | `9:2491`, `9:2492`, `9:2496`, `9:2547` |
| Distintivo y tarjeta de métricas | Radios 4 y 10 | `21:512`, `9:3940` |

## Componentes y accesibilidad

- Los botones usan `ui-button` y sus variantes primaria y destructiva. Los campos combinan `ui-field`, `ui-label`, `ui-input` y `ui-error`. Los mensajes se asocian al campo mediante `aria-describedby` y el error se señala con `aria-invalid` cuando corresponde.
- Las clases `ui-check`, `ui-panel`, `ui-avatar` y `ui-badge` sirven a vistas específicas. Las tarjetas distinguen prioridad por texto y color. Las gráficas de métricas exponen el nombre y conteo de cada lista junto a la barra.
- [Navigation](../../frontend/src/app/shared/ui/navigation) expone la cuenta, el avatar y los eventos de perfil y salida. En diseños compactos el avatar mantiene el nombre accesible **Perfil**.
- [Dialog](../../frontend/src/app/shared/ui/dialog) utiliza un diálogo nativo con nombre accesible, cierre mediante Escape y retorno del foco al disparador si sigue en el documento. `accentBorder` permite elegir el borde. Los consumidores definen el foco inicial y el contenido.

El breakpoint de 768 px apila las listas en móvil. En escritorio, Kanban admite desplazamiento horizontal dentro del área de columnas. Los diálogos limitan sus dimensiones al viewport y permiten desplazamiento interno según el contenido. Las medidas de las tablas corresponden a referencias base; cada vista puede ajustar el ancho y la posición. Consulte el [alcance de la revisión visual y de accesibilidad](../archive/frontend-audit/responsive-accessibility.md).

## Recursos locales

La cabecera compartida de Demo y REST usa el [logo horizontal optimizado](../../frontend/public/brand/taskcardflow-wordmark.png). El PNG transparente de 520 × 93 elimina los márgenes y el fondo oscuro de la fuente. Se muestra a 156 px de ancho en escritorio y a 132 px por debajo de 768 px, con proporción natural y texto alternativo «TaskCardFlow».

El [favicon](../../frontend/public/brand/taskcardflow-favicon.ico) contiene tres imágenes cuadradas de 16, 32 y 48 px. La [fuente del logo](../../frontend/public/brand/taskcardflow-logo.png), la [fuente del emblema](../../frontend/public/brand/taskcardflow-icon.png) y el [SVG anterior](../../frontend/public/brand/taskcardflow.svg), correspondiente a la capa de marca `20:6`, se conservan en el mismo directorio. El SVG se mantiene como referencia del inventario histórico.

[InterVariable.woff2](../../frontend/public/fonts/InterVariable.woff2) proviene de [Inter 4.1](https://github.com/rsms/inter/tree/v4.1/docs/font-files) y se sirve desde el origen de la aplicación con `font-display: swap`. Consulte la [licencia SIL Open Font License](../../frontend/public/fonts/OFL.txt).
