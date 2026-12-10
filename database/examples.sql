-- Ejecutar únicamente en una base aislada después de seed.sql. Todo ocurre en una transacción que termina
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

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000005', 'Elena Pérez', '20000000-0000-4000-8000-000000000003', 'TABLERO_CREADO', 'Se creó el tablero de ejemplo.');

-- 05. Consultar los tableros activos de Ana y su rol en cada uno.
SELECT t.id_tablero, t.nombre, m.rol
FROM miembros_tablero AS m
JOIN tableros AS t ON t.id_tablero = m.id_tablero
WHERE m.id_usuario = '10000000-0000-4000-8000-000000000001' AND NOT t.archivado
ORDER BY t.nombre, t.id_tablero;

-- 06. Agregar a Bruno como miembro del tablero de demostración. Camila es su ADMIN.
INSERT INTO miembros_tablero (id_usuario, id_tablero, rol)
VALUES ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'MIEMBRO');

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000003', 'Camila Ruiz', '20000000-0000-4000-8000-000000000002', 'MIEMBRO_AGREGADO', 'Se agregó a Bruno como miembro.');

-- 07. Crear una lista al final del tablero de desarrollo. Ana es su ADMIN.
-- El bloqueo del tablero serializa el cálculo de la siguiente posición.
SELECT id_tablero FROM tableros WHERE id_tablero = '20000000-0000-4000-8000-000000000001' FOR UPDATE;

INSERT INTO listas (id_lista, id_tablero, nombre, posicion)
SELECT '40000000-0000-4000-8000-000000000007'::uuid, '20000000-0000-4000-8000-000000000001'::uuid, 'Revisión', COALESCE(MAX(posicion) + 1, 0)
FROM listas
WHERE id_tablero = '20000000-0000-4000-8000-000000000001';

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', 'Ana Torres', '20000000-0000-4000-8000-000000000001', 'LISTA_CREADA', 'Se creó la lista Revisión.');

-- 08. Crear una tarjeta en Revisión. Esta lista de ejemplo no tiene límite WIP.
-- En NestJS, bloquear la lista y comprobar el WIP antes de insertar.
SELECT id_lista FROM listas WHERE id_lista = '40000000-0000-4000-8000-000000000007' FOR UPDATE;

INSERT INTO tarjetas (id_tarjeta, id_lista, id_tablero, titulo, posicion)
SELECT '50000000-0000-4000-8000-000000000007'::uuid, '40000000-0000-4000-8000-000000000007'::uuid, '20000000-0000-4000-8000-000000000001'::uuid, 'Revisar el guion técnico', COALESCE(MAX(posicion_ocupada) + 1, 0)
FROM tarjetas
WHERE id_lista = '40000000-0000-4000-8000-000000000007';

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', 'Ana Torres', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'TARJETA_CREADA', 'Se creó la tarjeta en Revisión.');

-- 09. Consultar listas y tarjetas activas. LEFT JOIN incluye las listas vacías.
SELECT l.nombre AS lista, t.id_tarjeta, t.titulo, t.posicion
FROM listas AS l
LEFT JOIN tarjetas AS t ON t.id_lista = l.id_lista AND NOT t.archivada AND t.eliminada_en IS NULL
WHERE l.id_tablero = '20000000-0000-4000-8000-000000000001' AND NOT l.archivada
ORDER BY l.posicion, t.posicion;

-- 10. Editar la tarjeta recién creada y actualizar su marca de modificación.
UPDATE tarjetas
SET descripcion = 'Confirmar el recorrido y los datos de la presentación.',
    prioridad = 'ALTA', fecha_vencimiento = CURRENT_DATE + 2,
    fecha_actualizacion = CURRENT_TIMESTAMP
WHERE id_tarjeta = '50000000-0000-4000-8000-000000000007';

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', 'Ana Torres', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'TARJETA_EDITADA', 'Se actualizó la descripción.');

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
LEFT JOIN tarjetas AS t ON t.id_lista = l.id_lista AND NOT t.archivada AND t.eliminada_en IS NULL
WHERE l.id_lista = '40000000-0000-4000-8000-000000000002'
GROUP BY l.id_lista, l.limite_wip;

