-- Ejecutar después de seed.sql. Todo ocurre en una transacción que termina
-- con ROLLBACK para repetir los ejemplos sin alterar los datos de demostración.
-- Las mutaciones usan actores y tableros conocidos de estos datos ficticios.
BEGIN;

-- 01. Registrar un usuario.
-- En la aplicación, NestJS entrega un hash válido. Este usuario de ejemplo no inicia sesión.
INSERT INTO usuarios (id_usuario, nombre, correo, password_hash)
VALUES ('10000000-0000-4000-8000-000000000005', 'Elena Pérez', lower(btrim('Elena@taskcardflow.example')),
        '!CUENTA_DEMO_SIN_ACCESO!');

-- 02. Consultar usuarios. Proyectar solamente los datos que se mostrarán.
SELECT id_usuario, nombre, correo, fecha_registro, foto_perfil
FROM usuarios
ORDER BY nombre, id_usuario;

-- 03. Buscar un usuario por correo sin distinguir mayúsculas.
SELECT id_usuario, nombre, correo
FROM usuarios
WHERE lower(correo) = lower(btrim('ANA@taskcardflow.example'));

-- 04. Crear un tablero y su membresía ADMIN en la misma transacción.
INSERT INTO tableros (id_tablero, id_creador, nombre)
VALUES ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005', 'Tablero de ejemplo');

INSERT INTO miembros_tablero (id_usuario, id_tablero, rol)
VALUES ('10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000003', 'ADMIN');

INSERT INTO historial (id_usuario, id_tablero, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000003', 'TABLERO_CREADO', 'Se creó el tablero de ejemplo.');

-- 05. Consultar los tableros activos de Ana y su rol en cada uno.
SELECT t.id_tablero, t.nombre, m.rol
FROM miembros_tablero AS m
JOIN tableros AS t ON t.id_tablero = m.id_tablero
WHERE m.id_usuario = '10000000-0000-4000-8000-000000000001' AND NOT t.archivado
ORDER BY t.nombre, t.id_tablero;

-- 06. Agregar a Bruno como miembro del tablero de demostración. Camila es su ADMIN.
INSERT INTO miembros_tablero (id_usuario, id_tablero, rol)
VALUES ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'MIEMBRO');

INSERT INTO historial (id_usuario, id_tablero, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', 'MIEMBRO_AGREGADO', 'Se agregó a Bruno como miembro.');

-- 07. Crear una lista al final del tablero de desarrollo. Ana es su ADMIN.
-- El bloqueo del tablero serializa el cálculo de la siguiente posición.
SELECT id_tablero FROM tableros WHERE id_tablero = '20000000-0000-4000-8000-000000000001' FOR UPDATE;

INSERT INTO listas (id_lista, id_tablero, nombre, posicion)
SELECT '40000000-0000-4000-8000-000000000007'::uuid, '20000000-0000-4000-8000-000000000001'::uuid, 'Revisión', COALESCE(MAX(posicion) + 1, 0)
FROM listas
WHERE id_tablero = '20000000-0000-4000-8000-000000000001';

INSERT INTO historial (id_usuario, id_tablero, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'LISTA_CREADA', 'Se creó la lista Revisión.');

-- 08. Crear una tarjeta en Revisión. Esta lista de ejemplo no tiene límite WIP.
-- En NestJS, bloquear la lista y comprobar el WIP antes de insertar.
SELECT id_lista FROM listas WHERE id_lista = '40000000-0000-4000-8000-000000000007' FOR UPDATE;

INSERT INTO tarjetas (id_tarjeta, id_lista, titulo, posicion)
SELECT '50000000-0000-4000-8000-000000000007'::uuid, '40000000-0000-4000-8000-000000000007'::uuid, 'Revisar el guion técnico', COALESCE(MAX(posicion) + 1, 0)
FROM tarjetas
WHERE id_lista = '40000000-0000-4000-8000-000000000007';

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'TARJETA_CREADA', 'Se creó la tarjeta en Revisión.');

-- 09. Consultar listas y tarjetas activas. LEFT JOIN incluye las listas vacías.
SELECT l.nombre AS lista, t.id_tarjeta, t.titulo, t.posicion
FROM listas AS l
LEFT JOIN tarjetas AS t ON t.id_lista = l.id_lista AND NOT t.archivada
WHERE l.id_tablero = '20000000-0000-4000-8000-000000000001' AND NOT l.archivada
ORDER BY l.posicion, t.posicion;

-- 10. Editar la tarjeta recién creada y actualizar su marca de modificación.
UPDATE tarjetas
SET descripcion = 'Confirmar el recorrido y los datos de la presentación.',
    fecha_actualizacion = CURRENT_TIMESTAMP
