# Pruebas y definición de evidencia

| Nivel | Confirmación requerida |
| --- | --- |
| Base actual | Typecheck NestJS, unitario raíz, smoke HTTP con AppModule y DB sustituida. Angular suite de mocks/typecheck. Conexión verdadera confirmada por separado en READ ONLY. |
| Unidad | Validar DTO, mapeo, roles, errores, WIP/orden y generación de evento por módulo. |
| SQL aislado | Aplicar base/fixtures en copia nueva, ensayar [M01/M02](../../../database/migrations/README.md) y ejecutar tests.sql y verify.sql. Verificar roles, datos legados, constraints y cascadas. |
| HTTP aislado | Vitest/Supertest, cada ficha de V2.1 y 46 unidades servidor. Incluir pruebas negativas y respuestas sin cuerpo. |
| Concurrencia/seguridad | Dos clientes: último cupo, login/rotación, checklist único, selectores If-Match, caída de evento y revocación. Probar rol ajeno y mínimo privilegio. |
| Angular | Recorridos A/M/O, foto, autoancla, borrador obsoleto, pérdida de rol, filtros/WIP, logout y respuestas tardías. |

Usar npm test para unitarios. npm run test:e2e únicamente cuando el destino sea inequívocamente aislado. [E2E actual](../../test/app.e2e-spec.ts) inicializa AppModule y el pool que figure en el entorno. Esta evaluación no ejecutó suites de escritura conectadas al Supabase compartido. Los smoke actuales no acreditan rutas de dominio.

En cada PR adjuntar caso de ficha, comando, resultado y condiciones del entorno. Requerir pruebas de aislamiento y migraciones aprobadas antes de la entrega. [KAN-49](../jira/KAN-49.md) · [SQL de pruebas](../../../database/tests.sql) · [Aceptación por endpoint](../api-contract.md)

KAN-37 añade verificación de sesión, revocación, expiración, privilegios, snapshot, y ensayo de conservación exacta al migrar. La equivalencia dinámica se confirmó en PostgreSQL 18.7 aislado, con 21 rechazos esperados por cada camino (instalación y actualización). La prueba local no reemplaza la verificación posterior del despliegue. No ejecutar estas pruebas de escritura contra Supabase compartido.
