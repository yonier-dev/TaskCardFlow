# KAN-49 · BE-14 · Ejecutar pruebas de seguridad y reglas de negocio

## Objetivo y estado

Ejecutar pruebas de seguridad y reglas de negocio en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: BLOQUEADA.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Vitest, Supertest, unitario raíz y casos de SQL existen. Matrices de aceptación documentadas.

**Evidencia.** [app.e2e-spec.ts](../../backend/test/app.e2e-spec.ts), [tests.sql](../../database/tests.sql) y matriz de V2.1. [Trazabilidad consolidada](../archive/backend-planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | Sin fichas propias. [Contrato normativo V2.1](../api/rest-v2.1.md). |
| Archivos y módulos | backend/test/ para e2e y concurrencia, unitarios por módulo, fixtures aisladas y casos de contrato. |
| DTO, servicios y controladores | Probar 38 fichas, 46 unidades P/C y no regresión L/D; compartir fixtures de roles. |
| PostgreSQL | 13 tablas vigentes, incluida sesiones; actor histórico y privilegios efectivos. |
| SQL parametrizado y transacciones | Dos clientes para último cupo, credencial, checklist y selectores; medir rollback con error de evento. |
| Permisos y reglas | Probar A/M/O, ajeno, revocación, ancestros inactivos, correo de terceros y append-only. |
| Errores y casos límite | Errores 400–503 del contrato, 204 vacío, no duplicar eventos en reintento/no-op. |
| Dependencias de entrega | [KAN-37](KAN-37.md), [KAN-38](KAN-38.md) a [KAN-48](KAN-48.md), [KAN-50](KAN-50.md) |

## Trabajo restante y procedimiento

Completar la matriz integral de seguridad y regresión Angular sobre fixtures aislados. EP-24 y el resto de la integración REST condicionan el cierre.

Preparar harness y casos temprano, no apuntar tests de escritura al Supabase compartido. Ejecutar luego por cortes y reportar fallos concretos.

## Pruebas y aceptación

- **Evidencia disponible.** La suite HTTP con PostgreSQL local y TLS cubre roles, revocación, concurrencia y validación. Los [resultados del corte](../PROJECT_STATUS.md) y los casos SQL son insumos para el cierre.
- **Pruebas obligatorias antes del cierre.** Pruebas de §§7/10 y verificación de invariantes/roles en copia aislada; evidencia reproducible.
- **Definición de terminado.** Preparación paralela posible; cierre depende de API y migraciones en entorno aislado.
- **Criterios pendientes.** Completar la matriz integral de seguridad y regresión Angular sobre fixtures aislados. EP-24 y el resto de la integración REST condicionan el cierre.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
