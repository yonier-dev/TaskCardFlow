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
- Siguiente commit: unificación de los demás diálogos.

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
