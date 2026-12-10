# Trabajar en TaskCardFlow

TaskCardFlow gestiona trabajo Kanban. Angular y TypeScript ofrecen Demo y REST. NestJS aplica las reglas de dominio por [REST V2.1](docs/api/rest-v2.1.md) y PostgreSQL almacena los datos. La configuración remota de Supabase y los registros externos requieren alcance explícito.

## Inicio

1. Lee este archivo, [estado](docs/PROJECT_STATUS.md), [continuidad](docs/HANDOFF.md) y [roadmap](docs/ROADMAP.md).
2. Comprueba el worktree, la rama, `git status` y la referencia base. Lee la ficha y evidencias de la tarea.
3. Contrasta requisitos y documentación con el código, contrato, dependencias y pruebas. Identifica los criterios de aceptación.
4. Trabaja solo en rutas del checkout TaskCardFlow autorizado. Usa una rama o worktree independiente de `main` y respeta el trabajo de otras personas.

## Desarrollo y Git

- Mantén TypeScript estricto, capas separadas y Demo y REST operativos. Reutiliza servicios, DTO, componentes, roles y permisos existentes. Mantén los mocks en Demo y pruebas.
- Aplica las rutas y errores del contrato. Solicita autorización para cambios de contrato, dependencias o despliegue fuera del alcance. Guarda secretos fuera de Git y usa PostgreSQL aislado para pruebas.
- Conserva el historial y las autorías. Evita force-push y reescritura de commits ajenos. Usa Conventional Commits con descripción en español. Commit, push y merge requieren autorización explícita.
- Actualiza la guía específica, [estado](docs/PROJECT_STATUS.md) y [continuidad](docs/HANDOFF.md). Actualiza roadmap e historial cuando cambien prioridades, dependencias o hitos. Consolida la documentación en `docs/` y registra resultados de pruebas observados.

## Entrega

Indica implementación, archivos, pruebas ejecutadas con sus resultados, límites, tarea desbloqueada y el siguiente paso reproducible. Revisa el diff, la rama y el estado antes de terminar.