WHERE id_tarjeta = '50000000-0000-4000-8000-000000000007';

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'TARJETA_EDITADA', 'Se actualizó la descripción.');

-- 11. Mover la tarjeta de Revisión a En progreso, dentro del tablero de desarrollo.
-- Bloquear ambas listas en orden fijo. En la carga inicial En progreso tiene
-- una tarjeta activa y un límite de tres. En producción, rechazar el movimiento
-- si el conteo mostrado alcanza el límite y validar permisos, origen y destino.
SELECT id_lista
FROM listas
WHERE id_lista IN ('40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000007')
ORDER BY id_lista
FOR UPDATE;

SELECT l.limite_wip, COUNT(t.id_tarjeta) AS tarjetas_activas
FROM listas AS l
LEFT JOIN tarjetas AS t ON t.id_lista = l.id_lista AND NOT t.archivada
WHERE l.id_lista = '40000000-0000-4000-8000-000000000002'
GROUP BY l.id_lista, l.limite_wip;

UPDATE tarjetas
SET id_lista = '40000000-0000-4000-8000-000000000002',
    posicion = (
        SELECT COALESCE(MAX(posicion) + 1, 0)
        FROM tarjetas
        WHERE id_lista = '40000000-0000-4000-8000-000000000002'
    ),
    fecha_actualizacion = CURRENT_TIMESTAMP
WHERE id_tarjeta = '50000000-0000-4000-8000-000000000007' AND id_lista = '40000000-0000-4000-8000-000000000007';

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'TARJETA_MOVIDA', 'De Revisión a En progreso.');

-- 12. Asignar a Bruno por su membresía en el mismo tablero de la tarjeta.
INSERT INTO asignaciones (id_miembro, id_tarjeta)
VALUES ('30000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000007');

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'RESPONSABLE_ASIGNADO', 'Se asignó a Bruno.');

-- 13. Crear una etiqueta en el tablero de la tarjeta y asociarla.
INSERT INTO etiquetas (id_etiqueta, id_tablero, nombre, color)
VALUES ('60000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000001', 'Revisión técnica', '#0F766E');

INSERT INTO tarjetas_etiquetas (id_tarjeta, id_etiqueta)
VALUES ('50000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000004');

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'ETIQUETA_ASOCIADA', 'Se asoció Revisión técnica.');

-- 14. Crear el único checklist de la tarjeta y agregar su primer ítem.
INSERT INTO checklists (id_checklist, id_tarjeta, nombre)
VALUES ('80000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000007', 'Preparación técnica');

INSERT INTO items_checklist (id_item, id_checklist, descripcion)
VALUES ('90000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000003', 'Revisar los datos ficticios de la demo');

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'CHECKLIST_CREADO', 'Se agregó el checklist y un ítem.');

-- 15. Completar el ítem.
UPDATE items_checklist
SET completado = TRUE
WHERE id_item = '90000000-0000-4000-8000-000000000004';

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'ITEM_COMPLETADO', 'Se revisaron los datos ficticios.');

-- 16. Agregar un comentario. Bruno tiene rol MIEMBRO en este tablero.
INSERT INTO comentarios (id_tarjeta, id_usuario, contenido)
VALUES ('50000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002', 'Confirmé que el recorrido funciona con los datos de prueba.');

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'COMENTARIO_PUBLICADO', 'Bruno publicó un comentario.');

-- 17. Consultar el historial. Una acción general puede carecer de tarjeta.
SELECT h.fecha_hora, u.nombre AS actor, t.titulo AS tarjeta, h.accion, h.detalle
FROM historial AS h
JOIN usuarios AS u ON u.id_usuario = h.id_usuario
LEFT JOIN tarjetas AS t ON t.id_tarjeta = h.id_tarjeta
WHERE h.id_tablero = '20000000-0000-4000-8000-000000000001'
ORDER BY h.fecha_hora DESC, h.id_historial DESC;

-- 18. Archivar la tarjeta y conservar sus asociaciones e historial.
UPDATE tarjetas
SET archivada = TRUE, fecha_actualizacion = CURRENT_TIMESTAMP
WHERE id_tarjeta = '50000000-0000-4000-8000-000000000007';

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'TARJETA_ARCHIVADA', 'Se archivó la tarjeta.');

-- Ejemplo adicional de DELETE: retirar la asignación activa y registrar el cambio.
-- Se usa una tarjeta activa de la carga inicial, que conserva sus demás datos.
DELETE FROM asignaciones
WHERE id_miembro = '30000000-0000-4000-8000-000000000002' AND id_tarjeta = '50000000-0000-4000-8000-000000000003';

INSERT INTO historial (id_usuario, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000003', 'RESPONSABLE_RETIRADO', 'Se retiró la asignación de Bruno.');

ROLLBACK;
