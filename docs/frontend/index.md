# Documentación de TaskCardFlow

TaskCardFlow es una aplicación académica de gestión del trabajo en tableros Kanban. La configuración predeterminada usa datos de demostración en memoria. La configuración REST conecta autenticación, tableros y miembros, y permite gestionar listas y tarjetas en Kanban según el rol.

| Área | Documentos |
| --- | --- |
| Puesta en marcha | [Instalación y ejecución](../../README.md) |
| Implementación | [Arquitectura](../architecture/frontend.md) y [sistema de diseño](design-system.md) |
| Sesión y cuenta | [Autenticación](functional/authentication.md) y [perfil](functional/profile.md) |
| Tableros y acceso | [Tableros](functional/boards.md), [miembros y permisos](functional/members.md) y [Kanban](functional/kanban.md) |
| Gestión del trabajo | [Tarjetas](functional/cards.md), [movimiento y WIP](functional/drag-drop-wip.md), [búsqueda, filtros e historial](functional/search-filters-history.md) y [métricas](functional/metrics.md) |
| Referencias visuales | [Inventario de Figma](design/figma-frames.json) |
| Verificación | [Auditoría consolidada](../archive/frontend-audit/index.md) |
| KAN-33 · Listas, tarjetas y Kanban | [Alcance y evidencia de ST-03](../integration/kan-33/03-lists-cards-kanban.md) |
| KAN-33 · Tableros y miembros | [Implementación y evidencia de ST-02](../integration/kan-33/02-boards-members.md) |
| KAN-33 · Autenticación REST | [Configuración, pruebas y evidencia de ST-01](../integration/kan-33/01-http-authentication.md) |
| Preparación de Angular para KAN-33 | [Diseño HTTP](../integration/rest-integration.md), [matriz REST](../integration/rest-traceability.md), [adaptadores](../integration/rest-dto-adapters.md) y [plan incremental](../integration/kan-33-rollout.md) |
| Evolución técnica | [modelo PostgreSQL](../integration/postgresql-model.md) y [configuración Supabase](../integration/supabase.md) y [decisiones y validaciones pendientes](../integration/pending-decisions.md) |

Para incorporar un cambio, actualice la guía del módulo afectado y la sección pertinente del [README principal](../../README.md). Registre resultados de pruebas en la auditoría con su contexto de ejecución. Utilice el registro central de pendientes para decisiones que todavía requieren acuerdo.
