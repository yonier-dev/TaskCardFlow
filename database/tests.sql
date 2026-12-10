-- Ejecutar únicamente en una base aislada con schema.sql y seed.sql.
-- psql -X -v ON_ERROR_STOP=1 -f database/tests.sql
BEGIN;

CREATE FUNCTION pg_temp.esperar_error(sql text, estado text, nombre text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE codigo text; restriccion text;
BEGIN
    BEGIN
        EXECUTE sql;
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS codigo = RETURNED_SQLSTATE, restriccion = CONSTRAINT_NAME;
        IF codigo = estado AND restriccion = nombre THEN
            RAISE NOTICE 'Aprobada: % (%)', nombre, estado;
            RETURN;
        END IF;
        RAISE EXCEPTION 'Esperado %/%, recibido %/%', estado, nombre, codigo, restriccion;
    END;
    RAISE EXCEPTION 'Se aceptó una operación que debía fallar: %', nombre;
END;
$$;

SELECT pg_temp.esperar_error(
    $$INSERT INTO usuarios(nombre,correo,password_hash) VALUES ('Prueba','ANA@taskcardflow.example','!TEST!')$$,
    '23505', 'uq_usuarios_correo');
SELECT pg_temp.esperar_error(
    $$INSERT INTO usuarios(nombre,correo,password_hash) VALUES (E' \t','v2@example.test','!TEST!')$$,
    '23514', 'usuarios_nombre_check');
SELECT pg_temp.esperar_error(
    $$UPDATE miembros_tablero SET rol='INVALIDO' WHERE id_miembro='30000000-0000-4000-8000-000000000002'$$,
    '23514', 'miembros_tablero_rol_check');
SELECT pg_temp.esperar_error(
    $$INSERT INTO miembros_tablero(id_usuario,id_tablero,rol)
      SELECT id_usuario,id_tablero,'OBSERVADOR' FROM miembros_tablero WHERE id_miembro='30000000-0000-4000-8000-000000000002'$$,
    '23505', 'uq_miembros_tablero_usuario_tablero');
SET CONSTRAINTS fk_tableros_creador_admin IMMEDIATE;
SELECT pg_temp.esperar_error(
    $$UPDATE miembros_tablero SET rol='MIEMBRO' WHERE id_miembro='30000000-0000-4000-8000-000000000001'$$,
    '23503', 'fk_tableros_creador_admin');
SELECT pg_temp.esperar_error(
    $$DELETE FROM miembros_tablero WHERE id_miembro='30000000-0000-4000-8000-000000000001'$$,
    '23503', 'fk_tableros_creador_admin');
SELECT pg_temp.esperar_error(
    $$UPDATE tarjetas SET prioridad='OTRA' WHERE id_tarjeta='50000000-0000-4000-8000-000000000001'$$,
    '23514', 'tarjetas_prioridad_check');
SELECT pg_temp.esperar_error(
    $$UPDATE listas SET categoria='OTRA' WHERE id_lista='40000000-0000-4000-8000-000000000001'$$,
    '23514', 'listas_categoria_check');
SELECT pg_temp.esperar_error(
    $$UPDATE listas SET limite_wip=0 WHERE id_lista='40000000-0000-4000-8000-000000000001'$$,
    '23514', 'listas_limite_wip_check');
SELECT pg_temp.esperar_error(
    $$UPDATE tarjetas SET posicion=-1 WHERE id_tarjeta='50000000-0000-4000-8000-000000000001'$$,
    '23514', 'tarjetas_posicion_check');
SELECT pg_temp.esperar_error(
    $$UPDATE items_checklist SET posicion=0 WHERE id_item='90000000-0000-4000-8000-000000000002'$$,
    '23505', 'uq_items_checklist_posicion');
SELECT pg_temp.esperar_error(
    $$INSERT INTO checklists(id_tarjeta,nombre) VALUES ('50000000-0000-4000-8000-000000000003','Duplicado')$$,
    '23505', 'checklists_id_tarjeta_key');
SELECT pg_temp.esperar_error(
    $$INSERT INTO asignaciones(id_miembro,id_tarjeta,id_tablero) VALUES
    ('30000000-0000-4000-8000-000000000006','50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001')$$,
    '23503', 'fk_asignaciones_miembro');
SELECT pg_temp.esperar_error(
    $$INSERT INTO tarjetas_etiquetas(id_tarjeta,id_etiqueta,id_tablero) VALUES
    ('50000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001')$$,
    '23503', 'fk_tarjetas_etiquetas_etiqueta');
SELECT pg_temp.esperar_error(
    $$INSERT INTO historial(id_usuario,id_tablero,id_tarjeta,accion,detalle,actor_nombre) VALUES
    ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001','TEST','Inconsistente','Ana Torres')$$,
    '23503', 'fk_historial_tarjeta_tablero');
SELECT pg_temp.esperar_error(
    $$UPDATE tarjetas SET id_lista='40000000-0000-4000-8000-000000000004'
      WHERE id_tarjeta='50000000-0000-4000-8000-000000000001'$$,
    '23503', 'fk_tarjetas_lista_tablero');

-- Posiciones intercambiables y reutilización de posición de retiro.
SET CONSTRAINTS uq_tarjetas_lista_posicion DEFERRED;
UPDATE tarjetas SET posicion=1-posicion
WHERE id_lista='40000000-0000-4000-8000-000000000001';
SET CONSTRAINTS uq_tarjetas_lista_posicion IMMEDIATE;
INSERT INTO tarjetas(id_lista,id_tablero,titulo,posicion)
VALUES ('40000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000002','Posición reutilizada',0);

-- El retiro conserva relaciones. El archivo reversible no modifica el retiro.
UPDATE tarjetas SET archivada=TRUE WHERE id_tarjeta='50000000-0000-4000-8000-000000000003';
UPDATE tarjetas SET archivada=FALSE WHERE id_tarjeta='50000000-0000-4000-8000-000000000003';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM tarjetas t
                   JOIN tarjetas_etiquetas e USING (id_tarjeta)
                   JOIN asignaciones a USING (id_tarjeta)
                   JOIN historial h USING (id_tarjeta)
                   WHERE t.id_tarjeta='50000000-0000-4000-8000-000000000005'
                     AND t.eliminada_en IS NOT NULL AND t.posicion_ocupada IS NULL)
       OR NOT EXISTS (SELECT 1 FROM tarjetas WHERE id_tarjeta='50000000-0000-4000-8000-000000000003'
                      AND NOT archivada AND eliminada_en IS NULL) THEN
        RAISE EXCEPTION 'Falló la conservación de relaciones o restauración';
    END IF;
