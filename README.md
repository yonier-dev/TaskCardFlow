# TaskCardFlow

TaskCardFlow es un proyecto académico de gestión de tareas para equipos. Su objetivo es organizar el trabajo en tableros Kanban, hacer visible el avance y facilitar el seguimiento de responsables, prioridades y actividad.

## Estado del proyecto

| Estado | Alcance |
| --- | --- |
| Implementado | Base de la aplicación Angular (KAN-21), sistema de diseño y catálogo responsive (KAN-22), pantallas de registro e inicio de sesión con formularios reactivos (KAN-23). |
| Simulado | El registro y el acceso usan cuentas temporales en memoria. El catálogo muestra componentes con datos de ejemplo. |
| Disponible en SQL | Modelo PostgreSQL para usuarios, tableros, membresías, listas y tarjetas, con etiquetas, responsables, checklists, comentarios e historial. |
| Pendiente | Gestión de tableros en la aplicación (KAN-24), flujos Kanban, backend NestJS, autenticación real y conexión del frontend con la API REST. |

## Arquitectura y estructura

**Frontend actual:** Angular 22, TypeScript 6, HTML y CSS. Usa componentes standalone, Angular Router, Reactive Forms y recursos visuales locales. `provideHttpClient()` está configurado para la futura integración.

**Arquitectura prevista:** el frontend Angular se comunicará mediante una API REST con NestJS, que aplicará las reglas de negocio y accederá a PostgreSQL. `backend/` es una carpeta reservada. Los scripts SQL pueden prepararse por separado del frontend.

| Ruta | Contenido |
| --- | --- |
| `frontend/src/app/features/` | Pantallas de acceso y catálogo del sistema de diseño. |
| `frontend/src/app/shared/` | Navegación y diálogo reutilizables. |
| `frontend/src/app/mocks/` | Simulación local de autenticación. |
| `frontend/src/styles/` | Tokens del sistema de diseño. |
| `frontend/public/` | Emblema y fuente local. |
| `frontend/docs/` | Guía de autenticación, sistema de diseño e inventario de Figma. |
| `backend/` | Espacio para el futuro servicio NestJS. |
| `database/` | Esquema, datos ficticios y ejemplos SQL. |

## Ejecutar el frontend

Usa Git, Node.js y npm. El entorno de referencia es **Arch Linux en WSL 2 con Node.js 24.22.3 y npm 12.2.3**. El manifiesto también declara `npm@11.21.3` en `packageManager`. Desde la raíz de una copia del repositorio, ejecuta en la terminal de Linux:

```bash
cd frontend
npm ci
npm start
```

