# TaskCardFlow

TaskCardFlow es una aplicación académica para organizar el trabajo de un equipo en tableros Kanban. Permite administrar tableros, miembros, listas y tarjetas, asignar responsables y etiquetas, y colaborar con checklist y comentarios.

**Demo** ejecuta Angular con cuentas y datos simulados en memoria. Incluye las superficies de movimiento, perfil e informes de demostración. **REST** persiste datos en PostgreSQL y conecta identidad, tableros, miembros, listas, tarjetas, selectores, etiquetas, checklist, comentarios y perfil propio. Consulta el [estado del proyecto](docs/PROJECT_STATUS.md) para conocer la cobertura y las validaciones pendientes.

## Arquitectura

```mermaid
flowchart LR
    U[Usuario] --> A[Angular]
    A -->|REST V2.1| N[NestJS]
    N -->|SQL y TLS| P[(PostgreSQL)]
```

Angular gestiona la interfaz, la sesión en memoria y los DTO. NestJS aplica autenticación, roles y reglas de negocio. PostgreSQL guarda los datos y las sesiones y aplica las restricciones relacionales. El modo Demo funciona solo con Angular.

## Requisitos

| Herramienta | Referencia |
| --- | --- |
| WSL 2 con Arch Linux | Entorno de desarrollo verificado. Ejecuta Node, npm, Git y PostgreSQL dentro de Linux. |
| Node.js y npm | Node 24.22.3 y npm 12.2.3 usados en WSL. Angular CLI admite `^22.22.3 \|\| ^24.15.0 \|\| >=26.0.0`. El manifiesto frontend declara npm 11.21.3. |
| Angular y NestJS | Angular Core 22.3.2 y NestJS Core 12.6.3, según los manifiestos y lockfiles. TypeScript 6.0. |
| PostgreSQL | 18.7 para validación local. El registro histórico del proveedor indica 17.12. El fixture local requiere `psql`, herramientas de clúster y OpenSSL. |
| Git | 2.56.1 usado en WSL. |

## Instalación

```bash
cd ~/proyectos
git clone https://github.com/yonier-dev/TaskCardFlow.git
cd TaskCardFlow
(cd backend && npm ci)
(cd frontend && npm ci)
cp -n backend/.env.example backend/.env
```

Para REST, provisiona una base local con TLS, el rol de aplicación `taskcardflow_app` con acceso restringido y una CA confiable. Desde la raíz, si configuraste un servicio libpq administrativo `taskcardflow_test` para una base local vacía:

```bash
psql -X -d 'service=taskcardflow_test' -v ON_ERROR_STOP=1 -f database/schema.sql
psql -X -d 'service=taskcardflow_test' -v ON_ERROR_STOP=1 -f database/verify.sql
```

El esquema nuevo incluye M01/M02. Para una base anterior usa el [procedimiento de migración](docs/database/migrations.md). Los [datos ficticios](database/seed.sql) son opcionales y sus cuentas tienen marcadores de contraseña deliberadamente inválidos. Registra una cuenta desde la aplicación para iniciar sesión.

| Variable de `backend/.env` | Uso |
| --- | --- |
| `DATABASE_URL` | URI PostgreSQL del rol de aplicación. Ejemplo de forma `postgresql://taskcardflow_app@127.0.0.1:5432/taskcardflow`. Completa la autenticación local según tu configuración. |
| `DATABASE_CA_PATH` | Ruta a la CA de PostgreSQL, absoluta o relativa a `backend/`. Para PostgreSQL local usa su propia CA. |
| `JWT_SECRET` | Al menos 32 bytes aleatorios en base64url sin relleno. Genéralo localmente con `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. |
| `PORT`, `NODE_ENV` | En desarrollo, `3000` y `development`. |
| `CORS_ORIGIN` | Origen exacto, `http://localhost:4200` para REST local. |

Mantén `.env` fuera de Git. NestJS siempre verifica el certificado de PostgreSQL. Consulta la [configuración de PostgreSQL y TLS](docs/database/postgresql.md).

## Ejecución con dos terminales

**Terminal 1 · API**

```bash
cd ~/proyectos/TaskCardFlow/backend
npm run start:dev
```

**Terminal 2 · Angular en REST**

```bash
cd ~/proyectos/TaskCardFlow/frontend
npm start -- --configuration rest-local --host localhost
```

Abre [localhost:4200](http://localhost:4200/). Angular consume `http://localhost:3000/api/v1`. Puedes comprobar el arranque de NestJS con `curl -fsS http://localhost:3000/`. Usa el mismo hostname de Angular configurado en CORS.

Para **Demo**, ejecuta `npm start -- --host localhost` desde `frontend/` y registra una cuenta ficticia en la pestaña. Los cambios de Demo viven en memoria y se pierden al recargar.

## Pruebas y builds

Ejecuta desde la raíz. Usa exclusivamente PostgreSQL local aislado para pruebas de mutación. **Nunca ejecutes estas pruebas contra Supabase ni contra bases compartidas.**

```bash
(cd backend && npx --no-install tsc --noEmit && npm run lint && npm run build && npm test)
(cd frontend && npx --no-install tsc --noEmit -p tsconfig.app.json)
(cd frontend && npm run build && npm run build -- --configuration rest)
(cd frontend && node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/*.test.ts)
bash backend/test/run-auth-local.sh
node backend/test/validate-postman.mjs
```

El script HTTP crea un clúster PostgreSQL desechable con TLS. Para la auditoría Demo por separado, ejecuta `node tests/audit/run.mjs` desde `frontend/`. Para recorridos desde Angular, compila el backend y ejecuta `bash frontend/tests/integration/run-auth-rest-local.sh` antes de iniciar Angular en REST local, siguiendo la [guía de integración](docs/integration/kan-33/01-http-authentication.md). La [guía Postman](docs/integration/postman/usage.md) explica cómo importar la colección y usar su fixture aislado.

## Estructura y documentación

```text
backend/     API NestJS, certificado público y suites HTTP
frontend/    Angular, recursos visuales y pruebas
database/    esquema, migraciones, verificación y fixtures SQL
docs/        contrato, guías, estado e historial técnico
AGENTS.md    instrucciones de trabajo para agentes
```

- [Estado](docs/PROJECT_STATUS.md), [roadmap](docs/ROADMAP.md), [continuidad](docs/HANDOFF.md) e [historial](docs/CHANGELOG.md).
- [Contrato REST V2.1](docs/api/rest-v2.1.md), [trazabilidad Angular](docs/integration/rest-traceability.md) y [aceptación](docs/testing/acceptance.md).
- [Arquitectura Angular](docs/architecture/frontend.md), [arquitectura NestJS](docs/architecture/backend.md) y [seguridad](docs/security/backend.md).
- [Diseño](docs/frontend/design-system.md), [inventario Figma](docs/frontend/design/figma-frames.json) y [modelo PostgreSQL](docs/integration/postgresql-model.md).

## Despliegue y contribuciones

La entrega pública de la aplicación queda por verificar. El build Angular `rest` usa `/api/v1` en el mismo origen. La [guía de despliegue](docs/deployment/release.md) registra los controles pendientes del proxy, TLS, permisos y aceptación.

Git registra las contribuciones de Yonier Vega a las integraciones REST, de Adriana Noscue a selectores, historial y métricas, de Samuel a checklist y comentarios, y de Andrés Quiceno a perfil. Las referencias de cada hito están en el [historial](docs/CHANGELOG.md).

[Licencia MIT](LICENSE) · [Licencia de la fuente Inter](frontend/public/fonts/OFL.txt)
