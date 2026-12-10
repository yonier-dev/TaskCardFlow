# KAN-50 · BE-15 · Métricas del tablero

**Estado técnico: COMPLETADA.** EP-38 se verificó en PostgreSQL local
aislado. [Contrato REST V2.1](../api-contract.md)

`GET /api/v1/tableros/:boardId/metricas` devuelve `200 Metrics` para
ADMIN con sesión vigente y membresía en un tablero activo. El resultado
contiene `total`, `rows`, `completed` e `inProgress`. Cada fila contiene
`id`, `name`, `count` y `relative`. Los campos `completed` e
`inProgress` son null.

Se cuentan tarjetas sin archivar y sin retirar de listas activas. El total
es la suma de los conteos. Las filas siguen el orden de posición e ID de
lista e incluyen listas vacías. Para cada fila, `relative` es el conteo
multiplicado por 100 y dividido entre el conteo máximo. Cuando todos los
conteos son cero, cada proporción vale cero. Un tablero sin listas activas
devuelve total cero y un arreglo vacío. WIP y los nombres o categorías de
lista quedan fuera del cálculo.

La operación rechaza cuerpos y parámetros de consulta con 400. La sesión
ausente, inválida o revocada recibe 401. Un tablero ajeno o inexistente
recibe 404. MIEMBRO y OBSERVADOR reciben 403 antes de la comprobación de
archivo. Un ADMIN de tablero archivado recibe 409 ARCHIVED.

La lectura usa una instantánea consistente y conserva las filas de dominio
y del historial. Los filtros del cliente actúan sobre la vista Kanban. Al
conectar Angular en KAN-48, EP-38 aporta métricas del conjunto activo
completo.

[Arquitectura](../technical/architecture.md#métricas-del-tablero) ·
[Aceptación y resultados](../testing/acceptance.md#verificación-de-kan-50)
