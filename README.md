# TaskCardFlow

TaskCardFlow es una aplicación web académica de gestión
colaborativa de proyectos mediante tableros Kanban.

Permite organizar tareas, administrar equipos, distribuir
responsabilidades y realizar seguimiento del trabajo desde
una interfaz responsive.

## Funcionalidades

- Registro e inicio de sesión.
- Gestión del perfil y cambio de contraseña.
- Creación, edición, archivo y restauración de tableros.
- Administración de miembros y permisos.
- Organización del trabajo mediante listas Kanban.
- Creación y edición de tarjetas.
- Límites de trabajo en progreso (WIP).
- Responsables, etiquetas, prioridades y fechas.
- Checklist y comentarios.
- Búsqueda y filtros.
- Historial de actividad y métricas.
- Interfaz responsive para escritorio, tablet y móvil.

ST05 incorporó el movimiento REST por arrastre y diálogo a main mediante el PR #29 (`f213062`, commit `2f86fd6`). Angular y NestJS cubren 38/38 operaciones. Consulta el [estado del proyecto](docs/PROJECT_STATUS.md) y la [aceptación ST09](docs/integration/kan-33/09-integrated-acceptance.md).

## Arquitectura

```mermaid
flowchart LR
    U[Usuario] --> A[Angular]
    A -->|HTTP REST V2.1 y JWT| N[NestJS]
    N -->|SQL y TLS| S[(PostgreSQL - Supabase)]
```

El frontend Angular consume la API REST de NestJS.
El backend administra la autenticación, los permisos,
las reglas de negocio y la conexión con PostgreSQL
alojado en Supabase.

El navegador no se conecta directamente a la base de datos
ni necesita conocer sus credenciales.

## Tecnologías

| Tecnología | Responsabilidad |
| --- | --- |
| Angular 22 | Frontend |
| NestJS 12 | Backend |
| TypeScript 6 | Lenguaje |
| PostgreSQL | Base de datos relacional |
| Supabase | Infraestructura de base de datos |
| JWT | Autenticación |
| CSS | Diseño responsive |
| Git y GitHub | Control de versiones |
| Jira | Gestión del proyecto |
| Figma | Diseño de interfaces |
| Lucidchart | Modelado de datos |

## Modos de ejecución

| Característica | REST | Demo |
| --- | --- | --- |
| Backend NestJS | Sí | No |
| Base de datos | Supabase o PostgreSQL configurado | Memoria |
| Persistencia | Sí | No |
| Peticiones HTTP reales | Sí | No |
| Credenciales de base de datos | Necesarias | No |

**REST es el modo recomendado para probar la aplicación real.**

Demo permite explorar la interfaz sin configurar el backend
ni conectarse a una base de datos.

## Requisitos previos

- Git.
- Node.js 24, versión 24.15.0 o posterior dentro de la rama 24.
- npm compatible con la versión de Node.js.
- Navegador web actualizado.
- Conexión a Internet para instalar dependencias y usar Supabase.
- Credenciales autorizadas de la base de datos para el modo REST.

Descargas oficiales:

