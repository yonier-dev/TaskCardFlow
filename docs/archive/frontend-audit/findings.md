# Hallazgos de auditoría

En el alcance verificado se registraron tres hallazgos medios corregidos y dos bajos abiertos. Las referencias H03 y H04 se retomaron en V2.0 sin contabilizarlas de nuevo.

| ID | Ciclo y severidad | Reproducción y causa | Impacto | Corrección, evidencia y estado |
| --- | --- | --- | --- | --- |
| H01 | V1.0 · Medio · KAN-23/26 | Invocar `AuthMock.register` con correo inválido, nombre vacío/largo o contraseña vacía. El servicio no repetía la validación del formulario. | Podía crear cuentas inconsistentes desde llamadas directas. | Validación de identidad en alta y perfil. A03 y A07 aprobadas. **Corregido.** |
| H02 | V1.0 · Medio · KAN-22 | Comparar borde de campo #383B53 con panel #252638. Relación de 1,36:1 frente a 3:1 de referencia. | Delimitación de campos insuficiente para los pares medidos. | Token #707896, 3,41:1 frente al panel y 3,92:1 frente al fondo. A15 aprobada. **Corregido.** |
| H03 | V1.0 y V2.0 · Bajo · KAN-21 | Comparar `packageManager` con la herramienta ejecutada. Declara npm 11.21.3 y se verificó 12.2.3. | Comparación de instalación y scripts pendiente. | Instalación limpia en Linux sobre WSL 2 aprobada con 12.2.3 y scripts desactivados. **Abierto.** |
| H04 | V1.0 y V2.0 · Bajo · KAN-27/29/32 | Revisar Kanban, que en V1.0 registró 393 líneas TS y 273 HTML y concentra listas, filtros, arrastre y navegación. | Mayor superficie de regresión al introducir asincronía. | Los recorridos existentes pasan. Separación de responsabilidades al integrar. **Abierto.** |
| V2-H01 | V2.0 · Medio · KAN-23 | Lanzar login y cerrar sesión antes del hash, o lanzar otro intento primero. Una respuesta anterior podía finalizar con éxito. | Reactivaba la sesión simulada o se imponía a una solicitud posterior. | Contador de intentos y conservación de AbortSignal. V2-01 y V2-02 pasaron tras fallar sobre la base. **Corregido.** |

En V1.0, la prueba del inventario ajustó su expectativa para excluir el frame auxiliar de las 44 variantes y A13 incluyó el evento de creación de lista de un segundo tablero. Los ajustes corrigieron aserciones de esa ejecución. Consulte [decisiones y validaciones pendientes](../../integration/pending-decisions.md) para los criterios de cierre.
