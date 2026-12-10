# Continuidad del proyecto

**Referencia confirmada.** El trabajo de ST04 está en el checkout `yonier` sobre `95be681`. La referencia local `origin/main` apunta a la misma base e incluye la API de perfil de KAN-41 vía PR #22.

**Trabajo de este corte.** Angular conecta EP-04–06 desde Mis tableros y Kanban en REST, con PATCH disperso, foto nullable, identidad compartida y reconciliación de credenciales. Demo conserva el servicio simulado. El árbol local cubre 35/38 operaciones Angular REST. Los tres hallazgos de auditoría están corregidos y Yonier reportó 31/31 comprobaciones manuales aprobadas. [Evidencia de ST04](integration/kan-33/04-profile.md)

**Siguiente tarea técnica.** Revisar ST04 para su integración en main y repetir el recorrido de foto con el proxy del entorno objetivo autorizado. Historial y métricas pueden avanzar en paralelo. Movimiento depende de EP-24. El [roadmap](ROADMAP.md) registra el orden y los criterios.

**Ejecución y pruebas.** El [README](../README.md#ejecución-con-dos-terminales) contiene los comandos de ambas terminales y del build. La rutina aislada es `bash backend/test/run-auth-local.sh`. El validador de colección es `node backend/test/validate-postman.mjs`. Consulta [estado](PROJECT_STATUS.md) para cobertura y pruebas, y [aceptación](testing/acceptance.md) para escenarios.

**Riesgos pendientes.** Quedan ST09, la aceptación responsive y por rol, la actualización de disponibilidad Postman y la conformidad de EP-05 en el proxy de despliegue. Las fichas Jira son evidencia local. Commit, push, merge, intervención en servicios externos y cambios contractuales requieren autorización explícita.

## Iniciar otra conversación

> Trabaja en TaskCardFlow. Lee AGENTS.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md y docs/ROADMAP.md. Revisa la rama, el diff y la ficha de la tarea. Contrasta el alcance con el contrato y valida en WSL con PostgreSQL local aislado.