- [Node.js](https://nodejs.org/)
- [Git](https://git-scm.com/)

### Sistemas operativos

| Sistema | Terminal recomendada |
| --- | --- |
| Windows 10/11 | PowerShell |
| Linux | Bash o Zsh |
| macOS | Terminal o Zsh |
| Windows con WSL 2 | Bash o Zsh |

WSL es opcional. No es necesario instalar Arch Linux
ni utilizar una distribución específica.

El entorno de referencia validado utiliza Node.js 24.22.3
y npm 12.2.3 en WSL. La compatibilidad nativa completa
con Windows y macOS está pendiente de validación formal.

No se requiere instalar Angular CLI o NestJS CLI globalmente.
Las dependencias del proyecto se instalan mediante npm.

Comprueba las herramientas:

```sh
node --version
npm --version
git --version
```

## Instalación

### 1. Clonar el repositorio

Abre una terminal en la carpeta donde quieras guardar
el proyecto.

```sh
git clone https://github.com/yonier-dev/TaskCardFlow.git
cd TaskCardFlow
```

### 2. Instalar las dependencias del backend

Desde la raíz del repositorio:

```sh
cd backend
npm ci
cd ..
```

### 3. Instalar las dependencias del frontend

```sh
cd frontend
npm ci
cd ..
```

Utiliza npm ci para respetar las versiones de los lockfiles.

No compartas carpetas node_modules entre Windows, WSL,
Linux y macOS. Instala las dependencias en el sistema
donde ejecutarás el proyecto.

## Configuración de Supabase

La base de datos compartida del equipo ya dispone del
esquema y las migraciones M01/M02.

Para utilizarla no necesitas instalar PostgreSQL en tu
computador, crear las tablas ni ejecutar migraciones.

Necesitas acceso autorizado a la conexión PostgreSQL
del proyecto mediante Supabase Session Pooler.

Solicita las credenciales al responsable del proyecto
por un canal privado.

### 1. Crear el archivo de entorno

Desde la raíz del repositorio, si backend/.env todavía
no existe, copia la plantilla.

Windows PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
```

Linux, macOS o WSL:

```sh
cp backend/.env.example backend/.env
```

Si ya tienes un archivo .env, consérvalo y revisa su contenido.

### 2. Configurar las variables

Abre backend/.env con tu editor de código.

```dotenv
DATABASE_URL=
DATABASE_CA_PATH=certs/supabase-ca.crt
PORT=3000
NODE_ENV=development
JWT_SECRET=
CORS_ORIGIN=http://localhost:4200
```

| Variable | Descripción |
| --- | --- |
| DATABASE_URL | URI PostgreSQL autorizada del rol de aplicación. |
| DATABASE_CA_PATH | Ruta al certificado CA de Supabase. |
| PORT | Puerto del backend. |
| NODE_ENV | Entorno de ejecución. |
| JWT_SECRET | Secreto utilizado para firmar los tokens. |
| CORS_ORIGIN | Origen autorizado del frontend. |

La URI debe corresponder al Session Pooler y al rol
restringido de aplicación taskcardflow_app.

No utilices credenciales administrativas de PostgreSQL
como credenciales del backend.

La URI PostgreSQL no es la URL pública HTTPS de Supabase
ni una clave anon o service_role.

### 3. Generar el secreto JWT

Ejecuta el siguiente comando:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Copia el resultado en JWT_SECRET.

Cada backend de desarrollo independiente puede utilizar
su propio secreto. No compartas tokens entre instancias
configuradas con secretos diferentes.

### 4. Seguridad de la conexión

- Conserva la verificación TLS de PostgreSQL.
- Utiliza el certificado CA incluido en el proyecto.
- Nunca publiques el archivo .env.
- No compartas contraseñas ni secretos mediante Git.
- No desactives la verificación de certificados.
- No ejecutes schema.sql, seed.sql ni migraciones
  sobre la base compartida.

Consulta la
[guía de Supabase](docs/integration/supabase.md)
y la
[documentación de PostgreSQL](docs/database/postgresql.md).

## Ejecución con dos terminales

### Terminal 1: Backend

Abre una terminal situada en la raíz de TaskCardFlow.

```sh
cd backend
npm run start:dev
```

El backend inicia en:

http://localhost:3000

API REST:

http://localhost:3000/api/v1

NestJS comprueba la conexión a PostgreSQL durante el arranque.

Puedes abrir http://localhost:3000/ en el navegador
para comprobar que el servidor responde.

Mantén esta terminal abierta.

### Terminal 2: Frontend REST

Abre otra terminal situada en la raíz de TaskCardFlow.

```sh
cd frontend
npm start -- --configuration rest-local --host localhost
```

Abre la aplicación:

**[http://localhost:4200](http://localhost:4200)**

Angular realizará peticiones HTTP al backend local,
que se comunicará con Supabase.

Mantén ambas terminales abiertas mientras utilizas
la aplicación.

Para detener los servidores, utiliza Ctrl+C en cada terminal.

## Cómo utilizar TaskCardFlow

1. Abre http://localhost:4200.
2. Registra una cuenta con tu nombre, correo y contraseña.
3. Inicia sesión con la cuenta registrada.
4. Crea un tablero desde Mis tableros.
5. Agrega listas para organizar el flujo de trabajo.
6. Crea tarjetas y configura sus propiedades.
7. Agrega compañeros mediante la gestión de miembros.
8. Colabora mediante responsables, checklist y comentarios.
9. Consulta el historial y las métricas disponibles.
10. Administra tu perfil desde el menú de cuenta.

Para colaborar, los participantes deben tener cuentas
registradas en la misma base de datos.

Utiliza cuentas y tableros autorizados. Los cambios realizados
en modo REST se almacenan en la base de datos configurada.

### Roles

| Rol | Responsabilidad |
| --- | --- |
| ADMIN | Administra el tablero, sus miembros y recursos. |
| MIEMBRO | Colabora mediante las operaciones permitidas. |
| OBSERVADOR | Consulta los recursos autorizados sin modificarlos. |

Los permisos se comprueban en el backend.
La interfaz no sustituye las reglas de autorización.

## Ejecutar en modo Demo

Si no tienes acceso a Supabase o solo quieres explorar
la aplicación, abre una terminal desde la raíz:

```sh
cd frontend
npm start -- --host localhost
```

Abre http://localhost:4200 y registra una cuenta ficticia.

No necesitas ejecutar NestJS ni configurar backend/.env.

Los datos de Demo viven en memoria y se pierden al recargar
la aplicación.

## Solución de problemas

| Problema | Solución |
| --- | --- |
| node o npm no reconocido | Instala Node.js y vuelve a abrir la terminal. |
| git no reconocido | Instala Git y comprueba el PATH. |
| Error al instalar dependencias | Comprueba Node.js y ejecuta npm ci en el directorio correspondiente. |
| PowerShell bloquea npm.ps1 | Utiliza npm.cmd en lugar de npm. |
| Error de conexión PostgreSQL | Revisa DATABASE_URL, Internet y las credenciales autorizadas. |
| Error de certificado TLS | Comprueba DATABASE_CA_PATH y el certificado incluido. |
| Error de JWT al iniciar | Comprueba que JWT_SECRET tenga el formato requerido. |
| Error CORS | Utiliza http://localhost:4200 y revisa CORS_ORIGIN. |
| No responde la API | Comprueba que NestJS esté ejecutándose en el puerto 3000. |
| Puerto ocupado | Detén el proceso anterior o configura los puertos de manera coherente. |
| Los datos no se guardan | Comprueba que Angular se inició con rest-local y no en Demo. |

Si utilizas Windows con WSL, ejecuta preferiblemente
frontend y backend dentro del mismo entorno.

No desactives TLS, CORS ni la autorización para resolver
problemas de configuración.

## Pruebas y builds

Las siguientes operaciones son para desarrollo y validación.

**Nunca ejecutes pruebas de mutación, fixtures o scripts
de inicialización contra Supabase o bases compartidas.**

### Backend

Desde la raíz:

```sh
cd backend
npx --no-install tsc --noEmit
npm run lint
npm run build
npm test
cd ..
```

Ejecuta las pruebas con una configuración aislada,
sin credenciales de la base compartida.

### Frontend

Desde la raíz:

```sh
cd frontend
npx --no-install tsc --noEmit -p tsconfig.app.json
npm run build
npm run build -- --configuration rest
node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/*.test.ts
cd ..
```

Para ejecutar la auditoría Demo por separado, desde frontend:

```sh
node tests/audit/run.mjs
```

### Pruebas de integración aisladas

Las rutinas siguientes requieren Bash, herramientas
de PostgreSQL local y OpenSSL.

En Windows se recomienda WSL para estos scripts específicos.

Desde la raíz:

```sh
bash backend/test/run-auth-local.sh
node backend/test/validate-postman.mjs
```

Para recorridos conectados desde Angular, compila el backend
y utiliza:

```sh
bash frontend/tests/integration/run-auth-rest-local.sh
```

Sigue la
[guía de integración](docs/integration/kan-33/01-http-authentication.md)
y la
[guía de Postman](docs/integration/postman/usage.md).

### Base de datos local alternativa

Los desarrolladores pueden configurar PostgreSQL local
aislado con TLS y un rol restringido taskcardflow_app.

Si se ha configurado un servicio libpq administrativo
taskcardflow_test para una base local vacía:

```sh
psql -X -d 'service=taskcardflow_test' -v ON_ERROR_STOP=1 -f database/schema.sql
psql -X -d 'service=taskcardflow_test' -v ON_ERROR_STOP=1 -f database/verify.sql
```

El esquema nuevo incluye M01/M02.

Para bases anteriores, consulta el
[procedimiento de migración](docs/database/migrations.md).

Los datos ficticios de database/seed.sql son opcionales
y contienen marcadores de contraseña deliberadamente inválidos.
Registra una cuenta desde la aplicación para iniciar sesión.

## Estructura del repositorio

```text
TaskCardFlow/
├── backend/       API NestJS y pruebas
├── frontend/      Aplicación Angular
├── database/      Esquema, migraciones y scripts SQL
├── docs/          Documentación técnica y funcional
├── AGENTS.md      Instrucciones para agentes de IA
├── LICENSE        Licencia del proyecto
└── README.md      Guía principal
```

## Documentación

### Gestión del proyecto

- [Estado actual](docs/PROJECT_STATUS.md)
- [Roadmap](docs/ROADMAP.md)
- [Continuidad del desarrollo](docs/HANDOFF.md)
- [Historial de cambios](docs/CHANGELOG.md)

### Arquitectura y desarrollo

- [Arquitectura frontend](docs/architecture/frontend.md)
- [Arquitectura backend](docs/architecture/backend.md)
- [Contrato REST V2.1](docs/api/rest-v2.1.md)
- [Trazabilidad de endpoints](docs/integration/rest-traceability.md)
- [Modelo PostgreSQL](docs/integration/postgresql-model.md)
- [Seguridad](docs/security/backend.md)

### Diseño y validación

- [Sistema de diseño](docs/frontend/design-system.md)
- [Inventario Figma](docs/frontend/design/figma-frames.json)
- [Rediseño responsive](docs/frontend/responsive-redesign.md)
- [Pruebas y aceptación](docs/testing/acceptance.md)
- [Guía de Postman](docs/integration/postman/usage.md)

## Despliegue

La publicación de la aplicación está pendiente de
verificación y aceptación.

El build Angular con configuración rest utiliza /api/v1
en el mismo origen. El entorno de despliegue debe enrutar
las peticiones hacia NestJS.

Consulta la
[guía de despliegue](docs/deployment/release.md)
para conocer los requisitos de HTTPS, proxy, TLS,
permisos y configuración de producción.

## Equipo de desarrollo

Proyecto académico de Ingeniería de Sistemas,
Universidad del Valle.

| Integrante | Contribuciones |
| --- | --- |
| Yonier Vega | Frontend, arquitectura e integración REST. |
| Adriana Noscue | Selectores, historial y métricas. |
| Samuel | Checklist y comentarios. |
| Andrés Quiceno | Perfil y desarrollo backend. |

Las contribuciones y sus autorías se conservan
en el historial de Git.

Consulta el [historial de cambios](docs/CHANGELOG.md).

## Licencias

- [Licencia MIT](LICENSE).
- [Licencia de la fuente Inter](frontend/public/fonts/OFL.txt).
