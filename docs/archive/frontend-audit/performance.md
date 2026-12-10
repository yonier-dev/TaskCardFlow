# Rendimiento

| Medida | V1.0 | Métricas publicadas | V2.0 |
| --- | ---: | ---: | ---: |
| Entrada de producción | 327,58 kB | 327,58 kB | 327,66 kB |
| Kanban diferido | 99,07 kB | 103,24 kB | 103,24 kB |

Mediana en ms por consulta, Node 24.22.3 en Linux sobre WSL 2, una lista y tarjetas sintéticas, 150 iteraciones de calentamiento, siete lotes de 250. Verificar conteo esperado antes de medir. El filtro consulta el título con texto normalizado. El cálculo de métricas agrupa y usa el mayor conteo como escala.

| Tarjetas | Métricas mediana (mín–máx) | Filtro mediana (mín–máx) |
| ---: | ---: | ---: |
| 100 | 0,0017 (0,0010–0,0042) | 0,0475 (0,0465–0,0540) |
| 500 | 0,0048 (0,0044–0,0087) | 0,2397 (0,2377–0,2507) |
| 1000 | 0,0100 (0,0096–0,0115) | 0,4816 (0,4600–0,4908) |
| 5000 | 0,0488 (0,0468–0,0634) | 2,4165 (2,3893–2,5191) |

Para reproducir la tabla desde frontend: `node --import ./tests/audit/load-typescript.mjs tests/audit/benchmark-v2.ts`. El caso A14 reproduce un benchmark de filtros con criterios combinados. Las mediciones de esta tabla son algoritmos aislados; no miden DOM, memoria de navegador, tareas largas ni latencia visual con el mismo volumen. La fuente se sirve localmente con font-display swap. La medición de Lighthouse figura en las [validaciones pendientes](../../integration/pending-decisions.md#validaciones-pendientes).

## Referencia histórica · V1.0

La base anterior a la auditoría medía 278,82 kB iniciales y 75,48 kB de transferencia estimada. Tras compartir la validación del correo con Reactive Forms, V1.0 registró 327,58 kB iniciales, 84,72 kB de transferencia estimada y 3,777 s de compilación. V2.0 registró 84,80 kB estimados de transferencia de entrada. El presupuesto de aviso inicial es 500 kB. La fuente Inter local ocupa 352 240 bytes.

A14 en V1.0 utilizó criterios combinados y una coincidencia del 10 %. Se ejecutó en Linux sobre WSL 2, Node.js 24.22.3, con el mismo calentamiento y lotes. Las consultas no son equivalentes a la tabla V2.0.

| Tarjetas | Mediana ms/consulta | Rango ms/consulta |
| ---: | ---: | ---: |
| 100 | 0,0961 | 0,0881–0,1229 |
| 500 | 0,4544 | 0,4525–0,4656 |
| 1000 | 0,9105 | 0,9008–0,9401 |
