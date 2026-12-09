-- Ejecutable en SQL Editor antes y después. Comparar base_counts e historial_v20
-- durante una ventana sin escrituras. No devuelve filas ni credenciales.
BEGIN READ ONLY;
SET LOCAL TIME ZONE 'UTC';

WITH base_names(name) AS (VALUES
    ('usuarios'),('tableros'),('miembros_tablero'),('listas'),('tarjetas'),
    ('etiquetas'),('tarjetas_etiquetas'),('asignaciones'),('checklists'),
    ('items_checklist'),('comentarios'),('historial')
), objects AS (
    SELECT c.oid,c.relname,c.relrowsecurity,c.relowner
    FROM pg_class c
    WHERE c.relnamespace='public'::regnamespace AND c.relkind='r'
      AND (c.relname IN (SELECT name FROM base_names) OR c.relname='sesiones')
), app AS (
    SELECT oid,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls FROM pg_roles
    WHERE rolname='taskcardflow_app'
), base_counts(name,total) AS (
    SELECT 'usuarios', count(*) FROM public.usuarios UNION ALL
    SELECT 'tableros', count(*) FROM public.tableros UNION ALL
    SELECT 'miembros_tablero', count(*) FROM public.miembros_tablero UNION ALL
    SELECT 'listas', count(*) FROM public.listas UNION ALL
    SELECT 'tarjetas', count(*) FROM public.tarjetas UNION ALL
    SELECT 'etiquetas', count(*) FROM public.etiquetas UNION ALL
    SELECT 'tarjetas_etiquetas', count(*) FROM public.tarjetas_etiquetas UNION ALL
    SELECT 'asignaciones', count(*) FROM public.asignaciones UNION ALL
    SELECT 'checklists', count(*) FROM public.checklists UNION ALL
    SELECT 'items_checklist', count(*) FROM public.items_checklist UNION ALL
    SELECT 'comentarios', count(*) FROM public.comentarios UNION ALL
    SELECT 'historial', count(*) FROM public.historial
)
SELECT jsonb_build_object(
    'tables', (SELECT count(*) FROM objects),
    'columns', (SELECT count(*) FROM pg_attribute a JOIN objects o ON o.oid=a.attrelid
                WHERE a.attnum>0 AND NOT a.attisdropped),
    'constraints', (SELECT jsonb_object_agg(contype,total) FROM (
        SELECT k.contype,count(*) AS total FROM pg_constraint k JOIN objects o ON o.oid=k.conrelid
        WHERE k.contype IN ('p','f','u','c') GROUP BY k.contype
    ) counts),
    'sessions_columns', (SELECT jsonb_object_agg(a.attname,jsonb_build_object(
        'type',format_type(a.atttypid,a.atttypmod),'required',a.attnotnull,
        'default',pg_get_expr(d.adbin,d.adrelid))) FROM pg_attribute a
        JOIN objects o ON o.oid=a.attrelid LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
        WHERE o.relname='sesiones' AND a.attnum>0 AND NOT a.attisdropped),
    'history_actor', (SELECT jsonb_build_object('type',format_type(a.atttypid,a.atttypmod),'nullable',NOT a.attnotnull)
        FROM pg_attribute a JOIN objects o ON o.oid=a.attrelid
        WHERE o.relname='historial' AND a.attname='actor_nombre' AND NOT a.attisdropped),
    'migration_constraints', (SELECT jsonb_object_agg(k.conname,jsonb_build_object(
        'definition',pg_get_constraintdef(k.oid),'validated',k.convalidated))
        FROM pg_constraint k JOIN objects o ON o.oid=k.conrelid
        WHERE o.relname='sesiones' OR (o.relname='historial' AND k.conname='ck_historial_actor_nombre')),
    'sessions_index', (SELECT indexdef FROM pg_indexes WHERE schemaname='public'
        AND tablename='sesiones' AND indexname='ix_sesiones_usuario'),
    'rls', (SELECT jsonb_object_agg(relname,relrowsecurity) FROM objects),
    'sessions_policy', (SELECT jsonb_build_object('roles',roles,'command',cmd,'using',qual,'with_check',with_check)
        FROM pg_policies WHERE schemaname='public' AND tablename='sesiones' AND policyname='sesiones_app'),
    'app_role_restricted', (SELECT NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls)
        AND NOT has_schema_privilege(oid,'public','CREATE')
        AND NOT EXISTS (SELECT FROM objects WHERE pg_has_role(app.oid,relowner,'MEMBER')) FROM app),
    'app_sessions_allowed', (SELECT has_table_privilege(app.oid,o.oid,'SELECT')
        AND has_table_privilege(app.oid,o.oid,'INSERT') AND has_table_privilege(app.oid,o.oid,'UPDATE')
        AND NOT has_table_privilege(app.oid,o.oid,'DELETE,TRUNCATE,REFERENCES,TRIGGER')
        FROM app CROSS JOIN objects o WHERE o.relname='sesiones'),
    'sessions_provider_grants', (SELECT count(*) FROM objects o CROSS JOIN pg_roles r
        WHERE o.relname='sesiones' AND r.rolname IN ('anon','authenticated','service_role')
        AND (has_table_privilege(r.oid,o.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
             OR has_any_column_privilege(r.oid,o.oid,'SELECT,INSERT,UPDATE,REFERENCES'))),
    'app_history_append_only', (SELECT has_table_privilege(app.oid,o.oid,'SELECT')
        AND has_table_privilege(app.oid,o.oid,'INSERT')
        AND NOT has_table_privilege(app.oid,o.oid,'UPDATE,DELETE,TRUNCATE')
        AND NOT has_any_column_privilege(app.oid,o.oid,'UPDATE')
        FROM app CROSS JOIN objects o WHERE o.relname='historial'),
    'card_timestamp_trigger', (SELECT pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN objects o ON o.oid=t.tgrelid
        WHERE o.relname='tarjetas' AND t.tgname='tarjetas_fecha_actualizacion' AND t.tgenabled IN ('O','A')),
    'base_counts', (SELECT jsonb_object_agg(name,total) FROM base_counts),
    'historial_v20', (SELECT md5(COALESCE(string_agg((to_jsonb(h)-'actor_nombre')::text, E'\n' ORDER BY id_historial), ''))
        FROM public.historial h)
) AS kan37;
ROLLBACK;
