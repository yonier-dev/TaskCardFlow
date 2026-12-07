# Inventario del commit inicial

105 archivos versionados bajo frontend. Enumeración reproducible con git ls-files frontend. Se excluyen generados y dependencias. La trazabilidad clasifica la responsabilidad por flujo. La inspección de la configuración, rutas, guards, servicios, estados, estilos y recursos se complementó con compilación y pruebas. El análisis estático de imports locales encontró 35 archivos TypeScript, con 95 referencias resueltas y ningún ciclo detectado.

| Grupo | Responsabilidad y riesgo revisado |
| --- | --- |
| Frontend Angular | Lógica, acceso, estado, plantillas, eventos y layouts |
| Recursos locales | Tipografía y SVG sin servicio externo |
| Documentación | Requisitos disponibles, políticas provisionales y referencia visual |
| Pruebas | Integración Node/esbuild y alcance de cobertura |
| Configuración y empaquetado | Resolución, scripts, licencia, presupuestos e instrucciones de editor |

## Frontend Angular

- frontend/src/app/app.config.ts
- frontend/src/app/app.html
- frontend/src/app/app.routes.ts
- frontend/src/app/app.ts
- frontend/src/app/core/.gitkeep
- frontend/src/app/core/active-board.guard.ts
- frontend/src/app/core/auth.guard.ts
- frontend/src/app/features/auth/auth.css
- frontend/src/app/features/auth/auth.html
- frontend/src/app/features/auth/auth.ts
- frontend/src/app/features/boards/boards.css
- frontend/src/app/features/boards/boards.html
- frontend/src/app/features/boards/boards.ts
- frontend/src/app/features/design-system/design-system.css
- frontend/src/app/features/design-system/design-system.html
- frontend/src/app/features/design-system/design-system.ts
- frontend/src/app/features/home/home.ts
- frontend/src/app/features/kanban/board-history.ts
- frontend/src/app/features/kanban/board-metrics.ts
- frontend/src/app/features/kanban/card-search.ts
- frontend/src/app/features/kanban/cards/activity/activity.css
- frontend/src/app/features/kanban/cards/activity/activity.html
- frontend/src/app/features/kanban/cards/activity/activity.ts
- frontend/src/app/features/kanban/cards/card-actions.css
- frontend/src/app/features/kanban/cards/card-dialog.css
- frontend/src/app/features/kanban/cards/card-dialog.html
- frontend/src/app/features/kanban/cards/card-dialog.ts
- frontend/src/app/features/kanban/cards/labels/labels.css
- frontend/src/app/features/kanban/cards/labels/labels.html
- frontend/src/app/features/kanban/cards/labels/labels.ts
- frontend/src/app/features/kanban/kanban.css
- frontend/src/app/features/kanban/kanban.html
- frontend/src/app/features/kanban/kanban.ts
- frontend/src/app/features/kanban/list-dialog.css
- frontend/src/app/features/kanban/members/members.css
- frontend/src/app/features/kanban/members/members.html
- frontend/src/app/features/kanban/members/members.ts
- frontend/src/app/features/kanban/movement.css
- frontend/src/app/features/kanban/observer.css
- frontend/src/app/features/kanban/search.css
- frontend/src/app/features/profile/profile.css
- frontend/src/app/features/profile/profile.html
- frontend/src/app/features/profile/profile.ts
- frontend/src/app/mocks/.gitkeep
- frontend/src/app/mocks/auth.mock.ts
- frontend/src/app/mocks/board-metrics.mock.ts
- frontend/src/app/mocks/boards.mock.ts
- frontend/src/app/mocks/card-activity.mock.ts
- frontend/src/app/mocks/cards.mock.ts
- frontend/src/app/mocks/history.mock.ts
- frontend/src/app/mocks/labels.mock.ts
- frontend/src/app/mocks/lists.mock.ts
- frontend/src/app/models/.gitkeep
- frontend/src/app/models/board-list.ts
- frontend/src/app/models/board-metrics.ts
- frontend/src/app/models/board.ts
- frontend/src/app/models/card-collaboration.ts
- frontend/src/app/models/card.ts
- frontend/src/app/shared/.gitkeep
- frontend/src/app/shared/ui/dialog/dialog.css
- frontend/src/app/shared/ui/dialog/dialog.html
- frontend/src/app/shared/ui/dialog/dialog.ts
- frontend/src/app/shared/ui/navigation/navigation.css
- frontend/src/app/shared/ui/navigation/navigation.html
- frontend/src/app/shared/ui/navigation/navigation.ts
- frontend/src/index.html
- frontend/src/main.ts
- frontend/src/styles.css
- frontend/src/styles/tokens.css

## Recursos locales

- frontend/public/brand/taskcardflow.svg
- frontend/public/fonts/InterVariable.woff2
- frontend/public/fonts/OFL.txt

## Documentación

- frontend/docs/audit/01-executive-summary.md
- frontend/docs/audit/02-functional-test-matrix.md
- frontend/docs/audit/03-findings.md
- frontend/docs/audit/04-architecture-security.md
- frontend/docs/audit/05-responsive-accessibility.md
- frontend/docs/audit/06-performance.md
- frontend/docs/audit/07-api-readiness.md
- frontend/docs/audit/08-final-validation.md
- frontend/docs/auth.md
- frontend/docs/boards.md
- frontend/docs/cards.md
- frontend/docs/design-system.md
- frontend/docs/drag-drop-wip.md
- frontend/docs/figma-frames.json
- frontend/docs/kanban.md
- frontend/docs/members.md
- frontend/docs/metrics.md
- frontend/docs/profile.md
- frontend/docs/search-filters-history.md

## Pruebas

- frontend/tests/audit/load-typescript.mjs
- frontend/tests/audit/run.mjs
- frontend/tests/audit/services.test.ts

## Configuración y empaquetado

- frontend/.editorconfig
- frontend/.gitignore
- frontend/.prettierrc
- frontend/.vscode/extensions.json
- frontend/.vscode/launch.json
- frontend/.vscode/tasks.json
- frontend/angular.json
- frontend/package-lock.json
- frontend/package.json
- frontend/tsconfig.app.json
- frontend/tsconfig.json
