-- M02 · Nombre histórico del actor
-- Ejecutar con el rol migrador sobre el modelo desplegado en public.
BEGIN;

ALTER TABLE public.historial ADD COLUMN actor_nombre VARCHAR(120);

-- La validación se aplica a altas nuevas. Las filas legadas conservan NULL.
ALTER TABLE public.historial ADD CONSTRAINT ck_historial_actor_nombre
    CHECK (actor_nombre IS NOT NULL AND actor_nombre ~ '[^[:space:]]') NOT VALID;

COMMIT;
