# Rendimiento

## Build y recursos

Build base de producción: **278,82 kB iniciales**, 75,48 kB de transferencia estimada, ruta Kanban 99,17 kB. Con la validación compartida del correo en el mock, la medición final fue de 327,58 kB iniciales y 84,72 kB estimados. La parte de Reactive Forms necesaria para usar el mismo validador ahora se carga antes. El aumento permanece por debajo del umbral de advertencia de 500 kB. La comprobación final está en [validación](08-final-validation.md). La fuente local InterVariable pesa 352 240 bytes y declara `font-display: swap`.

## Datos sintéticos

Prueba A14 con Node 24.22.3, Arch Linux WSL 2 y procesador i5-12450HX, sin navegador. Se generaron tarjetas con descripción y criterios combinados de texto, responsable, prioridad y etiqueta. Después de 150 iteraciones de calentamiento se midieron siete lotes de 250 consultas por tamaño. Cada ejecución comprobó que el 10 % coincidía.

| Tarjetas | Mediana ms/consulta | Rango ms/consulta |
| ---: | ---: | ---: |
| 100 | 0,0961 | 0,0881–0,1229 |
| 500 | 0,4544 | 0,4525–0,4656 |
| 1000 | 0,9105 | 0,9008–0,9401 |

El microbenchmark mide filtrado y asignaciones temporales en JavaScript. El Kanban realiza una proyección reactiva y conserva claves estables al renderizar. Cada búsqueda normaliza texto y recorre las tarjetas visibles. El mock vuelve a agrupar y ordenar al consultar y no virtualiza columnas o tarjetas. Quedan por medir DOM, uso de memoria, interacción con 1000 tarjetas renderizadas y carga real de fuentes y red. Lighthouse no se midió. La cobertura de código se informa aparte en la validación final.
