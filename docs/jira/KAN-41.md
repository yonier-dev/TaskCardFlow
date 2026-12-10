# KAN-41 · BE-06 · Implementar gestión del perfil de usuario

## Objetivo y estado

Implementar gestión del perfil de usuario en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico: integrado en main.** El PR #22 se fusionó en `415690d`, con el commit original `b26aca4`, la incorporación de main `305b3ab` y las correcciones `f7598eb`. Quedan el frontend ST04 y la prueba del proxy de despliegue. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Profile y lector local implementados, usuarios.foto_perfil TEXT existente.

**Evidencia.** [profile.ts](../../frontend/src/app/features/profile/profile.ts), contrato §§3/7. [Trazabilidad consolidada](../archive/backend-planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-04 a EP-06. [Contrato normativo V2.1](../api/rest-v2.1.md). |
| Archivos y módulos | src/users/ registra controlador, servicio y repositorio, con auth y guard compartidos. Validación de imagen acotada y configuración de parser por ruta. |
| DTO, servicios y controladores | User, PATCH disperso, foto nullable; currentPassword condicional; confirmPassword requerido para cambio. |
| PostgreSQL | usuarios.nombre/correo/foto_perfil/password_hash y sesiones. |
| SQL parametrizado y transacciones | FOR NO KEY UPDATE en usuario, comparar referencia de hash, bloquear sesiones y revocar en mismo commit. No decodificar bajo lock. |
| Permisos y reglas | Perfil propio. Correo revoca otras sesiones, contraseña todas; foto no expuesta a terceros. |
| Errores y casos límite | 403 CURRENT_PASSWORD_INVALID, 409 EMAIL_DUPLICATE, 413, 415; DOM no acredita formato real. |
| Dependencias de entrega | [KAN-37](KAN-37.md), [KAN-38](KAN-38.md) |

## Integración y correcciones

Para validar la candidatura, la implementación original de Andrés Quiceno, `b26aca401cf8ae7c14496c484efc5fd1a981448d`, se incorporó selectivamente a la rama `integracion/andres-kan41`, basada en `479c9846fd4b8b6b7803387fa5e41b8697dd744a`. Se conservaron sus controladores, transacciones y pruebas funcionales. Se excluyeron la copia histórica del backend y los artefactos de compilación.

- **EP-04.** Perfil propio y proyección User sin hash ni datos de sesión.
- **EP-05.** El correo equivalente normalizado devuelve el perfil sin UPDATE ni revocación. Los cambios de otros campos se aplican normalmente. Al cambiar el correo se verifica la credencial y se revocan las demás sesiones.
- **EP-06.** Cambio de contraseña y revocación total en una transacción, con 204 sin cuerpo.
- **Fotos.** sharp/libvips decodifica todos los píxeles mediante una operación asíncrona sin exponer el raster a JavaScript. Se valida contenedor, MIME, una sola imagen, máximo 2 MiB decodificados, 4096 píxeles por eje y 16 777 216 píxeles. Hay un máximo de dos decodificaciones concurrentes por proceso y un 503 al saturarse. Los datos inválidos se rechazan antes de escribir.
- **HTTP.** El parser de 3 MiB solo corresponde a PATCH /usuarios/me. El resto usa 256 KiB desde el inicio de la lectura, incluso con transferencia por bloques. Se conservan UTF-8, medio JSON, rechazo de compresión y query, CORS y ApiError.

## Evidencia y despliegue

Pasaron **42 unitarias**, **133 HTTP** en PostgreSQL local aislado con TLS y **61 pruebas frontend**, incluida la regresión de ST06/ST07. Las 11 unitarias de perfil y las 11 HTTP de perfil incluyen PNG entrelazado, flujos corruptos con cabecera legible, ausencia de persistencia, sesión conservada, correo equivalente y umbrales HTTP exactos. TypeScript, builds NestJS/Demo/REST y lint aprobaron. npm audit completo y de producción informaron cero avisos.

Se probó `sharp@0.35.6` y libvips 8.18.8 con Node 24.22.3 en Arch Linux WSL x64, glibc 2.44. Se verificó la decodificación de los tres formatos tras `npm ci --omit=dev --include=optional --ignore-scripts`. En el futuro entorno, instalar en la misma arquitectura y libc donde se ejecutará NestJS, con dependencias opcionales habilitadas y sin reutilizar node_modules de otro sistema. Validar allí la carga nativa y PNG/JPEG/WebP antes de publicar. [Instalación de sharp](https://sharp.pixelplumbing.com/install/) · [Límites de entrada](https://sharp.pixelplumbing.com/api-constructor/)

El repositorio no define el proxy de producción. Se requiere configurar 3 MiB exclusivamente en EP-05, conservar 256 KiB para el resto y verificar su manejo de 413. La activación del formulario Angular corresponde a ST04. EP-24/KAN-44 permanece pendiente. [Aceptación](../testing/acceptance.md#verificación-de-kan-41) · [Postman](../integration/postman/usage.md)

Para mantener el crédito del aporte original al publicar el corte, registrar la referencia `b26aca4` y el crédito a Andrés Quiceno en el mensaje del futuro commit. La rama local permanece sin commit.
