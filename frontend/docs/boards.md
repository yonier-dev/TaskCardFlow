# KAN-24 · Gestión de tableros

La ruta [Mis tableros](http://localhost:4200/boards) requiere una sesión de demostración. La pantalla permite consultar tableros activos y archivados, crear, cambiar el nombre, archivar y restaurar. Los diálogos permiten cancelar con el botón **Cancelar** o con Escape.

## Referencias visuales

| Diseño | Escritorio · 1180 × 740 | Celular · 390 × 844 |
| --- | --- | --- |
| 03 · Mis tableros | [9:85](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-85) | [9:117](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-117) |
| 04 · Crear tablero | [9:147](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-147) | [9:191](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-191) |
| 05 · Editar tablero | [9:233](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-233) | [9:281](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-281) |
| 06 · Archivar tablero | [9:327](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-327) | [9:368](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-368) |
| 07 · Tableros archivados | [9:407](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-407) | [9:432](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-432) |
| 08 · Restaurar tablero | [9:455](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-455) | [9:492](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-492) |

Se usaron los metadatos y las propiedades de capa disponibles mediante el MCP oficial, el [inventario](figma-frames.json) y las capturas devueltas de Mis tableros de escritorio y Restaurar de celular. Las tarjetas respetan los anchos de referencia de 230 y 324 px, los diálogos los de 450 y 324 px, y se conserva el breakpoint de 768 px. El diseño de escritorio muestra **Perfil** y el móvil solo el avatar. En esta actividad se muestra el avatar y **Salir** en ambos tamaños, con la gestión de perfil pendiente. El borde de selección y los mensajes de estado permiten identificar el tablero sobre el que actúa la barra de herramientas.

## Datos y comportamiento

- `models/board.ts` representa los identificadores del tablero y su creador, nombre, fecha de creación, archivado y la relación de membresía. El nombre es obligatorio, se recorta y se limita a 120 caracteres según PostgreSQL. **Tablero Kanban** es un texto de presentación, ya que el esquema no contiene descripción de tablero.
- `mocks/boards.mock.ts` administra los datos en memoria. Cada cuenta nueva empieza sin tableros. Crear un tablero crea también la membresía `ADMIN` del creador. La consulta filtra por membresía y las mutaciones vuelven a comprobar la sesión y el permiso `ADMIN`. Cerrar sesión conserva las cuentas y tableros mientras se mantenga la aplicación abierta. Recargar elimina el estado de demostración.
- `features/boards/` usa formularios reactivos para crear y renombrar. Reutiliza los componentes de navegación y diálogo de KAN-22. Seleccionar una tarjeta permite operar sobre ella en la misma vista. Usa **Abrir tablero** para acceder a la [vista Kanban](kanban.md) de un tablero activo.
- El archivado confirmado mueve el tablero al filtro **Archivados** sin quitar su identidad ni membresía. Restaurar lo devuelve a **Activos**. Dentro del alcance confirmado no hay eliminación definitiva. Los prototipos muestran archivado y restauración. El esquema conserva un campo de archivado en tableros. Cualquier requisito de borrado físico requiere revisión del equipo.

## Prueba local

1. Abre `/boards` sin iniciar sesión y comprueba que redirige a `/login`.
2. Registra una cuenta ficticia e inicia sesión desde la misma pestaña. En **Mis tableros**, verifica que la lista inicial está vacía.
3. Abre **Crear tablero**. Prueba un nombre vacío o espacios, después crea uno válido. Selecciónalo y usa **Editar**. Verifica que cancelar conserva el nombre y que guardar lo actualiza.
4. Comprueba que Escape o **Cancelar** en **Archivar tablero** mantienen la tarjeta activa. Confirma el archivado, cambia a **Archivados** y practica la cancelación y confirmación de **Restaurar**.
5. Usa **Salir** y registra una segunda cuenta sin recargar. Comprueba que sus listas están vacías y vuelve a la primera cuenta para verificar que conserva sus tableros.
6. Repite el recorrido con teclado y en las dos dimensiones de referencia. El foco vuelve al disparador al cerrar el diálogo cuando sigue disponible.

## Integración pendiente

El guard y las comprobaciones en memoria sirven para demostrar el flujo de interfaz. La autenticación, la autorización y la persistencia reales deberán resolverse en NestJS con PostgreSQL. La futura API deberá determinar su contrato y ejecutar la creación del tablero y la membresía en una transacción. La [gestión de miembros](members.md) permite compartir tableros con otras cuentas de demostración. La gestión de tarjetas queda pendiente.
