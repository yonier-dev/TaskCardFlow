# KAN-36 · BE-01 · Inicializar proyecto NestJS

## Objetivo y estado

Inicializar proyecto NestJS en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: COMPLETADA.** Puede cerrarse inmediatamente. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** NestJS, Node/TS, scripts, configuración recuperada, lock y limpieza, DatabaseService con TLS y cierre. Typecheck y unitario pasaron; conexión real de lectura comprobada.

**Evidencia.** 9f9db78, 4b6a79f, fc87a45, aa24de0, 29efc8b, a8ffbf7 y efbd21a. [main.ts](../../backend/src/main.ts), [database.service.ts](../../backend/src/database/database.service.ts). [Trazabilidad consolidada](../archive/backend-planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | Sin fichas propias. [Contrato normativo V2.1](../api/rest-v2.1.md). |
| Archivos y módulos | Sin módulos nuevos. Conservar main, AppModule, AppController, AppService y DatabaseModule. |
| DTO, servicios y controladores | GET raíz de infraestructura; ConfigService y DatabaseService existentes. No hay DTO del contrato en esta tarjeta. |
| PostgreSQL | Conexión PostgreSQL y rol de ejecución existentes. |
| SQL parametrizado y transacciones | Pool max 3, SELECT 1 de arranque y pool.end al cerrar. No crear transacciones de dominio aquí. |
| Permisos y reglas | No se incluye auth, CORS de integración ni endpoint de salud nuevo en el criterio de cierre. |
| Errores y casos límite | Falla de configuración o conexión impide iniciar; exposición de secretos prohibida. |
| Dependencias de entrega | — |

## Conservación del alcance entregado

Conservar manifiesto, scripts ESM/NodeNext, archivo de ejemplo y CA existentes. Adjuntar evidencia al cerrar.

## Pruebas y aceptación

- **Evidencia disponible.** NestJS, Node/TS, scripts, configuración recuperada, lock y limpieza, DatabaseService con TLS y cierre. Typecheck y unitario pasaron; conexión real de lectura comprobada.
- **Pruebas ejecutadas o comprobaciones de base.** Typecheck, compilación TS a destino temporal, unitario del controller y smoke GET / 200 con proveedor DB sustituido, incluido ciclo init/cierre.
- **Definición de terminado.** Cierre de inicialización, sin requisitos de dominio. Smoke HTTP local de AppModule con DB sustituida y conexión real de lectura en prueba separada; smoke anterior con base real reportado.
- **Criterios pendientes.** Ninguno dentro del alcance técnico de inicialización. Las rutas de negocio, migraciones V2.1 y entrega tienen tarjetas propias.

La verificación no repitió inicialización, instalación o configuración. El smoke confirmó el ciclo de Nest con un proveedor local y la conexión real se corroboró por separado, exclusivamente en READ ONLY.
