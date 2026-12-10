# Autenticación

## Modo REST

El formulario de registro valida nombre, correo y una contraseña de 8 a 128 puntos de código. El alta confirmada conduce a `/login`. Un inicio correcto abre Mis tableros. La navegación muestra el avatar de la identidad devuelta por la API y la acción **Salir**. [Tableros y miembros REST](../../integration/kan-33/02-boards-members.md) El token existe solo en memoria y la sesión termina al expirar, recargar o salir. Si se pierde la respuesta al salir, la interfaz confirma el cierre local e indica que la revocación quedó sin confirmar. El formulario conserva los campos no sensibles y ofrece feedback de validación, duplicados, credenciales, red y límites de intentos. [Configuración y evidencia](../../integration/kan-33/01-http-authentication.md)

## Modo Demo

El componente [Auth](../../../frontend/src/app/features/auth) ofrece las pantallas `/register` y `/login`. **ID de usuario** recibe el correo electrónico. Al registrar una cuenta, la pantalla confirma el alta y permite continuar a inicio de sesión. Un inicio correcto abre **Mis tableros**. **Salir** cierra la sesión y devuelve a `/login`.

| Campo | Validación |
| --- | --- |
| Nombre de registro | Obligatorio tras quitar espacios en los extremos, con hasta 120 caracteres. |
| ID de usuario | Correo válido de hasta 254 caracteres. El servicio recorta y compara en minúsculas. Un correo equivalente a otro registrado produce un mensaje de cuenta duplicada. |
| Contraseña | Obligatoria. El registro de demostración carece de requisitos adicionales de longitud o complejidad. |

Los formularios reactivos muestran los errores junto a los campos y enfocan el primero que requiere corrección. Durante una solicitud válida, la interfaz muestra **Procesando** e impide repetir el envío. Un correo desconocido o una contraseña incorrecta producen el mismo mensaje de acceso inválido. El componente cancela el intento de ingreso al destruirse. [AuthMock](../../../frontend/src/app/mocks/auth.mock.ts) invalida solicitudes anteriores cuando comienza otro ingreso o se cierra la sesión. Una respuesta tardía queda descartada.

El servicio guarda el ID interno, los datos del perfil y una huella SHA-256 de demostración. La sesión en memoria referencia la cuenta, sin token persistente. Cerrar sesión permite cambiar de cuenta dentro de la misma pestaña y conserva los datos del mock. Una recarga reinicia cuentas, sesión y datos del área de trabajo. El guard de sesión protege las rutas de tableros y Kanban en la interfaz. La autorización del servidor pertenece a la [integración REST](../../integration/rest-integration.md).

El [perfil](profile.md) permite cambiar el correo utilizado para iniciar sesión sin cambiar el ID interno. Los diseños 01 y 02 del [inventario](../design/figma-frames.json) sirven como referencia visual.