END;
$$;

DELETE FROM miembros_tablero WHERE id_miembro='30000000-0000-4000-8000-000000000002';
DELETE FROM etiquetas WHERE id_etiqueta='60000000-0000-4000-8000-000000000001';
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM asignaciones WHERE id_miembro='30000000-0000-4000-8000-000000000002')
       OR EXISTS (SELECT 1 FROM tarjetas_etiquetas WHERE id_etiqueta='60000000-0000-4000-8000-000000000001')
       OR NOT EXISTS (SELECT 1 FROM comentarios WHERE id_usuario='10000000-0000-4000-8000-000000000002') THEN
        RAISE EXCEPTION 'Falló la limpieza de asociaciones o la conservación de comentarios';
    END IF;
END;
$$;
-- M01: rechazo de intervalos inválidos y usuarios inexistentes.
SELECT pg_temp.esperar_error(
    $$INSERT INTO sesiones(id_usuario,creada_en,expira_en)
      VALUES ('10000000-0000-4000-8000-000000000001',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)$$,
    '23514', 'ck_sesiones_expiracion');
SELECT pg_temp.esperar_error(
    $$INSERT INTO sesiones(id_usuario,creada_en,expira_en,revocada_en)
      VALUES ('10000000-0000-4000-8000-000000000001',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP + interval '1 hour',CURRENT_TIMESTAMP - interval '1 second')$$,
    '23514', 'ck_sesiones_revocacion');
