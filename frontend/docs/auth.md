# KAN-23 · Registro e inicio de sesión

Desde `frontend/` en Arch Linux WSL, ejecuta `npm start` y abre
`http://localhost:4200/`. La raíz lleva a `/login` y el catálogo sigue en
`/design-system`.

## Prueba local

1. En Iniciar sesión, pulsa el botón con el formulario vacío y prueba
   `correo-invalido` en ID de usuario.
2. En Crear cuenta, registra `prueba@example.test` con un nombre y una contraseña
   de ejemplo. Comprueba el estado Procesando y el mensaje de confirmación.
3. Intenta registrar el mismo correo con otras mayúsculas. Debe aparecer un
   error de cuenta duplicada.
4. Usa el enlace Iniciar sesión y prueba primero una contraseña incorrecta.
   Vuelve a intentarlo con la contraseña de ejemplo que elegiste. Al acertar, la aplicación
   crea una sesión en memoria y abre `/boards`.
5. Usa **Salir** para cerrar la sesión simulada. Recarga para reiniciar las cuentas y los tableros de demostración. Mantén la misma
   pestaña y navega con los enlaces Angular para conservar la cuenta en memoria.

## Referencias y decisiones

- Registro en Figma: `9:5` y `9:26`. Iniciar sesión: `9:47` y `9:66`.
  Las referencias directas están en [figma-frames.json](figma-frames.json).
- Se conserva la etiqueta ID de usuario. En esta demostración se introduce en
  ese campo el correo, porque el modelo PostgreSQL requiere correo y genera
  un UUID interno. El enlace de vuelta al inicio de sesión se añadió al
  registro para permitir la navegación en ambos sentidos.
- El nombre y el correo siguen los límites de 120 y 254 caracteres del esquema.
  La contraseña es obligatoria. Los cuatro frames carecen de campo de
  confirmación y el repositorio no define una política de longitud o complejidad.
- Los formularios usan `ReactiveFormsModule`, `FormGroup`, `FormControl`
  y `Validators` de Angular. `@angular/forms` 22.3.2 coincide con la
  versión efectiva de `@angular/core`. Las señales exponen los mensajes y
  el estado de procesamiento. Los mensajes se asocian a sus campos con
  `aria-describedby` y el envío inválido enfoca el primer campo con error.
- Los contenedores reutilizan los estilos de KAN-22. En reposo, los anchos de
  referencia son 390 px en escritorio y 335 px en celular. Los mensajes de
  error y confirmación amplían el panel cuando hacen falta.

Consulta [gestión de tableros](boards.md) para probar la ruta protegida y el aislamiento entre cuentas.

Puedes modificar el correo y la contraseña de demostración desde [Perfil de usuario](profile.md). El correo nuevo pasa a ser el ID de acceso. El identificador interno de la cuenta se conserva y mantiene la relación con sus tableros.

## Integración pendiente

`src/app/mocks/auth.mock.ts` es la única implementación de autenticación en
esta fase. Guarda en memoria el nombre y una huella SHA-256 de los datos de
prueba, los datos del perfil y el ID de la sesión simulada. La sesión carece de token y los datos se pierden al recargar. Usa un contexto seguro para
Web Crypto, como el servidor en `localhost`. Utiliza contraseñas de ejemplo.

El repositorio solo contiene el esquema de almacenamiento. El contrato REST
de autenticación queda pendiente para KAN-33, incluidos endpoints, modelos de
solicitud y respuesta, reglas de contraseña, errores y mecanismo de sesión.
Una vez acordado, sustituir el mock por un servicio HTTP y adaptar el modelo de
identidad al contrato. La huella de la demostración no es un mecanismo de
seguridad ni un modelo para el hash de producción.