WITH movida AS (
UPDATE tarjetas
SET id_lista = '40000000-0000-4000-8000-000000000002',
    posicion = (
        SELECT COALESCE(MAX(posicion_ocupada) + 1, 0)
        FROM tarjetas
        WHERE id_lista = '40000000-0000-4000-8000-000000000002'
    ),
    fecha_actualizacion = CURRENT_TIMESTAMP
WHERE id_tarjeta = '50000000-0000-4000-8000-000000000007' AND id_lista = '40000000-0000-4000-8000-000000000007'
  AND NOT archivada AND eliminada_en IS NULL
  AND EXISTS (
      SELECT 1 FROM listas d JOIN tableros b ON b.id_tablero = d.id_tablero
      WHERE d.id_lista = '40000000-0000-4000-8000-000000000002'
        AND NOT d.archivada AND NOT b.archivado
        AND (d.limite_wip IS NULL OR d.limite_wip > (
            SELECT count(*) FROM tarjetas t WHERE t.id_lista = d.id_lista
              AND NOT t.archivada AND t.eliminada_en IS NULL
        ))
  )
RETURNING id_tarjeta, id_tablero
)

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, id_tarjeta, accion, detalle)
SELECT '10000000-0000-4000-8000-000000000001'::uuid, 'Ana Torres', id_tablero, id_tarjeta,
       'TARJETA_MOVIDA', 'De Revisión a En progreso.' FROM movida;

-- 12. Asignar a Bruno por su membresía en el mismo tablero de la tarjeta.
INSERT INTO asignaciones (id_miembro, id_tarjeta, id_tablero)
VALUES ('30000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000001');

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', 'Ana Torres', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'RESPONSABLE_ASIGNADO', 'Se asignó a Bruno.');

-- 13. Crear una etiqueta en el tablero de la tarjeta y asociarla.
INSERT INTO etiquetas (id_etiqueta, id_tablero, nombre, color)
VALUES ('60000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000001', 'Revisión técnica', '#0F766E');

INSERT INTO tarjetas_etiquetas (id_tarjeta, id_etiqueta, id_tablero)
VALUES ('50000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000001');

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', 'Ana Torres', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'ETIQUETA_ASOCIADA', 'Se asoció Revisión técnica.');

-- 14. Crear el único checklist de la tarjeta y agregar su primer ítem.
INSERT INTO checklists (id_checklist, id_tarjeta, nombre)
VALUES ('80000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000007', 'Preparación técnica');

INSERT INTO items_checklist (id_item, id_checklist, descripcion, posicion)
VALUES ('90000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000003', 'Revisar los datos ficticios de la demo', 0);

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', 'Ana Torres', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'CHECKLIST_CREADO', 'Se agregó el checklist y un ítem.');

-- 15. Completar el ítem.
UPDATE items_checklist
SET completado = TRUE
WHERE id_item = '90000000-0000-4000-8000-000000000004';

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000001', 'Ana Torres', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'ITEM_COMPLETADO', 'Se revisaron los datos ficticios.');

-- 16. Agregar un comentario. Bruno tiene rol MIEMBRO en este tablero.
INSERT INTO comentarios (id_tarjeta, id_usuario, contenido)
VALUES ('50000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002', 'Confirmé que el recorrido funciona con los datos de prueba.');

INSERT INTO historial (id_usuario, actor_nombre, id_tablero, id_tarjeta, accion, detalle)
VALUES ('10000000-0000-4000-8000-000000000002', 'Bruno Díaz', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'COMENTARIO_PUBLICADO', 'Bruno publicó un comentario.');

-- 17. Consultar el historial. Una acción general puede carecer de tarjeta.
SELECT h.fecha_hora, h.actor_nombre AS actor, t.titulo AS tarjeta, h.accion, h.detalle
FROM historial AS h
LEFT JOIN tarjetas AS t ON t.id_tarjeta = h.id_tarjeta
WHERE h.id_tablero = '20000000-0000-4000-8000-000000000001'
ORDER BY h.fecha_hora DESC, h.id_historial DESC;

-- Consultar integrantes del tablero, sin exponer credenciales.
SELECT m.id_miembro, u.nombre, m.rol FROM miembros_tablero m JOIN usuarios u USING (id_usuario)
WHERE m.id_tablero = '20000000-0000-4000-8000-000000000001' ORDER BY u.nombre, m.id_miembro;

