-- M01 · Sesiones persistentes y revocables
-- Ejecutar con el rol migrador sobre el modelo desplegado en public.
BEGIN;

CREATE TABLE public.sesiones (
    id_sesion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID NOT NULL,
    creada_en TIMESTAMPTZ NOT NULL,
    expira_en TIMESTAMPTZ NOT NULL,
    revocada_en TIMESTAMPTZ,
    CONSTRAINT fk_sesiones_usuario FOREIGN KEY (id_usuario)
        REFERENCES public.usuarios (id_usuario) ON DELETE NO ACTION,
    CONSTRAINT ck_sesiones_expiracion CHECK (expira_en > creada_en),
    CONSTRAINT ck_sesiones_revocacion CHECK (revocada_en IS NULL OR revocada_en >= creada_en)
);

CREATE INDEX ix_sesiones_usuario ON public.sesiones (id_usuario);

ALTER TABLE public.sesiones ENABLE ROW LEVEL SECURITY;
CREATE POLICY sesiones_app ON public.sesiones
    TO taskcardflow_app USING (TRUE) WITH CHECK (TRUE);

-- Las configuraciones de Supabase pueden conceder permisos por defecto.
REVOKE ALL ON TABLE public.sesiones FROM PUBLIC, taskcardflow_app;
DO $$
DECLARE rol NAME;
BEGIN
    FOR rol IN SELECT rolname FROM pg_roles
               WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
        EXECUTE format('REVOKE ALL ON TABLE public.sesiones FROM %I', rol);
    END LOOP;
END;
$$;
GRANT SELECT, INSERT, UPDATE ON TABLE public.sesiones TO taskcardflow_app;

COMMIT;
