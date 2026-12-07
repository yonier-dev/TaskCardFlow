# Arquitectura y calidad

Las rutas cargan pantallas bajo demanda. Guards separan sesión y acceso al tablero. Los mocks contienen señales y datos por entidad. Kanban deriva filtros y consume componentes separados para métricas, historial, miembros, tarjeta y actividad. CardsMock registra efectos de retiro de miembros y borrado de etiquetas con suscripciones ligadas al ciclo de vida.

H04 sigue abierto como deuda de mantenimiento: Kanban concentra formularios de lista, filtrado, navegación y gestos con puntero. Se revisaron captura, liberación, señales y cálculo del destino. No se reprodujo un defecto que justificara extraer estas responsabilidades durante la auditoría. Se recomienda separar las transiciones al adaptar hooks asíncronos para REST, preservando las pruebas del gesto.

La reproducción V2-01/V2-02 justificó el único cambio en código de aplicación. Se evitó modificar modelos o reglas provisionales. Los métodos síncronos de los mocks requieren estados de carga y reconfirmación de permisos al pasar a HTTP.
