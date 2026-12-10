# Perfil de usuario

El perfil se abre desde **Perfil** en escritorio o desde el avatar en móvil. Está disponible tanto en **Mis tableros** como en **Kanban**. [Profile](../../../frontend/src/app/features/profile) utiliza la navegación y el diálogo compartidos.

- **Nombre y correo.** Se recortan espacios y se aplican límites de 120 y 254 caracteres. El correo debe tener un formato válido y ser único sin distinción de mayúsculas. Al guardar, el nuevo correo pasa a ser el ID de acceso. El ID interno permanece estable y conserva los tableros y las membresías.
- **Fotografía.** **Cambiar foto** acepta archivos no vacíos con tipo JPEG, PNG o WebP y hasta 2 MiB. La aplicación verifica tipo y tamaño y lee el archivo en el navegador. La vista previa pertenece al borrador hasta guardar. Cerrar o cancelar recupera la foto anterior. La foto guardada reemplaza las iniciales en el avatar.
- **Contraseña.** **Cambiar contraseña** exige la contraseña actual, la nueva y su confirmación. El formulario comprueba la coincidencia y el servicio valida la contraseña actual. Un cambio confirmado se aplica inmediatamente, sin guardar el formulario del perfil. **Cancelar** en el formulario de contraseña vuelve al perfil y descarta sus campos. Escape cierra el diálogo compartido.

Los datos y la sesión se mantienen en el [servicio de autenticación de demostración](authentication.md). Las referencias visuales corresponden a los diseños 20 y 21 del [inventario](../design/figma-frames.json).
