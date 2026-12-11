# Rediseño visual del tablero Kanban

Fecha: 10 de diciembre de 2026.
Responsable: Yonier Vega.
Rama: yonier.
Base de main: 1df0c1c.
Estado: validado localmente, pendiente de integración.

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
- Quinto corte: rediseño de listas y tarjetas Kanban.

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

El rediseño se concentra en Kanban REST; no implica
paridad visual completa con todos los componentes Demo.

KAN-34, KAN-35 y ST09 permanecen pendientes de aceptación
integral. EP-24 continúa pendiente de KAN-44.

Cobertura Angular REST: 37/38 local y 35/38 en main.
