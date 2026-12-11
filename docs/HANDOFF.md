# Continuidad del proyecto

**Referencia confirmada.** Rama yonier sobre 1df0c1c,
referencia local de main. ST04 integrado mediante PR #25.

**Trabajo de este corte.** ST08 conecta historial y métricas
REST. El rediseño visual comprende Kanban, autenticación,
perfil, seguridad y espacio de trabajo.

**Siguiente tarea técnica.** ST04 de KAN-33 puede consumir el perfil EP-04–06. Usa el contrato y la [ficha KAN-41](jira/KAN-41.md), valida correo equivalente, foto, contraseña y reconciliación tras respuesta incierta en PostgreSQL local aislado. Historial y métricas pueden avanzar en paralelo. Movimiento (EP-24/KAN-44) está implementado en la rama `andres` y pendiente de revisión y publicación en main. El [roadmap](ROADMAP.md) registra el orden y los criterios.

**Ejecución y pruebas.** El [README](../README.md#ejecución-con-dos-terminales) contiene los comandos de ambas terminales y del build. La rutina aislada es `bash backend/test/run-auth-local.sh`. El validador de colección es `node backend/test/validate-postman.mjs`. Consulta [estado](PROJECT_STATUS.md) para cobertura y pruebas, y [aceptación](testing/acceptance.md) para escenarios.

**Riesgos pendientes.** Quedan ST09, la aceptación formal de accesibilidad y por rol, la consola aislada, la actualización de disponibilidad Postman y la conformidad de EP-05 en el proxy de despliegue. Las fichas Jira son evidencia local. Commit, push, merge, intervención en servicios externos y cambios contractuales requieren autorización explícita.

## Iniciar otra conversación

> Trabaja en TaskCardFlow. Lee AGENTS.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md y docs/ROADMAP.md. Revisa la rama, el diff y la ficha de la tarea. Contrasta el alcance con el contrato y valida en WSL con PostgreSQL local aislado.
