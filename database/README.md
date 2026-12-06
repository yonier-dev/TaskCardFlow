# TaskCardFlow — Base de datos PostgreSQL

Estos scripts implementan las 12 tablas, 60 columnas y 17 claves foráneas del [modelo relacional V1.0](https://lucid.app/lucidchart/154bcaa3-f36d-480f-bf3e-a319cf0d77dd/edit), basado en el [DER V2.0](https://lucid.app/lucidchart/6fa2d66c-2ec3-4ebf-bc78-85c8aeff0499/edit#der).

## Crear la base de datos y ejecutar los scripts

Usa una instancia PostgreSQL local de desarrollo y un usuario con permisos para crear la base. Desde esta carpeta, ejecuta los comandos en orden. Cambia `postgres` por tu usuario local si corresponde y agrega `-p PUERTO` si la instancia usa un puerto distinto de 5432.

```powershell
psql -X -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE taskcardflow;"
psql -X -h localhost -U postgres -d taskcardflow -v ON_ERROR_STOP=1 -f schema.sql
psql -X -h localhost -U postgres -d taskcardflow -v ON_ERROR_STOP=1 -f seed.sql
psql -X -h localhost -U postgres -d taskcardflow -v ON_ERROR_STOP=1 -f examples.sql
```

1. **`schema.sql`** crea la estructura en una transacción. Úsalo una sola vez en una base vacía. El esquema usa `gen_random_uuid()` incorporado en PostgreSQL 13 o posterior. Conviene usar una versión con soporte vigente.
2. **`seed.sql`** carga cuatro usuarios y dos tableros con UUID fijos, integrantes y datos de actividad. Ejecútalo una vez después del esquema. Los ejemplos dependen de esos UUID.
3. **`examples.sql`** ejecuta los ejemplos numerados sobre la carga inicial. Termina con `ROLLBACK`, por lo que puedes repetirlo. Si copias un bloque al cliente interactivo, conserva la transacción cuando la operación cambie varias tablas. Algunos bloques usan filas creadas por los ejemplos anteriores. Dentro de una transacción, `CURRENT_TIMESTAMP` conserva la hora de inicio. Por eso varias acciones de una ejecución de ejemplo pueden mostrar la misma hora.

Los usuarios ficticios guardan el marcador inválido `!CUENTA_DEMO_SIN_ACCESO!` en `password_hash`. Carecen de credenciales de inicio de sesión. Configura el autenticador para rechazar registros cuyo valor no sea un hash válido. Para probar el flujo completo, registra un usuario desde la aplicación cuando esté disponible y deja que NestJS genere el hash.

Puedes consultar la [referencia de psql](https://www.postgresql.org/docs/18/app-psql.html) y la [documentación de UUID de PostgreSQL](https://www.postgresql.org/docs/18/functions-uuid.html).

## Función de cada tabla

| Tabla | Función |
|---|---|
| `usuarios` | Identidad, correo y hash de autenticación. |
| `tableros` | Espacios de trabajo y usuario creador. |
| `miembros_tablero` | Participación y rol de cada usuario en un tablero. |
| `listas` | Columnas ordenadas del tablero y límite WIP opcional. |
| `tarjetas` | Tareas ordenadas en la lista actual, con fechas y archivado. |
| `etiquetas` | Etiquetas reutilizables dentro de un tablero. |
| `tarjetas_etiquetas` | Asociación única entre una tarjeta y una etiqueta. |
| `asignaciones` | Responsables activos, referenciados por su membresía. |
| `checklists` | Lista de verificación opcional de una tarjeta. |
| `items_checklist` | Elementos y su marca de completitud. |
| `comentarios` | Mensajes de una tarjeta y su autor. |
| `historial` | Eventos de tablero con actor, fecha y tarjeta opcional. |

## Conexión posterior con NestJS

Usa un usuario de aplicación con permisos limitados para la operación diaria. Configura en el entorno `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`. Mantén las credenciales fuera del repositorio. Cuando el equipo elija su biblioteca de acceso a datos, configura la conexión con esas variables y conserva este esquema como referencia para las tablas. En operaciones atómicas, usa una sola conexión de la biblioteca para toda la transacción. Consulta la [guía de bases de datos de NestJS](https://docs.nestjs.com/techniques/database).

## Validaciones a cargo de NestJS

- **Acceso y roles.** Verificar la membresía y el permiso exacto de cada operación. `ADMIN` gestiona el tablero, `MIEMBRO` colabora según los permisos definidos y `OBSERVADOR` solo lee. Crear el tablero, la membresía `ADMIN` de su creador y su evento en una transacción. Impedir que se retire o degrade esa membresía.
- **Correo y contraseñas.** Recortar espacios y aplicar la misma comparación `lower(correo)` al registrar y buscar. PostgreSQL hace cumplir la unicidad mediante un índice único de expresión. Generar el hash antes de persistir y excluirlo de las respuestas destinadas a usuarios. [Índices de expresión](https://www.postgresql.org/docs/18/indexes-expressional.html)
- **Pertenencia al tablero.** Resolver el tablero de la tarjeta a través de su lista. Exigir que etiqueta, responsable e historial con tarjeta pertenezcan al mismo tablero. Comprobar el permiso de escritura antes de publicar un comentario. Mantener los movimientos dentro del mismo tablero según CU-17.
- **Límite WIP.** Bloquear la lista de destino durante la transacción, contar las tarjetas activas y rechazar altas, duplicados, traslados y restauraciones que excedan el límite. Aplicar el mismo bloqueo al cambiar el límite. El conteo de activas es el criterio propuesto, pendiente de confirmación funcional.
- **Orden.** Las posiciones empiezan en cero y son únicas dentro del tablero o de la lista correspondiente. Bloquear el tablero para reordenar listas. Para mover tarjetas, bloquear las listas afectadas en orden fijo y actualizar las posiciones dentro de una transacción. Los ejemplos agregan al final y permiten huecos. Si un reordenamiento intercambia posiciones, diferir la restricción de unicidad durante esa transacción y dejar un orden válido al confirmar. Las posiciones de filas archivadas también participan en la unicidad.
- **Historial y fechas.** Registrar cada cambio relevante en la misma transacción. Restringir la cuenta de aplicación a consultar e insertar en `historial`. Actualizar `tarjetas.fecha_actualizacion` al editar, mover o archivar. Los valores predeterminados de las fechas solo inicializan registros. Retirar una asignación con `DELETE` y anexar el evento correspondiente.
- **Borrado físico pendiente.** RF-05 y CU-16 requieren eliminar tarjetas y RN-05 exige un historial inmutable. El esquema conserva las referencias de auditoría con `NO ACTION`. Una tarjeta referenciada por historial queda protegida contra el borrado físico. El archivado está disponible como operación distinta. El equipo debe definir cómo conservar la evidencia de la auditoría cuando se implemente el borrado físico. La única cascada del esquema elimina ítems al eliminar su checklist.

Las restricciones entre tablas descritas aquí dependen de las operaciones de NestJS. El esquema aplica las PK, FK, unicidades, obligatoriedad, valores predeterminados y comprobaciones de fila. [Restricciones de PostgreSQL](https://www.postgresql.org/docs/18/ddl-constraints.html)

## Validación de esta entrega

La revisión fue estática. Se contrastaron las tablas, columnas, tipos y referencias con el diccionario, se revisó la coherencia de la carga inicial y se comprobó el orden de los ejemplos. No se identificó una instancia PostgreSQL de pruebas autorizada para ejecutar los scripts.