-- Reordenar, restaurar y retirar. El ejemplo ya tiene bloqueada En progreso.
SET CONSTRAINTS uq_tarjetas_lista_posicion DEFERRED;
UPDATE tarjetas SET posicion = 1 - posicion
WHERE id_lista = '40000000-0000-4000-8000-000000000002' AND posicion IN (0, 1);
SET CONSTRAINTS uq_tarjetas_lista_posicion IMMEDIATE;
UPDATE tarjetas SET archivada = TRUE WHERE id_tarjeta = '50000000-0000-4000-8000-000000000007';
UPDATE tarjetas SET archivada = FALSE WHERE id_tarjeta = '50000000-0000-4000-8000-000000000007';
UPDATE tarjetas SET eliminada_en = CURRENT_TIMESTAMP WHERE id_tarjeta = '50000000-0000-4000-8000-000000000007';
INSERT INTO historial (id_usuario, actor_nombre, id_tablero,id_tarjeta,accion,detalle)
VALUES ('10000000-0000-4000-8000-000000000001', 'Ana Torres', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'TARJETA_RETIRADA', 'Retiro lógico.');
SELECT id_tarjeta, accion FROM historial WHERE id_tarjeta = '50000000-0000-4000-8000-000000000007';

-- Búsqueda y criterios combinados. La API parametriza y autoriza el tablero.
SELECT t.id_tarjeta, t.titulo FROM tarjetas t JOIN listas l USING (id_lista, id_tablero)
JOIN tableros b USING (id_tablero)
WHERE t.id_tablero = '20000000-0000-4000-8000-000000000001' AND NOT b.archivado AND NOT l.archivada
  AND NOT t.archivada AND t.eliminada_en IS NULL
  AND (t.titulo ILIKE '%integrar%' OR t.descripcion ILIKE '%integrar%')
  AND t.prioridad IN ('BAJA','MEDIA','ALTA')
  AND (t.fecha_vencimiento IS NULL OR t.fecha_vencimiento >= CURRENT_DATE)
  AND EXISTS (SELECT 1 FROM asignaciones a WHERE a.id_tarjeta = t.id_tarjeta
              AND a.id_miembro = '30000000-0000-4000-8000-000000000002')
  AND EXISTS (SELECT 1 FROM tarjetas_etiquetas e WHERE e.id_tarjeta = t.id_tarjeta
              AND e.id_etiqueta = '60000000-0000-4000-8000-000000000001');

-- Archivo y restauración de una lista sin entradas nuevas entre las dos operaciones.
UPDATE listas SET archivada = TRUE WHERE id_lista = '40000000-0000-4000-8000-000000000007';
UPDATE listas SET archivada = FALSE WHERE id_lista = '40000000-0000-4000-8000-000000000007';

-- Métricas completas del tablero, independientes de la vista filtrada.
SELECT l.id_lista, l.nombre, l.categoria, count(t.id_tarjeta) AS total
FROM listas l JOIN tableros b USING (id_tablero)
LEFT JOIN tarjetas t ON t.id_lista = l.id_lista AND NOT t.archivada AND t.eliminada_en IS NULL
WHERE l.id_tablero = '20000000-0000-4000-8000-000000000001' AND NOT b.archivado AND NOT l.archivada
GROUP BY l.id_lista ORDER BY l.posicion;

SELECT count(t.id_tarjeta) AS total,
       count(t.id_tarjeta) FILTER (WHERE l.categoria='DONE') AS completadas,
       count(t.id_tarjeta) FILTER (WHERE l.categoria='IN_PROGRESS') AS en_curso,
       count(t.id_tarjeta) FILTER (WHERE l.categoria IS NULL) AS sin_clasificar
FROM tarjetas t JOIN listas l USING (id_lista,id_tablero)
JOIN tableros b USING (id_tablero)
WHERE t.id_tablero='20000000-0000-4000-8000-000000000001'
  AND NOT b.archivado AND NOT l.archivada AND NOT t.archivada AND t.eliminada_en IS NULL;

ROLLBACK;
