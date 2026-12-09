# PostgreSQL compartido en Supabase

Angular se comunica con la futura API REST de NestJS. NestJS se conecta a PostgreSQL. La configuración local está preparada en [backend/.env.example](../../../backend/.env.example) y el [modelo está revisado](postgresql-model.md). La conectividad remota y el despliegue del esquema requieren un proyecto autorizado y quedan por verificar.

## Proyecto y acceso

1. Dentro de la organización del equipo, cree un proyecto de **desarrollo** solo tras aprobar su creación y confirmar que el plan elegido no genera cargos. Seleccione una región cercana a la futura instancia de NestJS y accesible para el equipo. Genere una contraseña de base de datos y guárdela en un gestor de secretos.
2. En **Connect** obtenga el host, puerto, base y usuario exactos del modo elegido. Descargue el certificado CA de la base desde su configuración. Aplique TLS obligatorio, considerando que cambiar su configuración puede interrumpir conexiones existentes. Use verificación de CA y host (`verify-full` o el equivalente del futuro driver). [Conexión y TLS](https://supabase.com/docs/guides/database/connecting-to-postgres) · [SSL Enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement)
3. Deshabilite **Data API** si el proyecto se dedica a este backend. Desactive la exposición automática cuando el ajuste esté disponible y compruebe que los roles de la API `anon`, `authenticated` y `service_role` carezcan de grants sobre las tablas de la aplicación. Revise tanto grants actuales como default privileges del rol que crea objetos. Considere un esquema dedicado fuera de la lista de exposición; los SQL actuales usan nombres sin calificar y requieren un `search_path` explícito y consistente si se adopta esa opción. [Seguridad de Data API](https://supabase.com/docs/guides/api/securing-your-api)
4. Separe administración y migraciones del rol de ejecución de NestJS. El rol de ejecución debe tener solo CONNECT, USAGE de esquema y privilegios precisos sobre objetos, sin propiedad, BYPASSRLS, DDL o administración de roles. Para historial, limite el acceso a lectura e inserción si se confirma su inmutabilidad. RLS es una defensa adicional donde corresponda; un propietario o rol con BYPASSRLS puede omitirla. La identidad de aplicación y las autorizaciones por tablero pertenecen a NestJS. [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Modo de conexión

| Modo | Uso |
| --- | --- |
| Directa, 5432 | Preferida para NestJS persistente con IPv6, migraciones y respaldo. IPv4 directo requiere la opción correspondiente del proveedor. |
| Session Pooler, 5432 | Recomendado para desarrollo compartido si alguna red es solo IPv4. Conserva sesión y admite sentencias preparadas. Copie el usuario de la cadena del pooler, que incorpora la referencia del proyecto. |
| Transaction Pooler, 6543 | Adecuado para conexiones breves compatibles con el driver elegido. El pooler compartido carece de sentencias preparadas y no conserva el estado de sesión entre transacciones. No es la opción inicial para este NestJS persistente. |

El presupuesto de conexiones depende del proyecto y su configuración. Dimensione el pool por proceso, sume los procesos de los cuatro integrantes y reserve espacio para operaciones administrativas y migraciones. Compruebe los límites reales en el proyecto antes de fijar tamaños. [Pooling y límites](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits)

## Configurar y verificar

Desde la raíz, cree `backend/.env` a partir del ejemplo solo si todavía no existe. En PowerShell puede usar `if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }`. En Linux o macOS, use `test -e backend/.env || cp backend/.env.example backend/.env`. Edite el archivo local con la URL del rol de aplicación, sin publicarla ni pasarla como argumento visible. Codifique los caracteres reservados de la contraseña según el formato URI. `PORT` y `NODE_ENV` se reservan para el futuro servidor. Si la herramienta de migración necesita otra conexión, gestione esa credencial por separado, fuera del proceso de aplicación.

La comprobación usa un cliente `psql` y pide la contraseña de forma interactiva. Sustituya los cuatro valores de conexión usando el panel y la ubicación local de la CA. El comando sirve desde PowerShell o una terminal de Linux/macOS.

```text
psql -X -W -v ON_ERROR_STOP=1 "host=HOST port=PUERTO dbname=BASE user=USUARIO sslmode=verify-full sslrootcert='RUTA_CA' connect_timeout=10" -f database/verify.sql
```

El script es de solo lectura, informa versión y rol, revisa las 13 tablas y muestra PK, FK, RLS, restricciones e índices. Para las pruebas del repositorio puede guardar host, base, rol y TLS en un servicio libpq local taskcardflow_test, sin escribir contraseñas en el archivo de servicio. Antes del despliegue se espera que las tablas de aplicación estén ausentes. Para el modelo vigente V3.0 se esperan 13 tablas, 12 PK simples, una PK compuesta y 19 FK. Las bases existentes se actualizan con el [runbook de migraciones](../../../database/migrations/README.md). PostgreSQL verifica TLS del cliente según el modo configurado. Con el pooler, valide también TLS obligatorio en el proyecto para el tramo hacia PostgreSQL. [Comprobación con psql](https://supabase.com/docs/guides/database/psql)

## Despliegue inicial y trabajo compartido

1. Confirme proyecto y base de desarrollo, esquema destino, rol de migración y ausencia de tablas de aplicación existentes. Revise permisos y exposición antes de crear objetos. Acuerde un respaldo o punto de recuperación aplicable al plan.
2. En una base autorizada con el **esquema de aplicación vacío**, ejecute la misma invocación de conexión con el rol de migración y `-f database/schema.sql`. El script está en una transacción y falla ante duplicados. No use este paso como actualización de una instalación existente.
3. Vuelva a ejecutar [verify.sql](../../../database/verify.sql). Revise constraints y relaciones, pruebe el rol de aplicación y confirme con el panel que la Data API sigue deshabilitada.
4. Con autorización y solo para desarrollo, ejecute `-f database/seed.sql` una vez sobre las tablas recién creadas. `examples.sql` depende de esa carga y ejecuta mutaciones aunque termine en rollback. Reserve su ejecución para una base aislada de pruebas.

El equipo comparte una instancia de desarrollo con datos ficticios, credenciales de mínimo privilegio distribuidas por un canal seguro y producción separada. Coordine una persona por despliegue, revise migraciones versionadas y aplíquelas en orden antes de actualizar la aplicación. Para CI o pruebas de integración con escrituras utilice otra base o proyecto aislado, con credenciales y ciclo de vida propios. Las restauraciones y pruebas destructivas quedan fuera de la base compartida. [Preparación de NestJS](rest-integration.md)
