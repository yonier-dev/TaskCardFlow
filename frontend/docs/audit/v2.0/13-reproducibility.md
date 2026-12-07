# Reproducibilidad

Arch Linux WSL 2, Node 24.22.3 y npm 12.2.3, Angular Core 22.3.2, CLI 22.3.0, TypeScript 6.0.3. El remoto publicó 0a13267 y la rama local coincidía. No había cambios preexistentes.

Se creó una copia desde git archive HEAD frontend dentro de frontend/.angular, se ejecutó npm ci --ignore-scripts --no-audit --no-fund y se instalaron 247 paquetes. El build y las 17 pruebas de base pasaron sin scripts de dependencias. Se copiaron únicamente los dos archivos de corrección/prueba a la copia instalada para repetir las comprobaciones. El build corregido pasó, las 19 pruebas en la copia pasaron y npm start -- --port 4210 respondió HTTP 200. Las instrucciones multiplataforma del README son coherentes en comandos comunes. No se verificó Windows o macOS nativo ni el npm declarado 11.21.3.
