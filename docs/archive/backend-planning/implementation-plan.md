# Plan de implementación para cuatro integrantes

## Base y alcance disponible

KAN-36 lista para cierre. Reutilizar configuración, lock, pool, rol dedicado, Session Pooler, TLS de cliente y modelo V3.0 de 13 tablas. Continuar desde el contrato V2.1 y las pruebas actuales. M01/M02 ya pasaron las pruebas SQL aisladas. El responsable confirmó su despliegue y verificación en Supabase. También faltan módulos de dominio, infraestructuras compartidas de sesión, autorización, transacción, error filter y eventos, sustitución de mocks, aceptación aislada y entrega. [Estado comprobado](current-status.md)

## Reparto y cortes de entrega

| Integrante propuesto | Responsabilidad principal | Primera entrega paralela y prueba de salida |
| --- | --- | --- |
| A | [KAN-38](../../jira/KAN-38.md), [KAN-41](../../jira/KAN-41.md), responsable de [KAN-51](../../jira/KAN-51.md) | Publicar guard y fachada de sesión con fixtures de prueba, después registro/login/logout y perfil. Reautenticación, foto y rotación concurrente verificadas. Prepara runbook al terminar identidad. |
| B | [KAN-37](../../jira/KAN-37.md), [KAN-39](../../jira/KAN-39.md), [KAN-40](../../jira/KAN-40.md), [KAN-47](../../jira/KAN-47.md) | Reutilizar M01/M02 desplegadas y preparar contratos internos de contexto/evento. Delegar revisión de lectura Kanban y datos de proyección a C/D. Regresión de creador, acceso ajeno, snapshot de actor y cascadas. |
| C | [KAN-42](../../jira/KAN-42.md), [KAN-43](../../jira/KAN-43.md), [KAN-44](../../jira/KAN-44.md), [KAN-50](../../jira/KAN-50.md) | Preparar helper de WIP/orden temprano. Trabajo combinado de listas/tarjetas/movimiento para concentrar locks y evitar PR en los mismos archivos. Prueba último cupo y autoancla. Métricas, una vez estable la proyección activa. |
| D | [KAN-45](../../jira/KAN-45.md), [KAN-46](../../jira/KAN-46.md), responsable de [KAN-48](../../jira/KAN-48.md) y [KAN-49](../../jira/KAN-49.md) | Especificar revisión de selectores y proyecciones de detalle con C, implementar colaboración. Coordinar integración Angular y pruebas. Cada dueño integra su corte y ejecuta sus pruebas; D consolida, sin asumir todas las implementaciones ni pruebas. |

B es dueño de migraciones y contexto de tablero, C de WIP y Card/CardDetail, D de revisión de selectores y proyecciones de seguimiento, A de sesiones. Para evitar dependencias circulares, acordar firmas internas antes del cierre: KAN-47 aporta escritor de eventos antes del controlador de historial; KAN-44 aporta WIP antes del controlador de movimiento; KAN-45 implementa función pura de revisión antes del PUT. KAN-39/43 pueden montar lecturas de las tablas actuales con esos módulos de proyección sin esperar las mutaciones de miembros o checklist.

## Hitos e integración

1. **Base de trabajo.** Cerrar KAN-36. Consultar las evidencias de M01/M02 en el [runbook](../../database/migrations.md). En paralelo, acordar interfaces, error filter, DTO, roles, escritor y criterios de prueba. KAN-49 prepara fixtures sin esperar a que toda API exista.
2. **Identidad y tablero.** Integrar M01 y guard/login. En paralelo, implementar perfil e inventario/tableros/membresías sobre contratos internos; hacer primero unitarios y luego unir al pool aislado. Entregar M02 y eventos antes de aprobar escrituras del tablero.
3. **Kanban.** Integrar listas, tarjetas, cupo y movimiento. Probar locks, retirada y origen obsoleto. Incorporar selectores/catálogo y checklist/comentarios cuando detalle y proyecciones están estables. Conectar los cortes Angular conforme se aceptan.
4. **Informes y entrega.** Cerrar historial/métricas y refetch. Cerrar KAN-48 con sus pruebas de integración por corte. Después ejecutar la matriz transversal de KAN-49, resolver regresiones y validar KAN-51. Despliegue y migraciones remotas requieren autorización de la etapa de entrega.

