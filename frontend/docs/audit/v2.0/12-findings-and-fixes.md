# Hallazgos y correcciones

| ID | Severidad | Ubicación y reproducción | Resultado e impacto | Corrección y verificación |
| --- | --- | --- | --- | --- |
| V2-H01 | MEDIO | AuthMock.login/signOut. Lanzar login, cerrar sesión antes del hash y esperar; o lanzar otro intento antes de que termine el anterior. V2-01 y V2-02 | Ambas pruebas devolvían success cuando correspondía invalidar el primer intento. Una respuesta tardía podía reactivar la sesión simulada | Contador de intentos que invalida solicitudes previas al iniciar o salir. Ambas regresiones pasan y se mantiene el AbortSignal |
| V1-H03 | BAJO | packageManager declara npm 11.21.3 y WSL ejecuta 12.2.3 | Diferencia de herramienta, no bloqueo en la versión ejecutada | npm ci limpio confirmó instalación. Sigue pendiente acordar la versión y probar 11.21.3 |
| V1-H04 | BAJO | kanban.ts y kanban.html combinan flujos, gestos y filtros | Acoplamiento de presentación y coordinación al migrar a asincronía | Seguimiento en integración, sin reescritura en esta auditoría |

0 críticos y 0 altos hallados dentro del alcance probado. 1 medio corregido y 2 bajos pendientes heredados. Los pendientes de medición y los indicadores de estados sin definir se registran aparte.
