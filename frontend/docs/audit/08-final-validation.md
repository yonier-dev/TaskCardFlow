# Validación final

## Reproducción

Con dependencias instaladas y Node compatible, desde el repositorio:

```sh
cd frontend
node tests/audit/run.mjs --coverage
npm run build
npm audit --json
git diff --check
npm start
```

El ejecutor usa Node Test y esbuild ya resuelto por Angular. Transforma TypeScript en memoria con mapas de origen y carga los módulos individualmente. La resolución en seco de npm se hizo con copias de manifest y lock, usando `npm ci --dry-run --ignore-scripts --no-audit --no-fund`. El servidor existente respondió HTTP 200 desde WSL.

Para reproducir el navegador, abrir localhost:4200 y crear cuentas ficticias. Repetir B03–B06 de la [matriz](02-functional-test-matrix.md). Abrir los estados de la [lista responsive](05-responsive-accessibility.md) y comprobar el ancho de documento, viewport y límites de cada diálogo. En el recorrido en navegador no aparecieron avisos o errores en el registro observado. El build final concluyó en 3,777 s, 327,58 kB iniciales y 84,72 kB estimados, sin avisos de presupuesto.

## Resultados y límites

- **29 casos de matriz:** 24 ejecutados, 24 aprobados, 0 fallidos al finalizar, 1 bloqueado y 4 no ejecutados. Node informa 16 pruebas aprobadas, incluido el caso contenedor.
- Los defectos reproducidos se registran en la [matriz de hallazgos](03-findings.md). La validación en servicio y el contraste de campo se corrigieron. Quedan dos observaciones bajas.
- Pendientes de evidencia: instalación nativa limpia, carga de fotos y confirmación de contraseña en navegador, Escape durante un arrastre y entrada táctil, zoom, lector de pantalla, recorrido exhaustivo de foco, cobertura de interfaz y Lighthouse. El rendimiento de DOM a gran escala queda fuera del microbenchmark.
- El diseño 19 de Figma corresponde a métricas, pendiente de asignación. KAN-33, KAN-34 y KAN-35 conservan su estado pendiente.

## Cobertura medida

Node/V8 con mapas de origen, limitada a los 12 archivos de aplicación cargados por la suite. No incluye plantillas ni componentes de interfaz no cargados.

| Archivo | Líneas | Ramas | Funciones |
| --- | ---: | ---: | ---: |
| card-search.ts | 81,08 % | 84,21 % | 85,71 % |
| auth.mock.ts | 97,89 % | 95,83 % | 100 % |
| boards.mock.ts | 90,17 % | 73,33 % | 96,77 % |
| card-activity.mock.ts | 87,50 % | 75,51 % | 88,00 % |
| cards.mock.ts | 99,63 % | 81,76 % | 96,36 % |
| history.mock.ts | 94,12 % | 75,00 % | 100 % |
| labels.mock.ts | 81,03 % | 68,75 % | 90,91 % |
| lists.mock.ts | 98,97 % | 89,80 % | 100 % |
| Modelos cargados: board-list, board, card-collaboration y card | 100 % | 100 % | 100 % |
| **Agregado de los módulos cargados** | **94,44 %** | **81,94 %** | **95,35 %** |

## Git

Base limpia en `1bd771f`, igual a `origin/yonier`. Cambios locales limitados al README, tres archivos de frontend, tres archivos de pruebas y ocho documentos de auditoría. Backend, scripts SQL, manifest y lock conservan su estado. Sin commit ni push.
