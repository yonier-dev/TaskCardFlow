# Estado real de NestJS

## Código ejecutable y configuración

| Fuente | Comportamiento verificado | Trabajo pendiente |
| --- | --- | --- |
| [main.ts](../../../backend/src/main.ts#L1) | Crea AppModule con NestFactory, habilita shutdown hooks, escucha PORT o 3000. ESM y await de nivel superior. | Sin prefijo global, CORS, guard, pipe DTO ni filtro global observados. |
| [app.module.ts](../../../backend/src/app.module.ts#L1) | ConfigModule global y DatabaseModule. Registra solo AppController y AppService. | Módulos y servicios de dominio todavía inexistentes en la revisión. |
| [app.controller.ts](../../../backend/src/app.controller.ts#L1) y [app.service.ts](../../../backend/src/app.service.ts#L1) | Único GET raíz devuelve texto Hello World!. | No consulta dominio ni depende de DB en el handler. |
| [database.module.ts](../../../backend/src/database/database.module.ts#L1) | Proveedor y exportación de DatabaseService. | Sin repositorios ni transacciones de negocio. |
| [database.service.ts](../../../backend/src/database/database.service.ts#L17) | Exige DATABASE_URL, analiza URI, quita claves de query que empiezan con ssl, resuelve CA desde configuración o ruta por defecto relativa al cwd. Crea un pg.Pool con TLS, `rejectUnauthorized: true`, max 3, idle 30 s, connect 10 s. | La revisión de código no establece si el hostname, CA, rol, canal TLS o pooler concretos del despliegue son correctos. |
| [DatabaseService ciclo de vida](../../../backend/src/database/database.service.ts#L50) | Registra solo error.name de error asíncrono del pool. `onModuleInit` ejecuta SELECT 1, `onModuleDestroy` llama pool.end; `getPool` entrega el pool. | No se ejecutó conexión remota. Fallo de init impide completar arranque. Revisar sanitización de fallos de arranque antes de producción. |
| [env de ejemplo](../../../backend/.env.example) y [CA](../../../backend/certs/supabase-ca.crt) | Nombres de variables: DATABASE_URL, DATABASE_CA_PATH, PORT y NODE_ENV. Solo se extrajeron nombres. CA versionada y parseable por OpenSSL, con intervalo nominal 2021-04-28 a 2031-04-26 UTC. | No se leyó el archivo de entorno real. Parsear CA no prueba cadena ni configuración del proveedor. |
| [nest-cli.json](../../../backend/nest-cli.json), [tsconfig.json](../../../backend/tsconfig.json), [tsconfig.build.json](../../../backend/tsconfig.build.json) | nest-cli compila src y elimina el outDir al compilar. TS NodeNext, ES2023, strict salvo strictPropertyInitialization, decoradores y metadata, dist e incremental; build excluye test y spec. | Se usó typecheck sin emitir ni generar cache incremental. |
| [vitest.config.ts](../../../backend/vitest.config.ts) y [vitest.config.e2e.ts](../../../backend/vitest.config.e2e.ts) | Globals y tsconfigPaths. Separan .spec.ts y .e2e-spec.ts. | El unit construye solo controller/service; el e2e importa módulo raíz y dispara conexión. |

## Dependencias declaradas y resueltas en lock

| Paquete | Rango | Lock |
| --- | --- | --- |
| @nestjs/common | ^12.0.1 | 12.6.3 |
| @nestjs/config | ^12.1.1 | 12.1.1 |
| @nestjs/core | ^12.0.1 | 12.6.3 |
| @nestjs/platform-express | ^12.0.1 | 12.6.3 |
| pg | ^8.23.1 | 8.23.1 |
| reflect-metadata | ^0.2.2 | 0.2.2 |
| rxjs | ^7.8.1 | 7.8.2 |
| @nestjs/cli | ^12.0.0 | 12.0.15 |
| @nestjs/schematics | ^12.0.0 | 12.0.17 |
| @nestjs/testing | ^12.0.1 | 12.6.3 |
| @types/express | ^5.0.0 | 5.0.6 |
| @types/node | ^24.0.0 | 24.19.4 |
| @types/pg | ^8.23.1 | 8.23.1 |
| @types/supertest | ^7.0.0 | 7.2.1 |
| @vitest/coverage-v8 | ^4.1.2 | 4.1.12 |
| oxlint | ^1.58.0 | 1.97.0 |
| oxlint-tsgolint | ^7.0.2001 | 7.0.2009 |
| prettier | ^3.4.2 | 3.10.2 |
| source-map-support | ^0.5.21 | 0.5.21 |
| supertest | ^7.0.0 | 7.3.2 |
| typescript | ^6.0.2 | 6.0.3 |
| vite | ^8.0.0 | 8.4.1 |
| vitest | ^4.1.2 | 4.1.12 |

El manifiesto registra build/start/test/lint/format, CLI Nest y Vitest, y override de minimatch bajo @nestjs/cli a 11.0.12. No hay dependencia de JWT, ORM o hashing de contraseña declarada. Tampoco se vio implementación propia de estos mecanismos. [Manifiesto](../../../backend/package.json) · [Lock](../../../backend/package-lock.json)

## Pruebas que se pudieron ejecutar

- [app.controller.spec.ts](../../../backend/src/app.controller.spec.ts): una prueba pasó con Vitest local. Construye AppController y AppService y verifica texto de la raíz, sin importar AppModule.
- [app.e2e-spec.ts](../../../backend/test/app.e2e-spec.ts): revisión estática. Supertest espera 200 y Hello World!. `app.init()` inicializa el pool por AppModule, por lo que no se ejecutó contra la configuración real.
- El typecheck local de compilación pasó sin producir artefactos. Consultas parametrizadas y transacciones de negocio, seguridad, JWT/logout y DTO documentados carecen de implementación en esta revisión. [Guía de Supabase](../../integration/supabase.md)
