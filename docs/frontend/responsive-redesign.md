# Rediseño visual y responsive de TaskCardFlow

Fecha: 10 de diciembre de 2026.
Responsable: Yonier Vega.
Rama: yonier.
Base de main: 1df0c1c.
El PR #27 integró los cortes anteriores y el PR #29 integró el séptimo corte ST05 (merge `f213062`, commit `2f86fd6`).

## Objetivo

Unificar la experiencia visual de TaskCardFlow bajo
la identidad Tokyo Night, mejorando la organización,
legibilidad y adaptación a escritorio y móvil.

## Componentes intervenidos

| Componente | Mejora |
| --- | --- |
| Métricas | Distribución circular, WIP, asignaciones, carga y prioridades. |
| Etiquetas | Diálogo independiente, paleta, color personalizado y acciones. |
| Detalle de tarjeta | Dos columnas en escritorio y pestañas en móvil. |
| Barra de herramientas | Distribución uniforme y adaptación responsive. |
| Miembros | Encabezado contextual y presentación del equipo. |
| Historial | Línea temporal, tarjetas uniformes y desplazamiento oscuro. |
| Listas archivadas | Encabezado, iconos y restauración. |
| Crear y editar lista | Formularios unificados y explicación del WIP. |
| Crear tarjeta | Formulario ampliado y acciones claras. |
| Confirmar archivado | Advertencia amarilla y explicación de restauración. |
| Confirmar eliminación | Advertencia roja y confirmación explícita. |

## Decisiones técnicas

- Mantener Angular, Reactive Forms, signals y CSS.
- Reutilizar el diálogo nativo compartido.
- Conservar permisos, validaciones y operaciones existentes.
- Separar estilos por responsabilidad.
- Mantener los presupuestos originales de Angular.
- No introducir dependencias nuevas.
- No modificar el backend, la base de datos ni el contrato REST.
- Conservar las fuentes de datos independientes de Demo y REST.

## Evidencia

Yonier aprobó visualmente los once componentes.
Los recorridos manuales previos de ST08 registraron
5 comprobaciones de historial, 5 de métricas básicas
y 11 del rediseño de métricas.

Regresión frontend:
- 79 pruebas registradas.
- 77 aprobadas.
- 0 fallidas.
- 2 omitidas: ST04 y ST06 conectadas.
- Duración: 19,75 segundos.

Comprobaciones posteriores a la limpieza de estilos
y eliminación del botón redundante:
- TypeScript: correcto.
- Build Demo: 4,100 segundos.
- Build REST: 3,806 segundos.
- Sin advertencias de compilación.

## Historial de cambios

- 5604578: integración ST08 y rediseño de métricas.
- 47338e5: detalle responsive de tarjeta REST.
- 8db61ee: catálogo de etiquetas y barra de herramientas.
- a4ec49e: unificación de los demás diálogos.
- 0398ebf: rediseño de listas y tarjetas Kanban.
- Sexto corte: autenticación, perfil y espacio de trabajo.

## Rediseño de listas y tarjetas REST

| Elemento | Implementación |
| --- | --- |
| Listas | Columnas de 320 px y desplazamiento horizontal. |
| Responsive | Distribución vertical por debajo de 768 px. |
| Menús | Acciones de listas y tarjetas mediante tres puntos. |
| WIP | Indicadores de ocupación, disponibilidad y capacidad completa. |
| Tarjetas | Etiquetas, descripción, prioridad, vencimiento y responsables. |
| Responsables | Iniciales y contador de responsables adicionales. |
| Estados vacíos | Mensajes contextuales según permisos. |
| Creación | Botones diferenciados según disponibilidad WIP. |

Se utilizan los datos existentes del contexto EP-11.
No se incorporan nuevas rutas REST ni dependencias.

### Evidencia del quinto corte

Comprobaciones manuales aprobadas por Yonier:

- Etapa 1, distribución: 6/6.
- Etapa 3, indicadores WIP: 8/8.
- Etapa 4, tarjetas enriquecidas: 10/10.
- Etapa 5, estados vacíos y creación: 8/8.

Los menús y la validación responsive integral tienen
evidencia parcial y requieren aceptación definitiva.

Regresión final:

- 79 pruebas registradas.
- 77 aprobadas, 0 fallidas y 2 omitidas.
- Duración: 20,05 segundos.
- TypeScript: correcto.
- Build Demo: 4,452 segundos.
- Build REST: 4,949 segundos.
- Sin advertencias de compilación.
- Git diff --check: correcto.

Las pruebas conectadas ST04 y ST06 permanecen omitidas
en esta ejecución, con evidencia aislada anterior.

Los mensajes de Bitwarden observados en Brave pertenecen
a la extensión. El origen del error anterior M_ID
no quedó confirmado. Falta comprobación aislada de consola.

## Limitaciones y pendientes

La aprobación visual no sustituye una auditoría integral
de accesibilidad, navegación por teclado, foco, navegadores
y dispositivos.

Las pruebas automatizadas existentes no cubren todas
las nuevas composiciones visuales.

El rediseño abarca Kanban REST y las pantallas compartidas
de autenticación, perfil y tableros. No implica paridad
visual completa de todos los componentes Kanban Demo.

KAN-34, KAN-35 y ST09 permanecen pendientes de aceptación
integral. EP-24 fue incorporada en main mediante PR #26 y corregida mediante PR #28.