Trabajar con ramas cortas `feat/kan-<id>-<tema>` desde la rama de integración acordada por el equipo. Abrir PR pequeños con ficha, dependencias y evidencia. Cada PR necesita revisión de otro integrante, particularmente en locks, roles y contrato. El coordinador de integración consolida cambios a main.ts, AppModule, package.json, package-lock.json y .env.example en un PR base. Acordar ownership temporal de database/migrations, proveedor de transacción, proyecciones Card, frontend/app.config y guards. Resolver cambios de contrato explícitamente con el equipo, sin editar DTO canónicos por conveniencia. [Pruebas](../../testing/acceptance.md)

## Responsabilidad exhaustiva

Cada endpoint tiene una tarea principal de implementación. KAN-48 integra los 38, KAN-49 prueba los 38 y KAN-51 prepara entrega. La asignación usa los títulos definitivos suministrados para KAN-36–51, en particular KAN-50 para EP-38. No se crean rutas adicionales.

| Tarea | Endpoints de implementación |
| --- | --- |
| [KAN-38](../../jira/KAN-38.md) | EP-01 a EP-03 |
| [KAN-39](../../jira/KAN-39.md) | EP-07 a EP-11 |
| [KAN-40](../../jira/KAN-40.md) | EP-12 a EP-15 |
| [KAN-41](../../jira/KAN-41.md) | EP-04 a EP-06 |
| [KAN-42](../../jira/KAN-42.md) | EP-16 a EP-19 |
| [KAN-43](../../jira/KAN-43.md) | EP-20 a EP-23 |
| [KAN-44](../../jira/KAN-44.md) | EP-24 |
| [KAN-45](../../jira/KAN-45.md) | EP-25 a EP-28 |
| [KAN-46](../../jira/KAN-46.md) | EP-29 a EP-36 |
| [KAN-47](../../jira/KAN-47.md) | EP-37 |
| [KAN-50](../../jira/KAN-50.md) | EP-38 |

