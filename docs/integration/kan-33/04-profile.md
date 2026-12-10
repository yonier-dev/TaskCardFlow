# KAN-33 · ST04 · Perfil REST

Implementado y validado en el árbol de trabajo de yonier sobre 95be681. Pendiente de integración en main. La API de KAN-41 ya está en main vía PR #22. La referencia local de main conserva 32/38 operaciones Angular. ST04 eleva la cobertura local a **35/38**. Quedan EP-24, EP-37 y EP-38. [Trazabilidad](../rest-traceability.md)

## Rutas y estado

| Operación | Solicitud Angular | Confirmación y reconciliación |
| --- | --- | --- |
| EP-04 GET /usuarios/me | Bearer, sin cuerpo, al abrir el diálogo. Reintento explícito si falla la carga. | 200 User actualiza la sesión y carga el formulario. El interceptor trata el 401 de la generación vigente. |
| EP-05 PATCH /usuarios/me | Campos editados tras normalizar. Foto omitida si permanece igual, null para quitarla. Contraseña actual solo ante un cambio efectivo de correo. | 200 User actualiza la identidad sin rotar el Bearer. Un cambio efectivo de correo revoca las otras sesiones. |
| EP-06 PATCH /usuarios/me/password | Contraseña actual, nueva y confirmación exacta. | 204 sin cuerpo limpia la credencial local. La confirmación se renderiza antes de navegar a login y permanece visible allí. El servidor revoca todas las sesiones. |

El diálogo se reutiliza en Mis tableros y Kanban. En REST, la identidad de Session actualiza el avatar y las proyecciones de la propia cuenta en responsables, personas, miembros y autores de comentarios. Los permisos y los datos de terceros siguen las proyecciones de cada operación. Demo conserva AuthMock y su comportamiento de sesión. [Guía de perfil](../../frontend/functional/profile.md)

## Concurrencia, errores y foto

ProfileRest serializa las operaciones del perfil de una misma generación. Cerrar el diálogo invalida su borrador y su lector de archivos. Una escritura en vuelo puede terminar en el servidor y su respuesta solo actualiza la sesión de origen si sigue vigente. Los formularios conservan los valores editados tras 403, 409 o rechazo de foto y llevan el foco al control de reautenticación o correo cuando corresponde.

Un fallo ambiguo de escritura consulta EP-04 una vez. Para EP-05 se actualiza la base de comparación y se preservan los campos editados. Si tampoco responde la lectura, se exige consultar antes de guardar de nuevo. Para EP-06, un 401 durante la comprobación cierra la sesión con un aviso de resultado incierto. Si la sesión continúa, el usuario recibe un aviso para verificar su acceso. Los PATCH requieren una acción explícita del usuario.

Angular limita el archivo a JPEG, PNG o WebP de 1 byte a 2 MiB y presenta la vista previa con FileReader. NestJS verifica MIME, contenido decodificado, dimensiones y formato estático. Queda comprobar en el proxy de entrega el máximo de 3 MiB de JSON exclusivo de EP-05 y el 413 correspondiente. [Contrato REST V2.1](../../api/rest-v2.1.md)

## Validación en Arch Linux WSL

| Comprobación | Resultado |
| --- | --- |
| TypeScript | Frontend y backend aprobados. |
| Builds | Angular Demo y REST aprobados. Build NestJS aprobado. |
| Regresión frontend | 70 aprobadas, 0 fallidas y 2 casos conectados omitidos en la ejecución sin activación. |
| ST04 conectado | Caso aprobado en ejecución explícita. 10 pruebas de perfil aprobadas en total en esa ejecución. |
| ST06 conectado | Caso previo aprobado en ejecución explícita con el mismo fixture. |
| Backend | 42 unitarias y 133 HTTP aprobadas. Lint sin errores ni advertencias. |
| Navegador REST | Microsoft Edge headless en escritorio y ancho móvil. Validó entrada desde Mis tableros y Kanban, correo equivalente, contraseña condicional, 403 con borrador, vista previa, avatar, eliminación de foto, confirmación de EP-06 y nuevo inicio de sesión. |
| Navegador Demo | Microsoft Edge headless. Registro, inicio de sesión, correo editable y cambio de contraseña con sesión conservada. |

El caso conectado usa Angular HttpClient y el interceptor sobre NestJS y PostgreSQL **18.7** temporal con TLS. Verifica perfil propio, foto válida e inválida, duplicado, contraseña incorrecta, revocación de otras sesiones al cambiar correo y revocación total al cambiar contraseña con respuesta 204 descartada en el transporte. El recorrido del navegador usó el build REST con un servidor local del mismo origen y la misma clase de fixture. Supabase quedó fuera de estas ejecuciones.

