# Continuidad del proyecto

**Referencia confirmada.** `yonier` sobre `e27f4cc`. EP-24 llegó con el PR #26 y el rediseño responsive con ST08 llegó con el [PR #27](https://github.com/yonier-dev/TaskCardFlow/pull/27) en `e2b39a9`. El [estado del proyecto](PROJECT_STATUS.md#kan-44-y-st05) resume sus resultados y enlaza la evidencia. La corrección de KAN-44 (`191a150`) llegó a main mediante el [PR #28](https://github.com/yonier-dev/TaskCardFlow/pull/28).

**Trabajo de este corte.** [ST05](integration/kan-33/05-card-movement.md) conecta EP-24 en Angular. El diálogo y el arrastre comparten el comando de movimiento. EP-11 confirma orden y WIP mediante una lectura completa. Cobertura Angular local 38/38. El pulido visual incluye iconos, diálogo responsive y arrastre personalizado. Regresión: 94 aprobadas, 0 fallidas, 3 omitidas. TypeScript y builds Demo/REST sin advertencias. La corrección KAN-44 publicada conserva su evidencia de 165 HTTP y 42 unitarias aprobadas. [KAN-44](jira/KAN-44.md)

**Siguiente tarea técnica.** Publicar ST05 previa autorización del responsable. La aceptación manual local y la regresión automatizada están registradas en [ST05](integration/kan-33/05-card-movement.md). Después de integrar en main, verificar cobertura 38/38 y continuar ST09, KAN-34, KAN-35, KAN-48, KAN-49 y KAN-51 según su alcance. El despliegue requiere autorización separada.

**Ejecución y pruebas.** El [README](../README.md#ejecución-con-dos-terminales) contiene los comandos de ambas terminales y del build. La rutina aislada es `bash backend/test/run-auth-local.sh`. El validador de colección es `node backend/test/validate-postman.mjs`. Consulta [estado](PROJECT_STATUS.md) para cobertura y pruebas, y [aceptación](testing/acceptance.md) para escenarios.

**Riesgos pendientes.** Quedan ST09, la aceptación formal de accesibilidad y por rol, la consola aislada, la actualización de disponibilidad del resto de Postman y la conformidad de EP-05 en el proxy de despliegue. Las fichas Jira son evidencia local. Commit, push, merge, intervención en servicios externos y cambios contractuales requieren autorización explícita.

## Iniciar otra conversación

> Trabaja en TaskCardFlow. Lee AGENTS.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md y docs/ROADMAP.md. Revisa la rama, el diff y la ficha de la tarea. Contrasta el alcance con el contrato y valida en WSL con PostgreSQL local aislado.
