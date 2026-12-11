# Editor unificado de tarjetas

Fecha: 2026-12-11

## Objetivo

Mejorar la experiencia de edición de tarjetas reduciendo
las esperas y centralizando la persistencia de cambios.

## Implementación

- Borradores locales para los detalles de la tarjeta.
- Edición local de responsables, etiquetas y prioridad.
- Edición local de fechas de vencimiento.
- Creación, edición y eliminación local de checklists e items.
- Comentarios pendientes de publicación.
- Botón global Guardar cambios.
- Detección de modificaciones pendientes.
- Protección de cierre mediante X y Escape.
- Planificación ordenada de operaciones REST.
- Resolución de identificadores temporales.
- Protección ante guardados parciales.
- Copia temporal del borrador para revisión manual.
- Validación de ediciones incompletas del checklist.

## Arquitectura

Se conserva Angular, NestJS y PostgreSQL.
No se agregan dependencias ni endpoints.
No se modifica el esquema de base de datos.

## Validación

- TypeScript: correcto.
- Build production,rest: correcto.
- Pruebas automatizadas: 118.
- Aprobadas: 115.
- Fallidas: 0.
- Omitidas: 3.
- Funcionamiento normal en navegador confirmado.
- Git diff check: correcto.

## Limitaciones

El guardado global utiliza varias operaciones REST,
no una transacción atomica del backend.

Ante una escritura incierta no se realizan reintentos
automaticos. Se requiere revisar el estado del servidor.

El borrador de recuperacion permanece en memoria
mientras el dialogo esta abierto.

La validacion manual de fallos de red y guardados
parciales sigue pendiente.

No se ha medido la mejora de latencia del backend.
