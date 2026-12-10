# Preparar el despliegue

La entrega pública de Angular y NestJS está pendiente de verificación. KAN-51 agrupa la preparación y requiere la aceptación de la integración REST y de los casos de seguridad. El [registro de PostgreSQL](../database/postgresql.md) describe la infraestructura histórica y [migraciones](../database/migrations.md) indica cuándo corresponde aplicar M01/M02.

1. Construir Angular con `npm run build -- --configuration rest` y NestJS con `npm run build`. Copiar los artefactos y verificar el binario nativo de Sharp en el runtime objetivo.
2. Configurar variables y secretos del backend según el [README](../../README.md), con rol restringido, CA verificada, HTTPS y política CORS compatible con el origen real.
3. Enrutar `/api/v1` hacia NestJS. Configurar 3 MiB en EP-05 y conservar 256 KiB para las demás escrituras JSON. Comprobar errores 413, no aceptación de compresión y el comportamiento CORS sobre el proxy objetivo.
4. Verificar compatibilidad del esquema, grants, restricciones y RLS con el procedimiento autorizado. Programar respaldo y ventana antes de cualquier migración.
5. Ejecutar aceptación en un entorno aislado, preparar reversión de artefactos y documentar los resultados antes de publicar.

[Entrega KAN-51](../jira/KAN-51.md) · [Seguridad](../security/backend.md)
