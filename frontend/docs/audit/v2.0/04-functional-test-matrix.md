# Matriz funcional

La suite conserva los casos A01–A15 de la [matriz V1.0](../02-functional-test-matrix.md) y M01 de [métricas](../../metrics.md). Esta tabla agrupa la evidencia sin contar dos veces cada aserción.

| ID | Cobertura y resultado | Estado final |
| --- | --- | --- |
| A01–A04, A15 | Lock, recursos, alta y sesión, contraste de campos | APROBADA |
| A05–A09 | Tableros, membresía, contraseña y perfil en servicio, listas y edición de tarjetas | APROBADA |
| A10–A14 | Selectores, colaboración, WIP, permisos, retiro, historial, aislamiento y rendimiento de filtro | APROBADA |
| M01 | Conteos, agrupación, proporción, archivo, roles y datos íntegros | APROBADA |
| V2-01, V2-02 | Cierre e intento posterior invalidan un login pendiente. Fallaron antes de la corrección | APROBADA |
| B01 | Instalación aislada, compilación y pruebas | APROBADA |
| B02 | Ciclo móvil de administración, integridad, error WIP, métricas con filtro e historial | APROBADA |
| B03 | Tres cuentas y acceso diferenciado a tarjeta y métricas | APROBADA |
| B04 | 143 mediciones de geometría y cierre de diálogos con Escape | APROBADA |
| P02 | Fotos y confirmación de contraseña en navegador | NO EJECUTADA |
| P03 | Escape durante arrastre sostenido y entrada táctil emulada | NO EJECUTADA |
| P04 | Zoom real y recorrido exhaustivo de teclado | NO EJECUTADA |
| P04-L | Lector de pantalla | BLOQUEADA |
| P05 | Lighthouse | BLOQUEADA |
| P06 | Renderizado y memoria con 5000 tarjetas reales en navegador | NO EJECUTADA |

El informe Node cuenta 19 pruebas aprobadas, 0 fallidas al cierre, incluido un caso contenedor. La tabla registra cuatro comprobaciones de navegador/entorno adicionales, cuatro grupos sin ejecución y dos bloqueos. Los estados aplican a la evidencia concreta de cada fila.
