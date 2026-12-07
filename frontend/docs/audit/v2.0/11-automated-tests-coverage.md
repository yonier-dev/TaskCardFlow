# Pruebas y cobertura

Desde frontend, ejecutar `node tests/audit/run.mjs --coverage`. Node Test, esbuild ya disponible y V8. Resultados: 19 pruebas aprobadas y 0 fallidas al cierre, con el contenedor de subpruebas incluido.

| Alcance cargado | Líneas | Ramas | Funciones |
| --- | ---: | ---: | ---: |
| V1.0 | 94,44 % | 81,94 % | 95,35 % |
| Base inmediata con métricas | 94,31 % | 83,77 % | 95,58 % |
| V2.0 | 94,33 % | 83,81 % | 95,58 % |
| auth.mock | 97,93 % | 95,92 % | 100 % |
| card-search | 81,08 % | 84,21 % | 85,71 % |
| board-metrics (modelo puro) | 83,33 % | 90,91 % | 100 % |
| board-metrics.mock | 94,12 % | 100 % | 100 % |

Los intervalos de ramas sin cubrir incluyen errores y variantes no invocadas de membresías, etiquetas e ítems. Las líneas de imports/tipos en los mapas no se interpretan como escenarios pendientes automáticamente. El porcentaje agregado no incluye componentes Angular, plantillas ni estilos. Los recorridos browser de la [matriz](04-functional-test-matrix.md) tienen evidencia independiente. No hay un target de prueba de componentes Angular registrado.
