# Continuidad del proyecto

**Referencia confirmada.** `yonier` sobre `deddbb2`. EP-24 llegó con el PR #26 y el rediseño responsive con ST08 llegó con el [PR #27](https://github.com/yonier-dev/TaskCardFlow/pull/27) en `e2b39a9`. El [estado del proyecto](PROJECT_STATUS.md#kan-44-y-preparación-de-st05) resume sus resultados y enlaza la evidencia.

**Trabajo de este corte.** La corrección local de KAN-44 distingue WIP activo, posiciones ocupadas por archivadas y anclas visibles. Conserva timestamps e historial para no-ops y prueba el rechazo de query del interceptor global. Pasaron 165 pruebas HTTP con PostgreSQL local temporal y 42 unitarias. Consulta [KAN-44](jira/KAN-44.md) y la [aceptación](testing/acceptance.md#verificación-de-kan-44).

**Siguiente tarea técnica.** Revisar y publicar la corrección cuando se autorice. Para ST05 reutilizar el comando por ancla en menú y arrastre, consumir `MoveResult` y reconciliar referencias obsoletas. Angular continúa en 37/38. La aceptación responsive parte del PR #27.

**Ejecución y pruebas.** El [README](../README.md#ejecución-con-dos-terminales) contiene los comandos de ambas terminales y del build. La rutina aislada es `bash backend/test/run-auth-local.sh`. El validador de colección es `node backend/test/validate-postman.mjs`. Consulta [estado](PROJECT_STATUS.md) para cobertura y pruebas, y [aceptación](testing/acceptance.md) para escenarios.

**Riesgos pendientes.** Quedan ST09, la aceptación formal de accesibilidad y por rol, la consola aislada, la actualización de disponibilidad del resto de Postman y la conformidad de EP-05 en el proxy de despliegue. Las fichas Jira son evidencia local. Commit, push, merge, intervención en servicios externos y cambios contractuales requieren autorización explícita.

## Iniciar otra conversación

> Trabaja en TaskCardFlow. Lee AGENTS.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md y docs/ROADMAP.md. Revisa la rama, el diff y la ficha de la tarea. Contrasta el alcance con el contrato y valida en WSL con PostgreSQL local aislado.