Abre [http://localhost:4200/](http://localhost:4200/). Para compilar en producción, ejecuta `npm run build` desde `frontend/`. La salida del navegador queda en `frontend/dist/taskcardflow/browser/`. El frontend actual funciona sin un servidor NestJS ni una instancia PostgreSQL.

| Ruta | Comportamiento |
| --- | --- |
| `/` | Redirige a `/login`. |
| `/login` | Inicia sesión con una cuenta de demostración creada en la misma pestaña. |
| `/register` | Registra una cuenta de demostración. El campo **ID de usuario** recibe el correo electrónico. |
| `/design-system` | Muestra el catálogo de componentes, tokens y estados visuales. |
| Ruta desconocida | Redirige a `/login`. |

Para probar el acceso, registra un correo y una contraseña ficticios y usa el enlace **Iniciar sesión** en esa misma pestaña. La demo pierde las cuentas al recargar, no crea sesiones ni tokens y no se conecta a PostgreSQL. Usa `localhost` para que Web Crypto esté disponible. Consulta la [guía de autenticación y pruebas](frontend/docs/auth.md).

## Preparar PostgreSQL

Usa una instancia local con soporte vigente y el cliente `psql`. El esquema usa `gen_random_uuid()`, incorporada a partir de PostgreSQL 13. Necesitas un rol que pueda crear la base de desarrollo y ejecutar el esquema. Desde la raíz del repositorio, sustituye `postgres` por tu usuario local si corresponde. Si la instancia usa otro puerto, añade `-p PUERTO` a cada comando.

```bash
psql -X -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE taskcardflow;"
psql -X -h localhost -U postgres -d taskcardflow -v ON_ERROR_STOP=1 -f database/schema.sql
psql -X -h localhost -U postgres -d taskcardflow -v ON_ERROR_STOP=1 -f database/seed.sql
psql -X -h localhost -U postgres -d taskcardflow -v ON_ERROR_STOP=1 -f database/examples.sql
```

| Archivo | Propósito |
| --- | --- |
| [schema.sql](database/schema.sql) | Crea 12 tablas y 17 claves foráneas en una transacción. Ejecútalo una vez sobre una base vacía. |
| [seed.sql](database/seed.sql) | Carga cuatro usuarios y dos tableros ficticios, con UUID fijos, membresías y datos de actividad. Ejecútalo una vez después del esquema. El marcador de contraseña de estos usuarios es deliberadamente inválido. |
| [examples.sql](database/examples.sql) | Usa la carga inicial para demostrar consultas y operaciones, como crear, asignar, mover y archivar tarjetas. Termina con `ROLLBACK` y puede repetirse. |

Los ejemplos se ejecutan en orden porque algunos usan filas creadas en pasos anteriores. Conserva la transacción si ejecutas por separado un bloque que modifica varias tablas. `CURRENT_TIMESTAMP` conserva la hora inicial de la transacción, por lo que varias acciones pueden mostrar la misma marca temporal. Los scripts se revisaron estáticamente y queda pendiente ejecutarlos en una instancia de pruebas. [Modelo relacional V1.0](https://lucid.app/lucidchart/154bcaa3-f36d-480f-bf3e-a319cf0d77dd/edit) · [DER V2.0](https://lucid.app/lucidchart/6fa2d66c-2ec3-4ebf-bc78-85c8aeff0499/edit#der)

### Reglas para la futura integración

El esquema aplica claves, unicidad, obligatoriedad y comprobaciones de fila. NestJS deberá usar un rol de aplicación con permisos limitados y recibir la configuración por `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`, con las credenciales fuera del repositorio. Cada operación atómica debe utilizar una sola conexión.

- **Acceso y roles.** Verificar la membresía y el permiso de cada operación. `ADMIN` gestiona el tablero, `MIEMBRO` colabora según permisos y `OBSERVADOR` tiene acceso de lectura. Crear tablero, membresía del creador e historial en una transacción. Proteger esa membresía contra retiro o degradación.
- **Identidad.** Recortar el correo y aplicar la misma comparación `lower(correo)` al registrar y buscar, de acuerdo con el índice único. Generar el hash antes de guardar la contraseña, rechazar el marcador ficticio y excluir hashes de las respuestas.
- **Pertenencia.** Resolver el tablero de una tarjeta a través de su lista. Mantener movimientos, etiquetas, responsables e historial con tarjeta dentro del mismo tablero. Validar el permiso de escritura para publicar comentarios.
- **WIP y orden.** Bloquear la lista de destino para comprobar el límite en altas, duplicados, traslados, restauraciones y cambios del límite. El criterio de contar solo tarjetas activas sigue pendiente de confirmación. Las posiciones empiezan en cero, admiten huecos y las filas archivadas participan en la unicidad. Bloquear el tablero al ordenar listas y las listas en orden fijo al mover tarjetas. Diferir la unicidad dentro de la transacción cuando se intercambien posiciones.
- **Historial y fechas.** Registrar los cambios en la misma transacción y limitar al rol de aplicación a consultar e insertar en el historial. Actualizar `tarjetas.fecha_actualizacion` al editar, mover o archivar. Retirar asignaciones con `DELETE` y registrar el evento.
- **Borrado físico.** RF-05 y CU-16 requieren eliminar tarjetas y RN-05 exige historial inmutable. Las referencias de historial con `NO ACTION` bloquean el borrado físico de tarjetas referenciadas. Queda pendiente definir la conservación de la auditoría. El archivado es una operación distinta. La única cascada del esquema elimina los ítems cuando se elimina su checklist.

## Diseño y documentación técnica

El sistema de diseño reutiliza tokens CSS, el emblema original y la fuente Inter local. Las referencias de evaluación son 1180 × 740 px para escritorio y 390 × 844 px para celular. [Prototipos de TaskCardFlow en Figma](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4)

- [Sistema de diseño y componentes](frontend/docs/design-system.md)
- [Inventario de 44 prototipos y un frame auxiliar](frontend/docs/figma-frames.json)
- [Autenticación simulada y casos de prueba](frontend/docs/auth.md)
- [Referencia de psql](https://www.postgresql.org/docs/18/app-psql.html) y [conexión a bases de datos en NestJS](https://docs.nestjs.com/techniques/database)

## Colaboración y licencia

Antes de trabajar, comprueba la rama asignada y el estado local con `git status --short --branch`. Identifica la actividad en Jira, limita los cambios a su alcance y registra cómo los validaste. En la revisión en GitHub, incluye la clave de Jira y el resultado de las pruebas. Actualiza el estado de la actividad cuando el equipo apruebe la entrega.

El proyecto está bajo la [licencia MIT](LICENSE), que acredita a Yonier Vega. La fuente Inter se distribuye con su [licencia SIL Open Font License 1.1](frontend/public/fonts/OFL.txt).
