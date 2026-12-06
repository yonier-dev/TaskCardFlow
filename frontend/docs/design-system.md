# Sistema de diseño de TaskCardFlow

KAN-22 incorpora los estilos base y el catálogo temporal. Desde `frontend/` en Arch Linux WSL, ejecuta `npm start` y abre `http://localhost:4200/design-system`. `npm run build` compila el frontend.

## Referencias de origen

[Mockups · TaskCardFlow](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4) es la fuente visual. [figma-frames.json](figma-frames.json) conserva nombres, IDs, enlaces directos, tamaños y relación con Jira para los 44 prototipos, más el frame auxiliar `15:4`. `jira: null` indica que no se confirmó una actividad explícita.

| Propiedad | Valor | Capas |
| --- | --- | --- |
| Fondo y entradas | `#1A1B26` | `9:5`, `9:13` |
| Navegación y listas | `#212231` | `20:4`, `9:2492` |
| Formulario y diálogo | `#252638` | `9:9`, `9:180` |
| Tarjeta y secundario | `#2B2D42` | `9:2496`, `9:189` |
| Acento y texto sobre acento | `#8CA9F8` / `#1A1B26` | `9:24`, `9:25` |
| Texto principal, secundario, marca y Salir | `#E0E5F5`, `#A9B2D0`, `#DEE3F2`, `#AFB8D0` | `9:10`, `9:12`, `20:10`, `20:50` |
| Borde y divisor | `#383B53`, `#3A3D55` | `9:13`, `20:43` |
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

## Reutilización

Los tokens están en `src/styles/tokens.css`. Usa las clases de `src/styles.css` con elementos nativos.

- Botón `ui-button`, con `ui-button--primary` o `ui-button--danger` según la acción.
- Campo `ui-field` con `ui-label` y `ui-input` para input o select. Asocia el error `ui-error` con `aria-describedby` y marca el campo con `aria-invalid`.
- Checkbox `ui-check`, panel `ui-panel`, divisor `ui-divider` y avatar `ui-avatar`.
- Prioridad `ui-badge` con `ui-badge--high` o `ui-badge--medium`. Indicador `ui-wip` y estado `ui-empty`.

Importa `Navigation` desde `shared/ui/navigation/navigation`. Usa `[showAccount]` para alternar la cuenta, `initials` para el avatar y escucha `profileRequested` y `signOutRequested` cuando corresponda. Las variantes fuente son `20:4`, `20:12`, `20:36` y `20:51`.

Importa `Dialog` desde `shared/ui/dialog/dialog`. Proyecta el título, cuerpo y acciones, pasa `label` como nombre accesible y llama a `open(trigger)` y `close()` desde el consumidor. El diálogo nativo gestiona la navegación modal y Escape. Al cerrarse devuelve el foco al disparador si sigue en el documento. Usa `[accentBorder]="false"` para la variante con trazo neutro.

## Recursos

- `public/brand/taskcardflow.svg` es el SVG de 22 × 20 exportado directamente mediante Figma MCP desde `20:6`.
- `public/fonts/InterVariable.woff2` es la distribución web oficial de [Inter 4.1](https://github.com/rsms/inter/tree/v4.1/docs/font-files). `public/fonts/OFL.txt` conserva la licencia SIL Open Font License 1.1. La aplicación carga WOFF2 desde su propio origen.

## Decisiones y límites

El breakpoint CSS de 768 px es una decisión de implementación. Las referencias son 1180 × 740 y 390 × 844. El catálogo cambia de dos columnas a una y la muestra Kanban pasa de fila a pila. El ancho del diálogo se limita al espacio disponible y el panel se centra con el comportamiento nativo. Figma especifica posiciones por frame, como y=220/248 en Crear tablero, y el catálogo no fija esos offsets. El contenido puede aumentar la altura del diálogo.

El contorno de foco de 2 px, el borde de error, el mensaje asociado, la opacidad de deshabilitado y los controles nativos de selección y checkbox son decisiones de accesibilidad. Las prioridades Alta y Media tienen distintivo verificado. Baja solo figura como opción en el selector de Figma. La página de catálogo usa ejemplos locales y una distribución propia. Los flujos de negocio y las demás pantallas corresponden a actividades posteriores.
