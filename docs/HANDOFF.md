# Continuidad del proyecto

## Corte del 11 de diciembre de 2026

Rama yonier sobre 9d308a3. Quedan cambios locales de auditoría y regresión sin publicar. El editor exige la acción Guardar cambios, admite preparar reaplicación tras un conflicto de selectores sin operaciones confirmadas y conserva los datos del intento cuando necesita revisión manual. EP-24 aplica la política MIME/UTF-8 ordinaria.

La regresión cerró con **507 casos únicos aprobados**, incluidos 26 en Chromium y los tres recorridos conectados, con TLS y rol de aplicación distinto del propietario. Antes de revisar una publicación, acreditar el proxy Vercel–Render, la identidad de red del limitador y la configuración efectiva de Supabase. El dictamen es **NO-GO**.

[Informe y comandos reproducibles](testing/auditoria-produccion-2026-12-11.md) · [Configuración propuesta](deployment/release.md)

## Referencias de los cortes anteriores

**Referencia histórica.** `yonier` sobre `f213062`. El PR #29 integró ST05 con el commit `2f86fd6`. EP-24 llegó con el PR #26 y el rediseño responsive con ST08 llegó con el [PR #27](https://github.com/yonier-dev/TaskCardFlow/pull/27) en `e2b39a9`. El [estado del proyecto](PROJECT_STATUS.md#kan-44-y-st05) resume sus resultados y enlaza la evidencia. La corrección de KAN-44 (`191a150`) llegó a main mediante el [PR #28](https://github.com/yonier-dev/TaskCardFlow/pull/28).

**Corte anterior.** [ST05](integration/kan-33/05-card-movement.md) conecta EP-24 en Angular. El diálogo y el arrastre comparten el comando de movimiento. EP-11 confirma orden y WIP mediante una lectura completa. Cobertura Angular en main 38/38. El pulido visual incluye iconos, diálogo responsive y arrastre personalizado. Regresión: 94 aprobadas, 0 fallidas, 3 omitidas. TypeScript y builds Demo/REST sin advertencias. La corrección KAN-44 publicada conserva su evidencia de 165 HTTP y 42 unitarias aprobadas. [KAN-44](jira/KAN-44.md)

**Corte ST09.** La [aceptación integrada](integration/kan-33/09-integrated-acceptance.md) registra cobertura 38/38, suites locales, ejecución en navegador y la corrección de búsqueda y filtros REST. Revisar el delta y completar las comprobaciones pendientes antes de recomendar el cierre.

**Ejecución y pruebas.** El [README](../README.md#ejecución-con-dos-terminales) contiene los comandos de ambas terminales y del build. La rutina aislada es `bash backend/test/run-auth-local.sh`. El validador de colección es `node backend/test/validate-postman.mjs`. Consulta [estado](PROJECT_STATUS.md) para cobertura y pruebas, y [aceptación](testing/acceptance.md) para escenarios.

**Riesgos pendientes.** Quedan pruebas de aceptación ST09, la aceptación formal de accesibilidad y por rol, la consola aislada, la actualización de disponibilidad del resto de Postman y la conformidad de EP-05 en el proxy de despliegue. Las fichas Jira son evidencia local. Commit, push, merge, intervención en servicios externos y cambios contractuales requieren autorización explícita.

## Iniciar otra conversación

> Trabaja en TaskCardFlow. Lee AGENTS.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md y docs/ROADMAP.md. Revisa la rama, el diff y la ficha de la tarea. Contrasta el alcance con el contrato y valida en WSL con PostgreSQL local aislado.
