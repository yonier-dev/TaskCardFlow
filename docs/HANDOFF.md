# Continuidad del proyecto

**Referencia confirmada.** ST08 está en el árbol de trabajo de `yonier` sobre `1df0c1c`, sincronizada con la referencia local `origin/main`. ST04 frontend llegó a main vía PR #25.

**Trabajo de este corte.** ST08 conecta historial y métricas desde Kanban REST para ADMIN del tablero activo. Demo conserva sus fuentes en memoria y las métricas básicas. El panel REST incorpora distribución circular, capacidad WIP, asignaciones, carga por responsable y prioridades. Yonier reportó 11/11 comprobaciones manuales del rediseño aprobadas; la regresión frontend registró 77 aprobadas, 0 fallidas y 2 omitidas. La cobertura Angular REST es 37/38 local y 35/38 en la base de main. [Evidencia de ST08](integration/kan-33/08-history-metrics.md)

**Siguiente tarea técnica.** Publicar ST08 tras revisar los cambios documentales y agregar los informes al recorrido integral de ST09. Movimiento depende de EP-24. El [roadmap](ROADMAP.md) registra el orden y los criterios.

**Ejecución y pruebas.** El [README](../README.md#ejecución-con-dos-terminales) contiene los comandos de ambas terminales y del build. La rutina aislada es `bash backend/test/run-auth-local.sh`. El validador de colección es `node backend/test/validate-postman.mjs`. Consulta [estado](PROJECT_STATUS.md) para cobertura y pruebas, y [aceptación](testing/acceptance.md) para escenarios.

**Riesgos pendientes.** Quedan ST09, la aceptación responsive y por rol, la actualización de disponibilidad Postman y la conformidad de EP-05 en el proxy de despliegue. Las fichas Jira son evidencia local. Commit, push, merge, intervención en servicios externos y cambios contractuales requieren autorización explícita.

## Iniciar otra conversación

> Trabaja en TaskCardFlow. Lee AGENTS.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md y docs/ROADMAP.md. Revisa la rama, el diff y la ficha de la tarea. Contrasta el alcance con el contrato y valida en WSL con PostgreSQL local aislado.