SELECT pg_temp.esperar_error(
    $$INSERT INTO sesiones(id_usuario,creada_en,expira_en)
      VALUES ('10000000-0000-4000-8000-000000000099',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP + interval '1 hour')$$,
    '23503', 'fk_sesiones_usuario');

SET LOCAL ROLE taskcardflow_app;
DO $$
DECLARE sid UUID;
BEGIN
    INSERT INTO public.sesiones(id_usuario,creada_en,expira_en)
    VALUES ('10000000-0000-4000-8000-000000000001',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP + interval '1 hour')
    RETURNING id_sesion INTO sid;
    IF sid IS NULL OR NOT EXISTS (
        SELECT FROM public.sesiones WHERE id_sesion=sid AND expira_en>CURRENT_TIMESTAMP AND revocada_en IS NULL
    ) THEN
        RAISE EXCEPTION 'La sesión vigente no es visible';
    END IF;

    UPDATE public.sesiones SET revocada_en=CURRENT_TIMESTAMP WHERE id_sesion=sid;
    IF NOT EXISTS (SELECT FROM public.sesiones WHERE id_sesion=sid AND revocada_en=CURRENT_TIMESTAMP) THEN
        RAISE EXCEPTION 'No se persistió la revocación';
    END IF;

    INSERT INTO public.sesiones(id_usuario,creada_en,expira_en)
    VALUES ('10000000-0000-4000-8000-000000000001',CURRENT_TIMESTAMP - interval '2 hours',
            CURRENT_TIMESTAMP - interval '1 hour')
    RETURNING id_sesion INTO sid;
    IF NOT EXISTS (SELECT FROM public.sesiones WHERE id_sesion=sid AND expira_en<CURRENT_TIMESTAMP) THEN
        RAISE EXCEPTION 'No se pudo representar una sesión expirada';
    END IF;

    IF has_table_privilege('public.sesiones','DELETE,TRUNCATE,REFERENCES,TRIGGER')
       OR has_table_privilege('public.historial','UPDATE,DELETE,TRUNCATE')
       OR has_any_column_privilege('public.historial','UPDATE') THEN
        RAISE EXCEPTION 'El rol de ejecución tiene privilegios fuera del contrato';
    END IF;
END;
$$;
RESET ROLE;

-- M02: NOT VALID conserva legado, pero comprueba cada evento nuevo.
SELECT pg_temp.esperar_error(
    $$INSERT INTO historial(id_usuario,id_tablero,accion,detalle) VALUES
      ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','TEST','Sin actor')$$,
    '23514', 'ck_historial_actor_nombre');
SELECT pg_temp.esperar_error(
    $$INSERT INTO historial(id_usuario,id_tablero,accion,detalle,actor_nombre) VALUES
      ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','TEST','Actor blanco',E' \t')$$,
    '23514', 'ck_historial_actor_nombre');

SET LOCAL ROLE taskcardflow_app;
INSERT INTO public.historial(id_historial,id_usuario,id_tablero,accion,detalle,actor_nombre) VALUES
    ('a0000000-0000-4000-8000-000000000099','10000000-0000-4000-8000-000000000001',
     '20000000-0000-4000-8000-000000000001','TEST','Snapshot de prueba','Ana Torres');
RESET ROLE;

UPDATE usuarios SET nombre='Nombre posterior'
WHERE id_usuario='10000000-0000-4000-8000-000000000001';
UPDATE tarjetas SET fecha_actualizacion='-infinity'
WHERE id_tarjeta='50000000-0000-4000-8000-000000000001';
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM historial WHERE id_historial='a0000000-0000-4000-8000-000000000099'
                   AND actor_nombre='Ana Torres') THEN
        RAISE EXCEPTION 'El snapshot no preservó el nombre anterior';
    END IF;
    IF NOT EXISTS (SELECT FROM tarjetas WHERE id_tarjeta='50000000-0000-4000-8000-000000000001'
                   AND fecha_actualizacion>=CURRENT_TIMESTAMP) THEN
        RAISE EXCEPTION 'El trigger no marcó la actualización';
    END IF;
END;
$$;
ROLLBACK;
