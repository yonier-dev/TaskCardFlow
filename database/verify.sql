-- Usar psql con -X -v ON_ERROR_STOP=1 y conectar a la base autorizada.
-- Cambiar public si el esquema aprobado se desplegó en otro namespace.
\set target_schema public

BEGIN READ ONLY;
SELECT current_database() AS database, current_user AS connected_role,
       current_setting('server_version') AS postgres_version;

WITH expected(name) AS (VALUES
    ('usuarios'), ('tableros'), ('miembros_tablero'), ('listas'), ('tarjetas'),
    ('etiquetas'), ('tarjetas_etiquetas'), ('asignaciones'), ('checklists'),
    ('items_checklist'), ('comentarios'), ('historial')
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
ROLLBACK;