| Unidad | Función | Ruta o efecto | Responsabilidad |
| --- | --- | --- | --- |
| F01 | Registro | EP-01 | [KAN-38](../../jira/KAN-38.md) |
| F02 | Ingreso | EP-02 | [KAN-38](../../jira/KAN-38.md) |
| F03 | Salir | EP-03 | [KAN-38](../../jira/KAN-38.md) |
| F04 | Guard y estado de cuenta | EP-04 | [KAN-41](../../jira/KAN-41.md) |
| F06 | Abrir perfil y mostrar cuenta | EP-04 | [KAN-41](../../jira/KAN-41.md) |
| F08 | Guardar nombre, correo y foto | EP-05 | [KAN-41](../../jira/KAN-41.md) |
| F10 | Cambiar contraseña | EP-06 | [KAN-41](../../jira/KAN-41.md) |
| F11 | Inventario de tableros propios | EP-07 | [KAN-39](../../jira/KAN-39.md) |
| F14 | Crear tablero | EP-08 | [KAN-39](../../jira/KAN-39.md) |
| F15 | Renombrar tablero | EP-09 | [KAN-39](../../jira/KAN-39.md) |
| F16 | Archivar tablero | EP-10 | [KAN-39](../../jira/KAN-39.md) |
| F17 | Restaurar tablero | EP-10 | [KAN-39](../../jira/KAN-39.md) |
| F18 | Entrar y reaccionar a pérdida de acceso | EP-11 | [KAN-39](../../jira/KAN-39.md) |
| F20 | Consultar lista de gestión | EP-12 | [KAN-40](../../jira/KAN-40.md) |
| F21 | Consultar directorio de tarjetas/filtros | EP-11 | [KAN-39](../../jira/KAN-39.md) |
| F22 | Incorporar por correo | EP-13 | [KAN-40](../../jira/KAN-40.md) |
| F24 | Cambiar rol | EP-14 | [KAN-40](../../jira/KAN-40.md) |
| F25 | Confirmar retiro | EP-15 | [KAN-40](../../jira/KAN-40.md) |
| F26 | Leer listas activas/archivadas | EP-11, EP-16 | [KAN-39](../../jira/KAN-39.md), [KAN-42](../../jira/KAN-42.md) |
| F28 | Crear lista | EP-17 | [KAN-42](../../jira/KAN-42.md) |
| F29 | Editar nombre y WIP | EP-18 | [KAN-42](../../jira/KAN-42.md) |
| F30 | Confirmar archivo | EP-19 | [KAN-42](../../jira/KAN-42.md) |
| F31 | Restaurar lista | EP-19 | [KAN-42](../../jira/KAN-42.md) |
| F32 | Leer tarjetas del Kanban | EP-11 | [KAN-39](../../jira/KAN-39.md) |
| F33 | Abrir detalle, editar o confirmar retiro | EP-20 | [KAN-43](../../jira/KAN-43.md) |
| F34 | Crear tarjeta | EP-21 | [KAN-43](../../jira/KAN-43.md) |
| F35 | Editar título y descripción | EP-22 | [KAN-43](../../jira/KAN-43.md) |
| F36 | Retirar tarjeta confirmada | EP-23 | [KAN-43](../../jira/KAN-43.md) |
| F39 | Traslado o reordenamiento confirmado | EP-24 | [KAN-44](../../jira/KAN-44.md) |
| F40 | Ocupación e indicador WIP | EP-11 | [KAN-39](../../jira/KAN-39.md) |
| F44 | Aplicar conjunto de selectores | EP-25 | [KAN-45](../../jira/KAN-45.md) |
| F45 | Consultar catálogo y resolver etiquetas | EP-11 | [KAN-39](../../jira/KAN-39.md) |
| F48 | Crear etiqueta | EP-26 | [KAN-45](../../jira/KAN-45.md) |
| F49 | Editar etiqueta | EP-27 | [KAN-45](../../jira/KAN-45.md) |
| F50 | Confirmar eliminación del catálogo | EP-28 | [KAN-45](../../jira/KAN-45.md) |
| F51 | Leer checklist y progreso | EP-20 | [KAN-43](../../jira/KAN-43.md) |
| F53 | Crear y renombrar checklist | EP-29, EP-30 | [KAN-46](../../jira/KAN-46.md) |
| F54 | Eliminar checklist confirmado | EP-31 | [KAN-46](../../jira/KAN-46.md) |
| F55 | Añadir/editar ítem | EP-32, EP-33 | [KAN-46](../../jira/KAN-46.md) |
| F56 | Marcar/desmarcar ítem | EP-34 | [KAN-46](../../jira/KAN-46.md) |
| F57 | Quitar ítem confirmado | EP-35 | [KAN-46](../../jira/KAN-46.md) |
| F58 | Consultar comentarios y autor | EP-20 | [KAN-43](../../jira/KAN-43.md) |
| F59 | Publicar comentario | EP-36 | [KAN-46](../../jira/KAN-46.md) |
| F63 | Leer historial de tablero | EP-37 | [KAN-47](../../jira/KAN-47.md) |
| F64 | Registrar eventos de dominio | Sección 6, tabla de eventos | [KAN-47](../../jira/KAN-47.md) para escritor, cada mutación para su inserción atómica |
| F65 | Consultar métricas generales y por lista | EP-38 | [KAN-50](../../jira/KAN-50.md) |

Las 29 unidades de persistencia más las 17 de comunicación quedan asignadas. Las 23 unidades locales o de demostración se conservan según la matriz canónica. Cada tarjeta adjunta las pruebas de salida de su [guía individual](current-status.md), y la integración no declara aceptación a partir de los mocks.
