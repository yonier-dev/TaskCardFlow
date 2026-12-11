-- Solo para el clúster desechable creado por backend/test/run-auth-local.sh --sql.
BEGIN;

CREATE FUNCTION pg_temp.assert_release(label text, passed boolean)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF passed IS DISTINCT FROM TRUE THEN
        RAISE EXCEPTION 'Falló control de release: %', label;
    END IF;
    RAISE NOTICE 'Release aprobada: %', label;
END;
$$;

-- El fixture reproduce los privilegios por defecto de los roles de proveedor.
-- Cada combinación es una concesión SQL independiente que el DDL debe revocar.
SELECT pg_temp.assert_release(rol || ' sin ' || privilege || ' en sesiones',
    NOT has_table_privilege(rol, 'public.sesiones', privilege))
FROM (VALUES ('anon'), ('authenticated'), ('service_role')) AS roles(rol)
CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) AS acl(privilege)
ORDER BY rol, privilege;

SELECT pg_temp.assert_release('RLS habilitada en sesiones',
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.sesiones'::regclass));

SELECT pg_temp.assert_release('política explícita del rol compartido de sesiones',
    (SELECT roles = ARRAY['taskcardflow_app']::name[] AND cmd = 'ALL'
     FROM pg_policies WHERE schemaname='public' AND tablename='sesiones' AND policyname='sesiones_app'));

SELECT pg_temp.assert_release('ausencia de BYPASSRLS para el rol de aplicación del fixture',
    NOT (SELECT rolbypassrls OR rolsuper FROM pg_roles WHERE rolname='taskcardflow_app'));

INSERT INTO public.sesiones(id_sesion,id_usuario,creada_en,expira_en)
VALUES ('90000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
        now(),now() + interval '1 hour');

-- Con el grant restaurado temporalmente, la política todavía aísla las filas
-- de estos roles NOBYPASSRLS. El ROLLBACK deshace todos los grants del escenario.
GRANT SELECT ON public.sesiones TO anon, authenticated, service_role;
SET LOCAL ROLE anon;
SELECT pg_temp.assert_release('RLS oculta sesiones a anon con SELECT',
    NOT EXISTS (SELECT 1 FROM public.sesiones));
SET LOCAL ROLE authenticated;
SELECT pg_temp.assert_release('RLS oculta sesiones a authenticated con SELECT',
    NOT EXISTS (SELECT 1 FROM public.sesiones));
SET LOCAL ROLE service_role;
SELECT pg_temp.assert_release('RLS oculta sesiones a service_role NOBYPASSRLS con SELECT',
    NOT EXISTS (SELECT 1 FROM public.sesiones));
RESET ROLE;

CREATE FUNCTION pg_temp.assert_relation(label text, statement text, expected_state text, expected_constraint text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE actual_state text;
DECLARE actual_constraint text;
BEGIN
    BEGIN
        EXECUTE statement;
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS actual_state = RETURNED_SQLSTATE, actual_constraint = CONSTRAINT_NAME;
    END;
    PERFORM pg_temp.assert_release(label, actual_state = expected_state AND actual_constraint = expected_constraint);
END;
$$;

SELECT pg_temp.assert_relation('rechaza dos listas en la misma posición del tablero',
    $$INSERT INTO listas (id_tablero, nombre, posicion)
      VALUES ('20000000-0000-4000-8000-000000000001', 'Duplicada', 0)$$,
    '23505', 'uq_listas_tablero_posicion');

SELECT pg_temp.assert_relation('una tarjeta archivada conserva su posición ocupada',
    $$INSERT INTO tarjetas (id_lista,id_tablero,titulo,posicion)
      SELECT id_lista,id_tablero,'Reutilización anticipada',posicion FROM tarjetas
      WHERE id_tarjeta='50000000-0000-4000-8000-000000000004'$$,
    '23505', 'uq_tarjetas_lista_posicion');

SELECT pg_temp.assert_relation('una asignación con miembro propio no puede apuntar a tarjeta ajena',
    $$INSERT INTO asignaciones (id_miembro,id_tarjeta,id_tablero)
      VALUES ('30000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000005',
              '20000000-0000-4000-8000-000000000001')$$,
    '23503', 'fk_asignaciones_tarjeta');

SELECT pg_temp.assert_relation('una etiqueta propia no puede apuntar a tarjeta ajena',
    $$INSERT INTO tarjetas_etiquetas (id_etiqueta,id_tarjeta,id_tablero)
      VALUES ('60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000005',
              '20000000-0000-4000-8000-000000000001')$$,
    '23503', 'fk_tarjetas_etiquetas_tarjeta');

SELECT pg_temp.assert_relation('un comentario requiere autor real',
    $$INSERT INTO comentarios (id_tarjeta,id_usuario,contenido)
      VALUES ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000099','Prueba')$$,
    '23503', 'comentarios_id_usuario_fkey');

SELECT pg_temp.assert_relation('un comentario requiere tarjeta real',
    $$INSERT INTO comentarios (id_tarjeta,id_usuario,contenido)
      VALUES ('50000000-0000-4000-8000-000000000099','10000000-0000-4000-8000-000000000001','Prueba')$$,
    '23503', 'comentarios_id_tarjeta_fkey');

SELECT pg_temp.assert_relation('un ítem requiere checklist real',
    $$INSERT INTO items_checklist (id_checklist,descripcion,posicion)
      VALUES ('70000000-0000-4000-8000-000000000099','Prueba',0)$$,
    '23503', 'items_checklist_id_checklist_fkey');

SELECT pg_temp.assert_release('el rol de ejecución puede leer el historial',
    has_table_privilege('taskcardflow_app', 'public.historial', 'SELECT'));
SELECT pg_temp.assert_release('el rol de ejecución puede anexar al historial',
    has_table_privilege('taskcardflow_app', 'public.historial', 'INSERT'));

ROLLBACK;
