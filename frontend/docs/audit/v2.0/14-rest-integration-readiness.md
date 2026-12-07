# Preparación para REST

Tomar como base la [matriz V1.0](../07-api-readiness.md) y abordar en este orden:

1. Sesión, DTO de identidad y política de autenticación. Los guards deben esperar inicialización y gestionar expiración. Invalidar peticiones obsoletas, distinguir credenciales incorrectas de errores de red y cancelar al abandonar un flujo.
2. Tableros y membresías. El servidor autoriza cada operación y verifica acceso por tablero. Tratar 403/404 y actualizar vista tras revocación. Resolver roles definitivos de historial y métricas.
3. Listas, tarjetas y selectores. Adaptar resultados booleanos a estados pendiente, éxito y error. Definir validación, orden de bloqueos y WIP concurrente en transacción. Resolver fecha y zona horaria, prioridad y soft-delete/historial conforme a PostgreSQL.
4. Etiquetas, checklist y comentarios. Validar relaciones por tablero, autor y límites. Evitar aplicar dos veces una operación al reintentar.
5. Búsqueda, historial y métricas. Definir paginación y orden. Mantener métricas generales ajenas a los filtros. No emitir Completadas y En curso hasta acordar el modelo de estados.

El frontend puede iniciar la integración. Autorización, consistencia, persistencia y credenciales reales serán responsabilidad del backend. No se definieron endpoints. KAN-34 requiere completar la matriz visual y KAN-35 requiere pruebas de entrega contra el backend y plataformas objetivo.
