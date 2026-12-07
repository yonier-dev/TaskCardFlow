# Instalación y ejecución

## Requisitos

- Git y una cuenta con acceso al repositorio cuando sea necesario. [Instalación de Git](https://git-scm.com/install/)
- Node.js compatible con Angular CLI. El paquete resuelto en el lock declara `^22.22.3 || ^24.15.0 || >=26.0.0`. Se recomienda una rama LTS que satisfaga ese rango. [Descargas de Node.js](https://nodejs.org/en/download)
- npm disponible en la terminal. [package.json](../../package.json) declara `npm@11.21.3`. La instalación limpia registrada se ejecutó con Node.js 24.22.3 y npm 12.2.3. [Entorno y alcance de verificación](../audit/reproducibility.md)
- PostgreSQL y `psql` únicamente para la [preparación de la base de datos](#preparar-postgresql).

| Sistema | Preparación |
| --- | --- |
| Windows, PowerShell | Instale Git y Node.js con sus instaladores para la arquitectura del equipo. Abra una nueva sesión de PowerShell para recoger cambios en `PATH`. Si la política bloquea `npm.ps1`, use el ejecutable `npm.cmd` en ese entorno nativo. WSL 2 es una opción. [Guía de WSL](https://learn.microsoft.com/es-es/windows/wsl/install) |
| Linux | Use los paquetes de la distribución cuando ofrezcan una versión de Node.js compatible o una distribución oficial de Node.js. En una sesión WSL se instalan y ejecutan las herramientas dentro de Linux. |
| macOS | Use las herramientas oficiales según la arquitectura del equipo. Seleccione las distribuciones correspondientes a Intel (x64) o Apple Silicon (arm64). |

Los comandos cubren las tres plataformas. La evidencia de ejecución del proyecto corresponde a Linux en WSL 2. Consulte las [validaciones de compatibilidad pendientes](../integration/pending-decisions.md#validaciones-pendientes).

## Iniciar la aplicación

Ejecute estos comandos en la terminal del sistema elegido:

```text
git --version
node --version
npm --version
git clone https://github.com/yonier-dev/TaskCardFlow.git
cd TaskCardFlow
```

Si la revisión predeterminada no contiene el frontend, seleccione primero la referencia aprobada por el equipo. Desde la raíz del repositorio:

```text
cd frontend
npm ci
npm start
```

Abra [localhost:4200](http://localhost:4200/) y registre una cuenta ficticia. Inicie sesión en la misma pestaña. El contexto local habilita Web Crypto. El frontend funciona con datos de demostración en memoria, independientemente de PostgreSQL y NestJS.

Desde `frontend/`, ejecute:

```text
node tests/audit/run.mjs --coverage
npm run build
```

La suite utiliza las dependencias instaladas y el ejecutor de Node. El build de producción queda en `frontend/dist/taskcardflow/browser/`. Consulte la [guía de pruebas](../audit/automated-tests.md) y la [arquitectura](architecture.md) para interpretar los resultados.

## Preparar PostgreSQL

El esquema usa `gen_random_uuid()`, disponible desde PostgreSQL 13. Utilice una versión de PostgreSQL con soporte vigente y el cliente `psql`. [Descargas oficiales de PostgreSQL](https://www.postgresql.org/download/)

| Sistema | Verificación del servicio |
| --- | --- |
| Windows | Inicie el servicio de PostgreSQL desde **Servicios**. Si PowerShell no encuentra `psql`, incluya en `PATH` la carpeta `bin` de la instalación y abra otra sesión. [Instalador para Windows](https://www.postgresql.org/download/windows/) |
| Linux | Inicialice y arranque la instancia según la distribución. En sistemas con systemd, consulte `systemctl status postgresql`. En Debian y Ubuntu, `pg_lsclusters` identifica el clúster y puerto cuando está disponible. |
| macOS | Inicie la instancia con el administrador del instalador. Si `psql` no está en `PATH`, agregue el directorio de ejecutables indicado por la instalación. [Opciones para macOS](https://www.postgresql.org/download/macosx/) |

Desde la raíz del repositorio, ajuste host, puerto, base administrativa y `TU_ROL` al entorno local. El rol debe poder crear la base y ejecutar el esquema. Use el mecanismo de autenticación configurado y escriba la contraseña solo si la terminal la solicita. Si se usa una conexión por socket local, adapte los parámetros de conexión según la instalación.

```text
psql --version
pg_isready -h localhost -p 5432
psql -X -h localhost -p 5432 -U TU_ROL -d postgres -c "SELECT current_user;"
psql -X -h localhost -p 5432 -U TU_ROL -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE taskcardflow;"
psql -X -h localhost -p 5432 -U TU_ROL -d taskcardflow -v ON_ERROR_STOP=1 -f database/schema.sql
psql -X -h localhost -p 5432 -U TU_ROL -d taskcardflow -v ON_ERROR_STOP=1 -f database/seed.sql
psql -X -h localhost -p 5432 -U TU_ROL -d taskcardflow -v ON_ERROR_STOP=1 -f database/examples.sql
```

| Script | Efecto |
| --- | --- |
| [schema.sql](../../../database/schema.sql) | Crea 12 tablas y 17 claves foráneas en una transacción. Ejecútelo una vez sobre una base vacía. |
| [seed.sql](../../../database/seed.sql) | Crea cuatro usuarios y dos tableros ficticios con UUID fijos. Ejecútelo una vez después del esquema. El marcador de contraseña ficticio es inválido deliberadamente. |
| [examples.sql](../../../database/examples.sql) | Ejemplifica consultas y operaciones con los datos iniciales. Usa filas creadas en pasos anteriores y termina con `ROLLBACK`, por lo que puede repetirse. |

Mantenga la transacción si separa ejemplos que modifican varias tablas. `CURRENT_TIMESTAMP` usa el inicio de la transacción y varias acciones pueden mostrar la misma marca temporal. Los comandos se documentan a partir del esquema y la revisión estática de los scripts. [Referencia de psql](https://www.postgresql.org/docs/18/app-psql.html) · [Referencia de pg_isready](https://www.postgresql.org/docs/current/app-pg-isready.html)
