# Preparación para KAN-33

| Flujo | Dependencia del frontend y DTO | Estados y errores que deberá manejar | Responsabilidad en NestJS y PostgreSQL |
| --- | --- | --- | --- |
| Registro y sesión | AuthMock ya es asíncrono para alta e inicio. Adaptar usuario de sesión, perfil y errores de validación | Pendiente, sesión expirada, 400/401 y conflicto de correo | Normalizar correo, validar, hashear, establecer sesión y limitar intentos. Definir estrategia de autenticación y revocación |
| Perfil y contraseña | Guardado de perfil síncrono, foto como Data URL solo en memoria | Carga de foto, cancelación, validación, 401, 409 y tamaño excesivo | Validar contenido, tamaño y autorización. Conservar ID, unicidad de correo y rotación de credencial |
| Tableros y miembros | Guards leen sesión y tableros síncronos. Separar DTO de resumen, detalle y rol | Inicialización, 403, 404, conflicto de membresía y revocación durante navegación | Confirmar permiso por operación y pertenencia. Crear tablero y membresía creadora de forma transaccional. Conservar creador |
| Listas y tarjetas | Los formularios esperan booleanos o un resultado inmediato. Traducir modelos de posición, WIP y asociaciones | Pendiente, reintento, conflicto, tablero o lista archivados | Validar alcance, ordenar bloqueos y actualizar tarjetas, posición, WIP y evento en una transacción. Reconstruir vista tras rechazo |
| Responsables y etiquetas | El mock valida pertenencia y unicidad. Separar DTO de usuario y membresía | Referencia ajena, retirada concurrente y edición simultánea | Validar por tablero y mantener unicidad. Depurar asociaciones junto con eliminación o retiro |
| Checklist y comentarios | Los eventos y progreso llegan de memoria. DTO de checklist, ítem y autor | Carga, conflicto, 403, 404 y posibles reintentos duplicados | Una lista de comprobación por tarjeta, autor desde sesión, validar contenido y aplicar integridad transaccional |
| Búsqueda e historial | Derivación local y almacén en memoria. Definir consultas y paginación cuando haga falta | Carga, vacío, error y permisos que cambien | Autorizar por tablero y rol. Registrar eventos en transacción, ordenar, preservar auditoría y limitar datos sensibles |

Decisiones del equipo antes de cerrar contratos: sesión y errores, matriz de MIEMBRO y visibilidad del historial, conteo y reducción WIP, semántica de la fecha y zona, prioridad frente al esquema y borrado de tarjetas frente a la FK `NO ACTION` de historial. Los guards del frontend quedan como navegación y UX. La autoridad de permisos, validación de relaciones y persistencia corresponde al servidor. No se definieron rutas API.

**Inspección de requisitos.** El README recoge RF-05, CU-16 y RN-05. El esquema respalda cardinalidad, WIP, posiciones, referencias e integridad del historial. Las guías marcan las decisiones provisionales sobre roles, WIP y fechas. La matriz distingue ambas fuentes.
