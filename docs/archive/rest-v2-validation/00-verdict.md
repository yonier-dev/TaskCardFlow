# Dictamen técnico · TaskCardFlow REST V2.0

**NO APTO PARA IMPLEMENTACIÓN.** El catálogo permite diseñar la mayoría de los flujos actuales, pero aplicarlo literalmente rompe un gesto de arrastre existente y no evita que un administrador sobrescriba selectores guardados por otro. Quedan además pendientes la revocación concurrente, el tratamiento de credenciales incorrectas dentro de una sesión activa, WIP y las decisiones de alcance frente a V1.1.

| Recorte | Resultado |
| --- | --- |
| Fichas HTTP (38) | **21 compatibles**, **15 parcialmente compatibles**, **2 incompatibles** (EP-24 y EP-25). |
| Unidades que requieren servidor (46) | **26 cubiertas**, **18 parciales**, **2 incompatibles**, 0 sin referencia. |
| Cobertura documental efectiva | **26/46 = 56,52 %**, sin contar como completas las parciales. Existe referencia para 46/46, que es el 100 % de trazabilidad nominal. |
| Unidades locales o demo (23) | 20 locales y 3 de demostración o sin flujo de servidor. Las 69 unidades se revisaron. |
| Hallazgos únicos | **0 CRÍTICOS**, **9 ALTOS**, **5 MEDIOS**, **2 BAJOS**. Se cuenta cada causa una vez, aunque afecte varias fichas. |
| Cambios SQL estrictamente necesarios tal como se especifica V2.0 | Tabla de sesiones revocables y snapshot de nombre del actor. El segundo deja de ser necesario si se aprueba mostrar nombre actual. Separar rol de ejecución y migración y verificar privilegios efectivos. |

## Alcance y evidencia

Auditoría desde WSL Arch Linux en rama `yonier`, revisión `efbd21a739f9783fb5fc71cd7a03ba50dcdef3a7`. Se auditó el archivo adjunto real `Documento_de_especificacion_de_endpoints_v2.docx` (revisión documental 2.0, base HTTP /api/v1), SHA-256 `e883bb47b32ba2330087745b39d3b18a4f7866dfaaa4f42e308cb5610e883142`. Sus secciones y tablas se trataron como objeto de auditoría. Los once informes de evidencia ya estaban presentes y sin seguimiento antes de iniciar. Para V1.1 se usó la extracción del original previamente leído en la conversación; ese archivo ya no estaba en la carpeta de Descargas. No hubo acceso a los requisitos oficiales completos ni a fichas Jira que corroboren la obligatoriedad de operaciones reservadas.

Se cotejaron las 38 fichas, las 69 unidades y sus fuentes Angular, las 12 tablas, cinco scripts y el backend en código. Pasaron **19 pruebas Angular y una unitaria NestJS**, y comprobaciones Angular/NestJS sin emisión. El e2e inicializa el pool real y quedó fuera. PostgreSQL fue estático. No se verificaron estado de Supabase, Session Pooler efectivo, certificado remoto, roles desplegados o API de dominio.

## Decisiones previas a aprobación

- Acordar si WIP es una invariante estricta como expresa V1.1 o una regla de admisión que tolera sobreocupación ya existente. Confirmar cómo se restaura un tablero/lista sobreocupados.
- Aprobar los permisos de Angular como política de contrato y la trazabilidad oficial de siete operaciones reservadas, funciones de informe y filtrado omitidas, y la sustitución de borrado definitivo por retiro.
- Confirmar política de cambio de correo y contraseña, vida de sesión y reautenticación, semántica de foto y procedencia de nombres históricos. Resolver los conflictos de edición antes de habilitar polling.
- Conservar Angular, NestJS, PostgreSQL, pg, DatabaseService, Supabase Session Pooler y TLS verificado. No hace falta ORM, servicio adicional de imágenes o WebSocket para el alcance actual. El adaptador de Angular debe mantener acciones, borradores, filtros, foco y selección, e incorporar autenticación y reconciliación HTTP.

## Informes

- [Validación individual de endpoints](01-endpoint-validation.md)
- [Cobertura efectiva de las 69 unidades y contraste con V1.1](02-functional-coverage.md)
- [Compatibilidad SQL, arquitectura y migraciones](03-database-compatibility.md)
- [Seguridad, permisos y transacciones](04-security-and-business-rules.md)
- [Correcciones exactas para aprobación](05-required-corrections.md)
