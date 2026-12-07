# Reproducibilidad

| Componente | Versión verificada |
| --- | --- |
| Sistema | Linux en WSL 2 |
| Node.js | 24.22.3 |
| npm | 12.2.3 |
| Angular Core / CLI | 22.3.2 / 22.3.0 |
| TypeScript | 6.0.3 |

V1.0 verificó resolución de dependencias con una copia del manifiesto y el lock en modo `npm ci --dry-run --ignore-scripts`. V2.0 hizo una instalación limpia en una copia aislada de `frontend` a partir de `git archive`, sin intervenir en las dependencias de la carpeta de trabajo:

```text
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node tests/audit/run.mjs --coverage
npm start -- --port 4210
```

Se instalaron 247 paquetes, el build pasó y la suite inicial obtuvo 17 pruebas aprobadas. Después de aplicar la corrección de autenticación en la copia aislada, se recompiló, las 19 pruebas pasaron y el servidor aislado respondió HTTP 200. Los scripts de dependencias permanecieron desactivados en esa comprobación.

La [instalación multiplataforma](../technical/installation.md) explica los comandos de uso habitual. La ejecución registrada no cubre Windows ni macOS nativos. El manifiesto declara npm 11.21.3 y la comparación con esa versión sigue en [H03](findings.md) y [P01](../integration/pending-decisions.md#validaciones-pendientes).