Cobertura al cierre del corte anterior: 37/38 local y 35/38 en main. Con ST05: 38/38 local y 37/38 en main antes de su publicación.

## Sexto corte: autenticación, perfil y espacio de trabajo

| Componente | Mejora |
| --- | --- |
| Login | Composición SaaS de dos paneles, marca e ilustración Kanban. |
| Registro | Campos reorganizados, validación y ayuda de contraseña REST. |
| Autenticación | Visibilidad de contraseña, estados de envío y adaptación móvil. |
| Perfil | Fotografía, identidad, verificación de correo y seguridad. |
| Contraseña | Campos con visibilidad independiente y validación contextual. |
| Dashboard | Saludo, resumen de tableros activos y archivados. |
| Búsqueda | Filtrado local por nombre, insensible a mayúsculas y acentos. |
| Tarjetas | Roles, acceso y menús contextuales mediante popover nativo. |
| Diálogos | Creación, edición, archivo y restauración. |
| Estados | Carga, error, inventario vacío y búsqueda sin resultados. |
| Limpieza | Eliminación de selección obsoleta y estilos sin uso. |

### Decisiones técnicas

- Mantener la identidad Tokyo Night.
- Reutilizar la marca existente.
- Compartir autenticación, perfil y tableros entre Demo y REST.
- Conservar permisos, contratos y fuentes de datos.
- Mantener los diálogos nativos y la recuperación del foco.
- Separar estilos CSS por responsabilidad.
- No introducir dependencias ni rutas REST nuevas.

### Evidencia manual reportada por Yonier

| Validación | Resultado |
| --- | ---: |
| Perfil | 9/9 |
| Cambio de contraseña | 10/10 |
| Diálogos de tableros | 12/12 |
| Login | 10/10 |
| Registro | 12/12 |
| Limpieza funcional | 9/9 |
| Responsive integral | 30/30 |
| Regresión Demo | 10/10 |
| Total | 102/102 |

Las comprobaciones pueden solaparse y no representan
102 casos automatizados independientes.

El recorrido responsive contempla escritorio, tablet
y pantallas móviles de 390 y 320 px, además de teclado,
foco, diálogos y desbordamientos.

### Regresión automatizada

- 79 pruebas registradas.
- 77 aprobadas.
- 0 fallidas.
- 2 omitidas: ST04 y ST06 conectadas.
- 0 canceladas.
- TypeScript: correcto.
- Build Demo: 3,684 segundos.
- Build REST: 3,771 segundos.
- Sin advertencias de compilación.
- Git diff --check: correcto antes de actualizar documentación.

### Tamaño de compilación

| Indicador | Demo | REST |
| --- | ---: | ---: |
| Bundle inicial | 351,98 kB | 351,99 kB |
| Transferencia inicial estimada | 91,89 kB | 91,91 kB |
| Mis tableros | 39,79 kB | 39,78 kB |
| Autenticación | 22,70 kB | 22,69 kB |

Medianas del filtro de tarjetas:

- 100 tarjetas: 0,0857 ms.
- 500 tarjetas: 0,4314 ms.
- 1000 tarjetas: 0,8774 ms.

### Pendientes

- Verificar consola aislada sin extensiones.
- Confirmar el origen del error histórico M_ID.
- Completar aceptación formal de KAN-34, KAN-35 y ST09.
- Completar recorridos integrados por rol.
- Los cambios del sexto corte se integraron mediante PR #27.
- ST05 cuenta con evidencia manual local y está en main. Consulta la [regresión transversal ST09](../integration/kan-33/09-integrated-acceptance.md).

La validación responsive manual del sexto corte amplía
la evidencia parcial registrada en el quinto corte.
No sustituye una auditoría independiente de accesibilidad
ni una matriz completa de compatibilidad entre navegadores.

## Séptimo corte: movimiento de tarjetas REST

| Elemento | Mejora |
| --- | --- |
| Asa de movimiento | Icono SVG y estados interactivos. |
| Menú contextual | Icono de traslado y alineación consistente. |
| Diálogo | Encabezado contextual, resumen y selectores radio. |
| WIP | Capacidad, disponibilidad y bloqueo visual. |
| Posición | Selección mediante anclas de tarjetas existentes. |
| Arrastre | Imagen flotante, origen atenuado e indicadores. |
| Móvil | Movimiento mediante diálogo y controles táctiles. |
| Accesibilidad | Controles nativos, foco y movimiento reducido. |
| CSS | Separación de estilos sin aumentar presupuestos. |

Se conservan Angular, el contrato EP-24 y las reglas
de autorización, WIP y reconciliación.

### Evidencia

- Integración funcional original: 15/15.
- Iconos y menú: 6/6.
- Diálogo: 10/10.
- Pulido del arrastre aceptado globalmente por el responsable.
- Regresión: 94 aprobadas, 0 fallidas y 3 omitidas.
- TypeScript correcto.
- Build Demo: 3,980 segundos.
- Build REST: 4,191 segundos.
- Sin advertencias después de separar estilos.

Consulta la [evidencia completa ST05](../integration/kan-33/05-card-movement.md).

La emulación móvil no sustituye las pruebas en dispositivos
físicos ni la aceptación formal de KAN-34 y KAN-35.