En los intentos iniciales, el build backend encontró una instalación local incompleta de dependencias. Se restauró con npm ci según el lockfile. TypeScript detectó retornos implícitos y el build de plantilla detectó una referencia de perfil invocada como función. Las primeras dos pruebas de formulario detectaron un acceso a FileReader sin lector en Node. El primer guion del navegador Demo esperaba una redirección automática al registrar y se corrigió para seguir el enlace de inicio de sesión. Las ejecuciones finales de arriba pasaron.

Desde la raíz del repositorio:

```sh
(cd frontend && npx --no-install tsc --noEmit -p tsconfig.app.json && npm run build && npm run build -- --configuration rest)
(cd frontend && node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/*.test.ts)
(cd backend && npx --no-install tsc --noEmit --incremental false && npm run lint && npm run build && npm test)
bash backend/test/run-auth-local.sh
```

Para repetir el caso ST04 conectado, compila el backend y arranca el fixture con un puerto libre. En otra terminal activa el caso de perfil con el mismo puerto. Detén el fixture al finalizar.

```sh
KAN33_FIXTURE_PORT=47322 bash frontend/tests/integration/run-auth-rest-local.sh
(cd frontend && KAN33_FIXTURE_PORT=47322 KAN33_ST04_CONNECTED=1 node --import ./tests/audit/load-typescript.mjs --test tests/audit/rest-profile.test.ts)
```

## Cierre de auditoría

- Las vistas aplican la edición del perfil de inmediato a las lecturas de tablero, padrón y comentarios iniciadas antes del cambio. Una lectura posterior conserva la proyección recibida del servidor.
- Si un 401 protegido llega antes del 204 de EP-06, se retira la credencial de inmediato y se espera el resultado de la petición vigente. El 204 confirma el cambio de esa generación. Un nuevo intento de login cancela esa posibilidad.
- El ejecutor ST06 y el fixture de KAN-33 usan el mismo puerto, configurado mediante KAN33_FIXTURE_PORT. Conservan 3000 como valor predeterminado.

TypeScript y builds Angular Demo y REST aprobados. Pasaron 56 pruebas específicas de autenticación, tableros, Kanban y perfil, incluido ST04 conectado con PostgreSQL 18.7 aislado y TLS. Pasó también ST06 conectado ejecutado mediante su script en un puerto alternativo. El primer ensayo del caso de padrón falló porque el test omitía el ID del tablero al abrirlo. La ejecución final pasó con la entrada pública correcta. Los builds de backend, su regresión y los recorridos completos de navegador pertenecen a la evidencia previa del corte.

## Aceptación manual reportada por Yonier

| Área | Aprobadas |
| --- | ---: |
| Perfil | 6/6 |
| Fotografía | 5/5 |
| Correo y sesiones | 6/6 |
| Contraseña | 7/7 |
| Móvil y Demo | 7/7 |
| **Total** | **31/31** |

Yonier realizó las comprobaciones REST manuales con cuentas de prueba en Supabase. Las pruebas automatizadas de este cierre corrieron contra PostgreSQL local aislado. La conformidad del límite de cuerpo de EP-05 en el proxy queda pendiente de verificación específica.

## Guía manual para Yonier

1. Inicia Angular REST local y el fixture aislado según el [README](../../../README.md#ejecución-con-dos-terminales). Crea dos cuentas ficticias. Abre la primera en dos sesiones independientes y deja la segunda para comprobar correo duplicado.
2. Abre el perfil desde Mis tableros en escritorio y desde el avatar de Kanban en una vista móvil. Edita nombre y un correo equivalente con otras mayúsculas. Guarda y confirma que la otra sesión sigue vigente.
3. Selecciona una imagen PNG, JPEG o WebP de hasta 2 MiB. Comprueba la vista previa, cancela, vuelve a seleccionarla y guarda. Verifica el avatar en ambas vistas. Quita la foto y vuelve a guardar. Prueba también un tipo no permitido.
4. Escribe el correo de la segunda cuenta y prueba primero una contraseña actual incorrecta y luego la correcta. Comprueba el foco y el borrador tras el 403 y el mensaje de duplicado. Guarda un correo nuevo disponible. La pestaña actual sigue en uso. En la otra, abre el perfil y verifica que vuelve a login.
5. Cambia la contraseña. Verifica que una confirmación distinta impide el envío. Con datos válidos, comprueba el aviso en login y vuelve a ingresar con el correo y la contraseña nuevos. Repite una operación protegida en otra sesión que hubieras abierto antes del cambio y confirma que termina.
6. Repite las acciones básicas en Demo. Comprueba que el correo se edita sin contraseña adicional y que cambiar la contraseña conserva la sesión Demo.
