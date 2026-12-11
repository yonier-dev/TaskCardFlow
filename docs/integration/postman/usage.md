# Colección local de TaskCardFlow · REST V2.1

La colección conserva la disponibilidad del corte histórico usado por su recorrido. Para conocer las operaciones disponibles en main y las conectadas en Angular, consulta el [estado actual](../../PROJECT_STATUS.md).

Importar en Postman los dos JSON de este directorio y seleccionar **TaskCardFlow · fixture local KAN-48**. Se requiere un ejecutor que admita `pm.execution.skipRequest`, `pm.execution.setNextRequest` y `await pm.sendRequest`. Para WSL se puede usar Postman Desktop en Windows con acceso al loopback de WSL habilitado. El entorno importado deja vacíos el token y la prueba de aislamiento.

## Preparar el fixture

Desde la raíz del repositorio, con las dependencias existentes y Node, PostgreSQL y OpenSSL disponibles en el mismo entorno:

```sh
(cd backend && npm run build)
bash backend/test/run-auth-local.sh --postman
```

El script instala el esquema en un clúster PostgreSQL temporal con TLS verificado y luego levanta el backend de prueba en un puerto de loopback dinámico. Copiar **baseUrl** e **isolationProof** de esa ejecución al entorno local de Postman. La colección verifica `/_kan48/isolation` antes de enviar las solicitudes. El servidor de pruebas exige la misma prueba efímera en la cabecera `X-KAN48-Isolation`. Una instancia local servida con el arranque habitual carece de esta comprobación y se omite. Mantener el entorno local, desactivar seguimiento de redirecciones si el cliente lo impone y cerrar el fixture con Ctrl+C para retirar los datos. No exportar un entorno poblado ni copiar su prueba de aislamiento a un entorno compartido.

## Ejecutar

1. Mantener `allowUnavailable=false`. Ejecutar la **colección entera** desde EP-01 en Collection Runner, con una iteración y el entorno local seleccionado.
2. El recorrido enlaza 24 peticiones canónicas y 16 escenarios ejecutables (40 pasos). Genera dos correos ficticios únicos y reutiliza el token, las identidades y los recursos capturados. Un estado o cuerpo inesperado corta el encadenamiento.
3. Logout limpia accessToken; el token revocado se conserva temporalmente para probar su rechazo e idempotencia y luego se elimina junto con el token colaborador. Si se interrumpe la ejecución, limpiar las variables de sesión y cerrar el fixture.

Para usar **Send** de forma individual, preparar de antemano los identificadores y la sesión del escenario. Las rutas externas o pendientes están etiquetadas y bloqueadas por defecto, también al usar Send. `allowUnavailable=true` se reserva para verificar una revisión local futura que ya haya integrado la ruta. Por ejemplo, EP-25 requiere preparar membresía y etiqueta de ese tablero y tomar `selectorsVersion` de EP-20 al abrir el borrador.

EP-24 usa por defecto `{{listId}}` como origen y destino y `{{cardId}}` como autoancla. Este paso del Runner verifica la respuesta de un no-op dentro de la misma lista. El traslado efectivo se puede probar con **Send** en el fixture, con token ADMIN y estos valores en la ruta y el cuerpo:

- `cardId` identifica una tarjeta activa. `sourceId` es el UUID de su lista actual.
- `destinationId` es el UUID de otra lista activa del mismo tablero con cupo WIP. Sustituye el valor predeterminado de ese campo en el cuerpo.
- `beforeId` es el UUID de una tarjeta activa en el destino, o `null` para mover al final. Sustituye la autoancla del cuerpo.

El script de respuesta comprueba las listas implicadas, la tarjeta en el destino y la coherencia del WIP. Para comprobar que la autoancla dejó intacta la persistencia, usa las pruebas HTTP de aceptación.

## Verificación reproducible

Desde la raíz: `node backend/test/validate-postman.mjs`. Se cotejan método, ruta, autenticación, estado de éxito y DTO con REST V2.1, además de variables, scripts, clasificación y encadenamiento. La comprobación de EP-24 usa respuestas sintéticas y verifica que el script rechace una lista de resultados vacía. El tráfico HTTP de Postman se verifica al ejecutar el Runner o Send contra el fixture local. La suite oficial de integración se ejecuta con `bash backend/test/run-auth-local.sh`, sin modo Postman. [Evidencia de la colección](../kan-48/07-rest-collection.md) · [Evidencia integrada](../kan-48/08-integrated-validation.md)

El corte de perfil agrega EP-04 y EP-05 tras el primer login. Al finalizar las comprobaciones de logout, ESC-18 inicia una sesión nueva para EP-06, que cambia la contraseña ficticia y elimina el token local tras el 204. La clasificación de otras rutas conserva el alcance del recorrido anterior.
