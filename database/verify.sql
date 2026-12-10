-- Usar psql con -X -v ON_ERROR_STOP=1 y conectar a la base autorizada.
-- Cambiar public si el esquema aprobado se desplegó en otro namespace.
\set target_schema public

BEGIN READ ONLY;
SELECT current_database() AS database, current_user AS connected_role,
       current_setting('server_version') AS postgres_version;

WITH expected(name) AS (VALUES
    ('usuarios'), ('tableros'), ('miembros_tablero'), ('listas'), ('tarjetas'),
    ('etiquetas'), ('tarjetas_etiquetas'), ('asignaciones'), ('checklists'),
    ('items_checklist'), ('comentarios'), ('historial'), ('sesiones')
)
SELECT e.name AS tabla,
       c.oid IS NOT NULL AS existe,
       c.relrowsecurity AS rls_activo,
       count(k.oid) FILTER (WHERE k.contype = 'p') AS pk,
       count(k.oid) FILTER (WHERE k.contype = 'f') AS fk
FROM expected e
LEFT JOIN pg_namespace n ON n.nspname = :'target_schema'
LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = e.name AND c.relkind = 'r'
LEFT JOIN pg_constraint k ON k.conrelid = c.oid
GROUP BY e.name, c.oid, c.relrowsecurity
ORDER BY e.name;

SELECT table_name, constraint_name, constraint_type, is_deferrable
FROM information_schema.table_constraints
WHERE table_schema = :'target_schema'
ORDER BY table_name, constraint_name;

SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = :'target_schema'
ORDER BY tablename, indexname;
-- Objetivo V2.1: 13 PK (una compuesta), 19 FK y 75 columnas.
SELECT table_name, column_name, data_type, is_nullable, column_default, generation_expression
FROM information_schema.columns
WHERE table_schema = :'target_schema'
ORDER BY table_name, ordinal_position;

SELECT event_object_table, trigger_name, action_timing, action_statement
FROM information_schema.triggers
WHERE event_object_schema = :'target_schema'
ORDER BY event_object_table, trigger_name;

SELECT routine_name, security_type
FROM information_schema.routines
WHERE routine_schema = :'target_schema';

SELECT grantee, table_name, privilege_type
FROM information_schema.table_privileges
WHERE table_schema = :'target_schema'
ORDER BY grantee, table_name, privilege_type;

-- Solo inspecciona PostgreSQL; el estado de la Data API se revisa en el proveedor.
SELECT tablename, policyname, roles, cmd FROM pg_policies
WHERE schemaname = :'target_schema';

-- Activar comprobación de datos solo cuando el esquema V2.0 exista.
SELECT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = :'target_schema' AND table_name = 'tarjetas'
      AND column_name = 'posicion_ocupada') AS modelo_v2
\gset
\if :modelo_v2
SELECT 'creadores sin ADMIN' AS control, count(*) AS inconsistencias
FROM :"target_schema".tableros b WHERE NOT EXISTS (
    SELECT 1 FROM :"target_schema".miembros_tablero m
    WHERE m.id_tablero=b.id_tablero AND m.id_usuario=b.id_creador AND m.rol='ADMIN')
UNION ALL
SELECT 'tarjetas fuera de su tablero', count(*) FROM :"target_schema".tarjetas t
JOIN :"target_schema".listas l ON l.id_lista=t.id_lista WHERE t.id_tablero<>l.id_tablero
UNION ALL
SELECT 'asignaciones cruzadas', count(*) FROM :"target_schema".asignaciones a
JOIN :"target_schema".tarjetas t USING (id_tarjeta)
JOIN :"target_schema".miembros_tablero m USING (id_miembro)
WHERE a.id_tablero<>t.id_tablero OR a.id_tablero<>m.id_tablero
UNION ALL
SELECT 'etiquetas cruzadas', count(*) FROM :"target_schema".tarjetas_etiquetas te
JOIN :"target_schema".tarjetas t USING (id_tarjeta)
JOIN :"target_schema".etiquetas e USING (id_etiqueta)
WHERE te.id_tablero<>t.id_tablero OR te.id_tablero<>e.id_tablero
UNION ALL
SELECT 'historial cruzado', count(*) FROM :"target_schema".historial h
JOIN :"target_schema".tarjetas t USING (id_tarjeta) WHERE h.id_tablero<>t.id_tablero
UNION ALL
SELECT 'posiciones negativas de tarjetas', count(*) FROM :"target_schema".tarjetas WHERE posicion<0
UNION ALL
SELECT 'retiros con posición ocupada', count(*) FROM :"target_schema".tarjetas
WHERE eliminada_en IS NOT NULL AND posicion_ocupada IS NOT NULL;
\endif
ROLLBACK;
