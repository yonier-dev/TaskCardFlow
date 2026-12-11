# Roadmap hacia la entrega

El [estado](PROJECT_STATUS.md) recoge cobertura y evidencia por ticket. Los criterios contractuales se rigen por [REST V2.1](api/rest-v2.1.md) y la [matriz de aceptación](testing/acceptance.md).

## Prioridades después de la auditoría del 11 de diciembre

| Prioridad | Entrega | Criterio de cierre |
| --- | --- | --- |
| P1 | KAN-51 · Ingreso y publicación | Probar HTTPS, fallback SPA, ruta API, límites, cabeceras y códigos en la vista previa Vercel–Render. Validar la identidad de red del limitador. |
| P1 | KAN-49/51 · Datos y permisos | Confirmar TLS, privilegios efectivos y RLS de Supabase, capacidad del pool y ensayo de vuelta a versiones compatibles. |
| P2 | KAN-34/35 · Accesibilidad y compatibilidad | Completar dispositivos físicos, otros navegadores y tecnología asistiva. |
| P2 | KAN-33 · Concurrencia del editor | Revisar el control de versión en texto/checklist y el alcance de una operación atómica con autorización de contrato. |

Se cerró la ampliación local con 507 casos únicos aprobados, incluidas las regresiones de guardado explícito, JSON de EP-24 y reaplicación de selectores. Sigue vigente el dictamen NO-GO para publicación. [Auditoría](testing/auditoria-produccion-2026-12-11.md)

## Backend

```mermaid
flowchart LR
    B["KAN-36/37/38 · infraestructura, esquema e identidad"] --> C["KAN-39/40/42/43 · tableros y Kanban"]
    C --> W["KAN-44 · EP-24"]
    P["KAN-41/45/46/47/50 · rutas integradas"] --> I["KAN-48 · cierre integrado"]
    W --> I
    I --> S["KAN-49 · aceptación de seguridad"]
    S --> D["KAN-51 · despliegue"]
```

| Prioridad | Entrega | Aceptación |
| --- | --- | --- |
| Alta | KAN-44, movimiento y límites WIP | Movimiento intra e interlista, posición/ancla, roles y concurrencia por último cupo. Orden idéntico conserva marcas y eventos. |
| Alta | KAN-48, completar integración | Reutilizar diagnóstico ST-01–03, colección ST-04, validación ST-05 y diseño ST-06. Actualizar disponibilidad Postman con evidencia, comprobar 38 operaciones y cerrar F-06 mediante verificación por ruta en API y proxy. |
| Media | KAN-49, seguridad y reglas | Correr aceptación aislada por rol, límites, concurrencia y revocación. Registrar flujo y pruebas negativas sin mutaciones. |
| Final | KAN-51, entrega | Seguir el [runbook](deployment/release.md), verificar HTTPS, CORS, TLS, Sharp y permisos en el destino autorizado. |

## Frontend

```mermaid
flowchart LR
    A["KAN-33 ST-01/02/03 · base REST"] --> P["ST04 · perfil / KAN-41"]
    A --> W["Movimiento / KAN-44"]
    A --> I["Historial y métricas / KAN-47/50"]
    A --> C["ST06/07 · selectores y colaboración"]
    P --> R["ST09 · regresión y aceptación"]
    W --> R
    I --> R
    C --> R
    R --> V["KAN-34/35 · interfaz y compatibilidad"]
```

ST04, ST06, ST07 y ST08 están en main. ST05 conecta EP-24 en main mediante PR #29 (`f213062`, commit `2f86fd6`) y dispone de aceptación manual reportada. [ST09](integration/kan-33/09-integrated-acceptance.md) registra evidencia transversal y comprobaciones pendientes. La [guía de cortes](integration/kan-33-rollout.md) conserva criterios específicos y opciones de reversión.

| Prioridad | Entrega | Aceptación |
| --- | --- | --- |
| Alta | ST04 · perfil | PATCH disperso y foto; contraseña condicional; reconciliación de identidad; revocación correcta de sesiones, incluidos fallos ambiguos. |
| Integrada en main | [ST05 · Movimiento](integration/kan-33/05-card-movement.md) | Reutilizar un comando entre arrastre y menú, respetar orden confirmado y manejar anclas obsoletas, WIP y reversión visual. |
| Media | Historial y métricas | Cargar al abrir para ADMIN, mostrar actor nulo, comprobar denegación y mantener métricas independientes de filtros locales. |
| Final | ST09, KAN-34 y KAN-35 | Recorridos Demo y REST en navegador por rol, pantallas pequeñas y escritorio, teclado/foco, errores, sesión y consistencia de UI. |


### Avance visual local

El rediseño visual comprende:

- Métricas, etiquetas y detalle de tarjeta.
- Herramientas y diálogos Kanban.
- Listas responsive, WIP y tarjetas enriquecidas.
- Login y registro SaaS.
- Perfil y cambio de contraseña.
- Dashboard Mis tableros, búsqueda y filtros.
- Menús, formularios y estados vacíos.

Validación local reportada:

- Responsive integral: 30/30.
- Regresión funcional Demo: 10/10.
- Regresión automatizada: 77 aprobadas,
  0 fallidas y 2 omitidas.
- TypeScript y builds Demo/REST sin advertencias.

Consultar [evidencia](frontend/responsive-redesign.md).

ST04 y ST08 están integrados. La corrección de KAN-44 llegó a main por PR #28. ST05 completa 38/38 operaciones Angular en main. Siguen los recorridos pendientes de ST09 y las tareas de entrega por separado.

El rediseño aporta evidencia a KAN-34, pero no sustituye
la aceptación formal de accesibilidad y compatibilidad.
La comprobación aislada de consola sigue pendiente.

### Séptimo corte visual y funcional

- Movimiento REST: implementado y validado localmente.
- Cobertura Angular local: 38/38.
- Iconos y menú: 6/6 comprobaciones reportadas.
- Diálogo: 10/10 comprobaciones reportadas.
- Regresión: 94 aprobadas, 0 fallidas y 3 omitidas.
- TypeScript y builds Demo/REST sin advertencias.

El PR #29 publicó ST05. El siguiente hito es revisar la corrección local de ST09 y completar los casos de aceptación pendientes.
