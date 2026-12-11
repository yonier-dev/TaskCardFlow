# Preparar el despliegue

La entrega pública de Angular y NestJS está pendiente de verificación. KAN-51 agrupa la preparación y requiere la aceptación de la integración REST y de los casos de seguridad. El [registro de PostgreSQL](../database/postgresql.md) describe la infraestructura histórica y [migraciones](../database/migrations.md) indica cuándo corresponde aplicar M01/M02.

1. Construir Angular con `npm run build -- --configuration rest` y NestJS con `npm run build`. Copiar los artefactos y verificar el binario nativo de Sharp en el runtime objetivo.
2. Configurar variables y secretos del backend según el [README](../../README.md), con rol restringido, CA verificada, HTTPS y política CORS compatible con el origen real.
3. Enrutar `/api/v1` hacia NestJS. Configurar 3 MiB en EP-05 y conservar 256 KiB para las demás escrituras JSON. Comprobar errores 413, no aceptación de compresión y el comportamiento CORS sobre el proxy objetivo.
4. Verificar compatibilidad del esquema, grants, restricciones y RLS con el procedimiento autorizado. Programar respaldo y ventana antes de cualquier migración.
5. Ejecutar aceptación en un entorno aislado, preparar reversión de artefactos y documentar los resultados antes de publicar.

[Entrega KAN-51](../jira/KAN-51.md) · [Seguridad](../security/backend.md)

## Propuesta revisable para Vercel, Render y Supabase

El [informe de auditoría](../testing/auditoria-produccion-2026-12-11.md) registra la evidencia local y el dictamen. Esta configuración requiere validación en una vista previa aislada antes de promoverla.

### Vercel

- Fijar la raíz del proyecto en frontend. Validar Node 24 y registrar la versión de npm usada por el build. Instalar con npm ci y construir con npm run build -- --configuration production,rest. El directorio de publicación esperado es dist/taskcardflow/browser. Confirmar la ruta en los logs.
- El cliente REST usa /api/v1 en su propio origen. Enrutar esa ruta antes del fallback SPA y conservar la ruta completa al reenviar. El ejemplo usa un dominio reservado. Confirmar en preview la resolución de recursos estáticos, rutas profundas y errores de API. [Rewrites en Vercel](https://vercel.com/docs/routing/rewrites)

~~~json
{
  "installCommand": "npm ci",
  "buildCommand": "npm run build -- --configuration production,rest",
  "outputDirectory": "dist/taskcardflow/browser",
  "rewrites": [
    {
      "source": "/api/v1/:path*",
      "destination": "https://taskcardflow-render.example/api/v1/:path*"
    },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
~~~

- Desde el navegador, comprobar un enlace profundo y un recurso JS. Para la API, verificar reenvío de Authorization, Content-Type e If-Match, exposición de Retry-After para CORS directo, preservación de Cache-Control no-store y códigos 401, 403, 404, 413 y 415. Comprobar HTTPS en ambos tramos y excluir /api/v1 de la caché del CDN.
- La aceptación del proxy exige demostrar JSON UTF-8, rechazo de compresión y límite efectivo de 3 MiB en EP-05 y 256 KiB en las demás escrituras. La regla del ejemplo requiere configurar estos límites por separado. Si el proxy objetivo carece de ese control, hay que aprobar una solución de ingreso antes de publicar.

### Render

| Ajuste | Valor para preparar la vista previa |
| --- | --- |
| Directorio raíz | backend |
| Instalación y build | npm ci && npm run build |
| Inicio | npm run start:prod |
| Runtime de referencia | Node 24.22.3 y npm 12.2.3 en WSL. Confirmar el runtime y las dependencias nativas del contenedor. |
| Variables | NODE_ENV=production. JWT_SECRET, DATABASE_URL y DATABASE_CA_PATH mediante variables autorizadas. CORS_ORIGIN con el origen HTTPS exacto del frontend. NestJS escucha el PORT asignado. |
| Sondeo de proceso | GET /. El arranque comprueba PostgreSQL y este sondeo acredita respuesta HTTP. Para disponibilidad continua, verificar una operación autorizada de lectura que dependa de PostgreSQL. |

[Runtime de Node](https://render.com/docs/node-version) · [Puerto web](https://render.com/docs/web-services) · [Sondeos HTTP](https://render.com/docs/health-checks)

- El limitador de autenticación emplea la dirección del socket y un contador local al proceso. Medir en el proxy objetivo que clientes independientes no comparten una identidad de red y que la aplicación solo usa una identidad provista por el ingreso confiable. Mantener bloqueada la publicación hasta acreditarlo. Los encabezados de IP aportados por un cliente carecen de autoridad.
- Comprobar carga y decodificación de Sharp con instalación limpia de producción. Revisar que los logs de aplicación y de plataforma omitan cabeceras Bearer, credenciales, fotos y cuerpos.
- Seleccionar conjuntamente el artefacto frontend y backend conocido, conservar sus identificadores y ensayar el retorno a ambos en preview. Revisar las variables vigentes al revertir Render, ya que la reversión puede recuperar artefactos sin restaurar toda la configuración del servicio. [Rollback de Render](https://render.com/docs/rollbacks)

### Supabase

- Proveer la URI de Session Pooler en modo sesión, su CA autorizada y el rol de aplicación. Verificar TLS con validación de certificado y host, identidad efectiva, grants por tabla, políticas y estado del Data API. El fixture ejercitó TLS y un rol no propietario sin BYPASSRLS. Comprobar las políticas y los privilegios de la instancia compartida en una revisión autorizada. [Conexión a PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres) · [TLS](https://supabase.com/docs/guides/platform/ssl-enforcement)
- El pool abre hasta tres conexiones por proceso. Comparar el peor caso durante escalado y solapamiento de despliegues con los límites efectivos del pooler. Medir latencia y consultas por tablero con el conjunto de datos esperado.
- Antes de cualquier migración, registrar RPO, RTO, retención y responsable del respaldo. Restaurar primero en una instancia aislada, revisar recuentos y constraints, probar autenticación y colaboración y confirmar el plan de retorno. El ensayo local de pg_dump/pg_restore y la aplicación de M01/M02 están descritos en el informe. [Respaldos de Supabase](https://supabase.com/docs/guides/platform/backups)

### Automatización propuesta

Para GitHub Actions, usar trabajos de backend y frontend con instalación desde ambos lockfiles y Node fijado. Verificar TypeScript, lint, suites y builds en cada cambio. Un trabajo de integración puede usar los binarios PostgreSQL y OpenSSL del ejecutor con los fixtures del repositorio y comprobar initdb en PATH. El trabajo de navegador requiere Playwright y Chromium con sus bibliotecas de sistema. Publicar los resúmenes y los artefactos de cobertura. Ejecutar las comprobaciones de vista previa en un trabajo separado con autorización para el destino.
