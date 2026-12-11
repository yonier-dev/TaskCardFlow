# Continuidad del proyecto

**Referencia confirmada.** Rama yonier sobre 1df0c1c,
referencia local de main. ST04 integrado mediante PR #25.

**Trabajo de este corte.** ST08 conecta historial y métricas
REST. El rediseño visual comprende Kanban, autenticación,
perfil, seguridad y espacio de trabajo.

Commits locales anteriores al sexto corte:

- 5604578: ST08 y métricas.
- 47338e5: detalle responsive.
- 8db61ee: etiquetas y herramientas.
- a4ec49e: diálogos Kanban.
- 0398ebf: listas, tarjetas enriquecidas y WIP.

El sexto corte rediseña login, registro, perfil,
cambio de contraseña y Mis tableros. Incluye búsqueda,
filtros, menús contextuales, estados vacíos y diálogos.
Elimina la selección obsoleta del dashboard y conserva
la autorización y recuperación del foco.

**Validaciones reportadas por Yonier.**

- Perfil: 9/9.
- Cambio de contraseña: 10/10.
- Diálogos de tableros: 12/12.
- Login: 10/10.
- Registro: 12/12.
- Limpieza funcional: 9/9.
- Responsive integral: 30/30.
- Regresión Demo: 10/10.

Total: 102/102 comprobaciones cuantificadas,
con posibles solapamientos entre recorridos.

Regresión automatizada: 77 aprobadas, 0 fallidas y 2 omitidas.
TypeScript y builds Demo/REST sin advertencias.

Cobertura Angular REST: 37/38 local y 35/38 en main.
[Evidencia del rediseño](frontend/responsive-redesign.md).
[Evidencia ST08](integration/kan-33/08-history-metrics.md).

**Siguiente tarea técnica.** Finalizar el sexto commit,
publicar los cambios mediante PR cuando el responsable
lo autorice y sincronizar las ramas.

Revisar KAN-44 cuando Andrés entregue EP-24, implementar
movimiento REST y completar ST09.
KAN-34 y KAN-35 requieren aceptación formal.

**Ejecución y pruebas.** El [README](../README.md#ejecución-con-dos-terminales) contiene los comandos de ambas terminales y del build. La rutina aislada es `bash backend/test/run-auth-local.sh`. El validador de colección es `node backend/test/validate-postman.mjs`. Consulta [estado](PROJECT_STATUS.md) para cobertura y pruebas, y [aceptación](testing/acceptance.md) para escenarios.

**Riesgos pendientes.** Quedan ST09, la aceptación formal de accesibilidad y por rol, la consola aislada, la actualización de disponibilidad Postman y la conformidad de EP-05 en el proxy de despliegue. Las fichas Jira son evidencia local. Commit, push, merge, intervención en servicios externos y cambios contractuales requieren autorización explícita.

## Iniciar otra conversación

> Trabaja en TaskCardFlow. Lee AGENTS.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md y docs/ROADMAP.md. Revisa la rama, el diff y la ficha de la tarea. Contrasta el alcance con el contrato y valida en WSL con PostgreSQL local aislado.
