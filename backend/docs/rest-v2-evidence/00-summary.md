# TaskCardFlow · evidencia para diseñar REST V2.0

Revisión Git `efbd21a739f9783fb5fc71cd7a03ba50dcdef3a7`, rama `yonier` con seguimiento `origin/yonier`. Inicio con árbol limpio en WSL Arch Linux. Los cinco informes de auditoría y la preparación previa constan en el historial de la conversación; `backend/docs/audit/` no estaba presente en este checkout al iniciar. La extracción toma como fuente primaria los archivos reales de la revisión y usa las observaciones previas para orientar el contraste. No se ejecutaron migraciones.

**Resultado:** 69 unidades funcionales o de interfaz en 15 módulos. De ellas, 46 necesitan soporte de servidor (29 escrituras o efectos que deben persistirse y 17 lecturas o intercambios) y 23 son locales o de demostración. El denominador para la cobertura futura es 46, con una fila por unidad. Una unidad puede implicar varias acciones de interfaz; 112 bindings y 50 métodos públicos o de ciclo de vida de los mocks se trazan por separado. Las 39 declaraciones TS de tipos e interfaces y las 12 tablas quedaron reproducidas. Las 20 reglas de esta extracción tienen identificadores propios y no reutilizan la numeración RN del adjunto V1.1.

| Módulo | Persistir | Comunicar/consultar | Local | Demo/sin ruta | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Identidad | 1 | 3 | 1 | 0 | 5 |
| Perfil | 2 | 1 | 2 | 0 | 5 |
| Tableros | 4 | 1 | 2 | 0 | 7 |
| Kanban | 0 | 1 | 0 | 1 | 2 |
| Miembros | 3 | 2 | 1 | 0 | 6 |
| Listas | 4 | 1 | 1 | 0 | 6 |
| Tarjetas | 3 | 2 | 0 | 0 | 5 |
| Movimiento | 1 | 1 | 2 | 0 | 4 |
| Selectores | 1 | 0 | 3 | 0 | 4 |
| Etiquetas | 3 | 1 | 2 | 0 | 6 |
| Checklist | 5 | 1 | 1 | 0 | 7 |
| Comentarios | 1 | 1 | 0 | 0 | 2 |
| Búsqueda | 0 | 0 | 3 | 0 | 3 |
| Informes | 1 | 2 | 0 | 0 | 3 |
| Interfaz | 0 | 0 | 2 | 2 | 4 |
| **Total** | **29** | **17** | **20** | **3** | **69** |

## Evidencia de ejecución

- Angular: `node frontend/tests/audit/run.mjs`, 19 pruebas pasaron. Incluye A01–A15, M01, V2-01 y V2-02. Comprobación de compilador Angular `ngc --noEmit -p tsconfig.app.json` desde frontend, sin errores.
- NestJS: Vitest unitario del controller con caché deshabilitada, una prueba pasó. Comprobación `tsc --noEmit --incremental false -p tsconfig.build.json` desde backend, sin errores. El runner de configuración usado emitió aviso de deprecación.
- El e2e importa AppModule y al arranque inicializa el pool real. No se ejecutó. PostgreSQL se inspeccionó de forma estática: los binarios locales necesarios no estaban disponibles. El despliegue, la identidad del certificado remoto, los grants y la conectividad a Supabase quedan sin comprobación dinámica.
- El índice de plantillas, el método público y la matriz funcional son cobertura estructural de la revisión, distinta de la cobertura de pruebas automatizadas. Los flujos manuales de navegador como foto, foco, zoom y puntero continuo conservan límites descritos en la documentación de Angular.

## Hallazgos principales

1. Angular mantiene cuentas, sesión y recursos en signals en memoria. NestJS solo tiene una ruta de demostración y un pool PostgreSQL con TLS configurado.
2. Hay soporte SQL para UUID, vínculo de creador ADMIN, retirada lógica, prioridad y categoría. La UI conserva IDs de membresías, prioridad de presentación y fechas en medianoche UTC. La categoría existe en SQL, pero Angular no la maneja.
3. Las decisiones de permisos, WIP concurrente, sesión revocable, fotos y semántica de eventos necesitan aprobación o trabajo de implementación. El esquema no almacena sesiones ni marca de edición de comentario.
4. Los flujos efectivos incluyen ediciones de atributos que fueron omitidos o tratados de otra forma en V1.1. El material conserva el comportamiento real, los puntos de incompatibilidad y las exclusiones explícitas.

## Navegación

- [Inventario y evidencia por línea](01-functional-inventory.md)
- [Modelos Angular exactos](02-frontend-models.md)
- [Flujos y escrituras atómicas](03-data-flows.md)
- [Permisos efectivos](04-permissions.md)
- [Reglas y casos límite](05-business-rules.md)
- [DDL y scripts PostgreSQL](06-database-schema.md)
- [Estado NestJS](07-backend-current-state.md)
- [Necesidades de integración](08-integration-requirements.md)
- [Brechas y decisiones](09-gaps-and-decisions.md)
- [Matriz para comprobar cobertura de contrato](10-coverage-matrix.md)
