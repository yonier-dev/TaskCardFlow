-- Solo clúster de prueba con schema.sql y seed.sql. Sin umbrales de rendimiento.
BEGIN;

INSERT INTO public.tarjetas (id_lista, id_tablero, titulo, posicion)
SELECT '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
       'Tarjeta de medición ' || n, 100 + n
FROM generate_series(1, 1000) AS series(n);

INSERT INTO public.historial (id_usuario, id_tablero, accion, detalle, fecha_hora, actor_nombre)
SELECT '10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
       'TEST', 'Evento de medición', now() - interval '1 second' * n, 'Persona ficticia'
FROM generate_series(1, 2000) AS series(n);

ANALYZE public.listas;
ANALYZE public.tarjetas;
ANALYZE public.historial;

\echo 'EP-37: lectura ordenada del historial'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id_historial, id_usuario, id_tablero, id_tarjeta, accion, detalle, fecha_hora, actor_nombre
FROM public.historial
WHERE id_tablero = '20000000-0000-4000-8000-000000000001'
ORDER BY fecha_hora DESC, id_historial DESC;

\echo 'EP-38: agregación por lista'
EXPLAIN (ANALYZE, BUFFERS)
SELECT l.id_lista AS id, l.nombre AS name, count(c.id_tarjeta) AS count
FROM public.listas l
LEFT JOIN public.tarjetas c
  ON c.id_lista = l.id_lista AND c.id_tablero = l.id_tablero
  AND NOT c.archivada AND c.eliminada_en IS NULL
WHERE l.id_tablero = '20000000-0000-4000-8000-000000000001' AND NOT l.archivada
GROUP BY l.id_lista, l.nombre, l.posicion
ORDER BY l.posicion, l.id_lista;

ROLLBACK;
