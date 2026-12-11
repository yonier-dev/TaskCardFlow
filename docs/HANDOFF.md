# Continuidad del proyecto

**Referencia confirmada.** Rama yonier sobre 1df0c1c,
referencia local de main. ST04 integrado mediante PR #25.

**Trabajo de este corte.** ST08 conecta historial y métricas
REST. El rediseño Kanban comprende métricas, detalle de tarjeta,
etiquetas, herramientas, diálogos, listas y tarjetas enriquecidas.

Commits locales anteriores al quinto corte:

- 5604578: ST08 y métricas.
- 47338e5: detalle responsive.
- 8db61ee: etiquetas y herramientas.
- a4ec49e: diálogos Kanban.

El quinto corte incorpora listas horizontales, menús,
indicadores WIP, tarjetas enriquecidas y estados vacíos.

Regresión: 77 aprobadas, 0 fallidas y 2 omitidas.
TypeScript y builds Demo/REST sin advertencias.
Aceptación visual y responsive integral parcialmente pendiente.

Cobertura Angular REST: 37/38 local y 35/38 en main.
[Evidencia del rediseño](frontend/responsive-redesign.md).
[Evidencia ST08](integration/kan-33/08-history-metrics.md).

**Siguiente tarea técnica.** Publicar los cambios mediante PR
cuando el responsable lo autorice y sincronizar las ramas.
Revisar KAN-44 cuando Andrés entregue EP-24, implementar
movimiento REST y completar ST09.
KAN-34 y KAN-35 requieren aceptación integral.

**Ejecución y pruebas.** El [README](../README.md#ejecución-con-dos-terminales) contiene los comandos de ambas terminales y del build. La rutina aislada es `bash backend/test/run-auth-local.sh`. El validador de colección es `node backend/test/validate-postman.mjs`. Consulta [estado](PROJECT_STATUS.md) para cobertura y pruebas, y [aceptación](testing/acceptance.md) para escenarios.

**Riesgos pendientes.** Quedan ST09, la aceptación responsive y por rol, la actualización de disponibilidad Postman y la conformidad de EP-05 en el proxy de despliegue. Las fichas Jira son evidencia local. Commit, push, merge, intervención en servicios externos y cambios contractuales requieren autorización explícita.

## Iniciar otra conversación

> Trabaja en TaskCardFlow. Lee AGENTS.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md y docs/ROADMAP.md. Revisa la rama, el diff y la ficha de la tarea. Contrasta el alcance con el contrato y valida en WSL con PostgreSQL local aislado.
