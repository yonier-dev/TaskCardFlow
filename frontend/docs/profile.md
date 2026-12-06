# KAN-26 · Perfil de usuario

Abre `/boards` con una sesión de demostración y pulsa **Perfil** en escritorio o el avatar en móvil. El perfil y el cambio de contraseña son diálogos sobre Mis tableros. Reutilizan la navegación y el diálogo nativo de KAN-22.

| Prototipo | Escritorio · 1180 × 740 | Móvil · 390 × 844 |
| --- | --- | --- |
| 20 · Perfil de usuario | [9:4049](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4049) | [9:4133](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4133) |
| 21 · Cambio de contraseña | [9:4214](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4214) | [9:4298](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4298) |

Las capturas y las propiedades de las cuatro variantes confirmaron anchos de diálogo de 450 y 324 px. El fondo actual es Mis tableros. Los frames muestran los diálogos sobre una vista Kanban que se implementará en KAN-27.

## Datos y decisiones

- **Nombre y correo.** Se recortan espacios y se aplican los límites de 120 y 254 caracteres de PostgreSQL. El correo debe tener un formato válido y se compara sin distinguir mayúsculas. El cambio actualiza la cuenta de acceso y conserva el mismo ID de usuario y sus tableros.
- **Foto.** Cambiar foto permite elegir un archivo PNG, JPEG o WebP de hasta 2 MB y muestra una vista previa. El tamaño máximo limita el uso de memoria en la demo. El archivo se lee en el navegador y solo se aplica al guardar. Cancelar o cerrar el perfil descarta el borrador. La foto guardada sustituye las iniciales del avatar en la navegación.
- **Contraseña.** Se requieren los tres campos de Figma. El mock valida la contraseña actual y el formulario exige que coincidan la nueva y su confirmación. El repositorio no define longitud mínima ni complejidad adicional. Cancelar vuelve al perfil y descarta el borrador de contraseña. Escape cierra el diálogo. Un cambio de contraseña confirmado se guarda sin requerir Guardar perfil.
- **Simulación.** El servicio mantiene una sola colección de cuentas en memoria. La sesión referencia el ID interno, que también vincula los tableros. La huella de demostración se calcula con ese ID y la contraseña. La aplicación no guarda contraseñas en texto claro, tokens ni credenciales en almacenamiento persistente. La recarga reinicia todos los datos de prueba. Este mecanismo no sustituye la futura autenticación REST.

## Pruebas

1. Crea dos cuentas ficticias. Con la primera, crea un tablero, abre Perfil y prueba nombre vacío, correo inválido y el correo de la otra cuenta.
2. Edita el nombre y pulsa Cancelar. Al reabrir, el dato anterior debe seguir visible. Guarda un nombre y un correo nuevos. Comprueba las iniciales y que el tablero sigue disponible.
3. En Cambiar contraseña, prueba los campos vacíos, una confirmación distinta y una contraseña actual incorrecta. Guarda una contraseña válida, cierra sesión e inicia con el correo y contraseña nuevos. Verifica que los datos anteriores sean rechazados y que se conserve el tablero.
4. Para validar la foto, elige una imagen de prueba y cancela. Vuelve a seleccionarla, guarda y comprueba el avatar de escritorio y móvil.
5. Repite los diálogos con teclado y en los dos tamaños de referencia. Comprueba que Escape devuelve el foco al botón Perfil o al avatar.

Se verificaron en el navegador los flujos de registro, edición, cancelación, correo duplicado, contraseña y reingreso, además de creación, archivado y restauración de un tablero. Se verificaron las cuatro variantes de diálogo en los tamaños de referencia. La revisión automática del navegador rechazó la selección del archivo de prueba, por lo que el recorrido de la foto queda pendiente de prueba manual.
