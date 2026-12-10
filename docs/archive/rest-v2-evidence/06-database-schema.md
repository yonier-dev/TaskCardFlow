# PostgreSQL · modelo versionado y correspondencia

El esquema de aplicación versionado declara 12 tablas, 12 claves primarias (una compuesta), 18 claves foráneas, un índice único de correo, ocho índices secundarios explícitos y un trigger. La evidencia procede de los cinco scripts de `database/`. No se verificó qué versión está desplegada en Supabase. La nulabilidad de columnas sin NOT NULL se lee junto con PK y columnas generadas; un CHECK por sí solo no convierte una columna a NOT NULL.

| Tabla | Consumidores / IDs | Claves, validaciones y efecto importante |
| --- | --- | --- |
| usuarios | F01–F10, F20–F22, F58–F59, F63–F64 | UUID por defecto, nombre/correo acotados y no blancos, correo trim y único sin distinción de mayúsculas, hash de texto, foto nullable. Los vínculos de autor son a usuario. |
| tableros | F11–F18, F20–F25 | Creador UUID, nombre 120, fecha/archivo por defecto. Rol creador generado ADMIN. La FK diferible referencia membresía por usuario/tablero/rol. |
| miembros_tablero | F11–F25, F42/F44, F61 | UUID, unión usuario/tablero única, rol de enum y fecha automática. Uniques adicionales permiten FK compuestas. |
| listas | F19, F26–F40, F65 | UUID, tablero requerido, posición ≥0 y única diferible por tablero; categoría nullable independiente del nombre, WIP positivo o null, archivo por defecto falso. |
| tarjetas | F19, F32–F44, F51–F65 | UUID, FK compuesta lista/tablero, título hasta 200, descripción nullable, DATE de vencimiento, prioridad nullable, retiro TIMESTAMPTZ, archive false. Posición ocupada generada pierde unicidad efectiva al quedar null por retiro. |
| etiquetas | F44–F50 y F61 | UUID de etiqueta, nombre ≤80, color hex, tablero requerido. Restricción compuesta para asociaciones. |
| tarjetas_etiquetas | F32–F33, F44–F50 y F61 | PK tarjeta/etiqueta y FK compuestas del mismo tablero; la baja del catálogo elimina sus vínculos. |
| asignaciones | F21/F25/F32/F33/F44/F61 | UUID, fecha por defecto, unicidad miembro/tarjeta y FK compuestas; baja de membresía elimina asignaciones, sin borrar tarjeta. |
| checklists | F51–F57 | UUID, una fila por tarjeta, nombre 120 no blanco. La tarjeta no declara cascada a checklist. |
| items_checklist | F51–F57 | UUID, FK CASCADE al checklist, descripción no blanca, orden no negativo y unicidad diferible, booleano false al crear. |
| comentarios | F33/F58/F59 | UUID, texto requerido, usuario autor y tarjeta con FK sin cascada; instante por defecto. Sin campo de edición. |
| historial | F14–F17, F22–F25, F28–F31, F34–F39, F44–F59, F63–F64 | UUID, usuario/tablero requeridos, tarjeta nullable y del mismo tablero, acción ≤50 y detalle no blanco. No congela nombre de actor. |

## DDL íntegro de la revisión

Este bloque preserva tipos, nombres, orden, defaults, nulabilidad y restricciones de la fuente. [schema.sql](../../../database/schema.sql)

```sql
-- TaskCardFlow · Modelo relacional V2.0
-- Ejecutar en un esquema de aplicación vacío. NestJS autoriza cada operación.
BEGIN;

CREATE TABLE usuarios (
    id_usuario UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre VARCHAR(120) NOT NULL CHECK (nombre ~ '[^[:space:]]'),
    correo VARCHAR(254) NOT NULL CHECK (correo = btrim(correo) AND correo !~ '[[:space:]]' AND correo <> ''),
    password_hash TEXT NOT NULL CHECK (password_hash ~ '[^[:space:]]'),
    fecha_registro TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    foto_perfil TEXT
);

CREATE TABLE tableros (
    id_tablero UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_creador UUID NOT NULL
        REFERENCES usuarios (id_usuario) ON DELETE NO ACTION ON UPDATE NO ACTION,
    nombre VARCHAR(120) NOT NULL CHECK (nombre ~ '[^[:space:]]'),
    rol_creador VARCHAR(12) GENERATED ALWAYS AS ('ADMIN'::varchar(12)) STORED,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    archivado BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE miembros_tablero (
    id_miembro UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID NOT NULL
        REFERENCES usuarios (id_usuario) ON DELETE NO ACTION ON UPDATE NO ACTION,
    id_tablero UUID NOT NULL
        REFERENCES tableros (id_tablero) ON DELETE NO ACTION ON UPDATE NO ACTION,
    rol VARCHAR(12) NOT NULL CHECK (rol IN ('ADMIN', 'MIEMBRO', 'OBSERVADOR')),
    fecha_ingreso TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_miembros_tablero_usuario_tablero UNIQUE (id_usuario, id_tablero),
    UNIQUE (id_miembro, id_tablero),
    UNIQUE (id_usuario, id_tablero, rol)
);

-- La API inserta tablero y membresía inicial en una única transacción.
ALTER TABLE tableros ADD CONSTRAINT fk_tableros_creador_admin
    FOREIGN KEY (id_creador, id_tablero, rol_creador)
    REFERENCES miembros_tablero (id_usuario, id_tablero, rol)
    DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE listas (
    id_lista UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tablero UUID NOT NULL
        REFERENCES tableros (id_tablero) ON DELETE NO ACTION ON UPDATE NO ACTION,
    nombre VARCHAR(120) NOT NULL CHECK (nombre ~ '[^[:space:]]'),
    posicion INTEGER NOT NULL CHECK (posicion >= 0),
    categoria VARCHAR(12) CHECK (categoria IN ('TODO', 'IN_PROGRESS', 'DONE')),
    limite_wip INTEGER CHECK (limite_wip > 0),
    archivada BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (id_lista, id_tablero),
    CONSTRAINT uq_listas_tablero_posicion UNIQUE (id_tablero, posicion) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE TABLE tarjetas (
    id_tarjeta UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_lista UUID NOT NULL,
    id_tablero UUID NOT NULL,
    titulo VARCHAR(200) NOT NULL CHECK (titulo ~ '[^[:space:]]'),
    descripcion TEXT,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_vencimiento DATE,
    prioridad VARCHAR(5) CHECK (prioridad IN ('BAJA', 'MEDIA', 'ALTA')),
    eliminada_en TIMESTAMPTZ,
    posicion INTEGER NOT NULL CHECK (posicion >= 0),
    archivada BOOLEAN NOT NULL DEFAULT FALSE,
    -- NULL libera la posición tras el retiro sin perder su valor histórico.
    posicion_ocupada INTEGER GENERATED ALWAYS AS
        (CASE WHEN eliminada_en IS NULL THEN posicion END) STORED,
    UNIQUE (id_tarjeta, id_tablero),
    CONSTRAINT fk_tarjetas_lista_tablero FOREIGN KEY (id_lista, id_tablero)
        REFERENCES listas (id_lista, id_tablero),
    CONSTRAINT uq_tarjetas_lista_posicion UNIQUE (id_lista, posicion_ocupada) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE TABLE etiquetas (
    id_etiqueta UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tablero UUID NOT NULL
        REFERENCES tableros (id_tablero) ON DELETE NO ACTION ON UPDATE NO ACTION,
    nombre VARCHAR(80) NOT NULL CHECK (nombre ~ '[^[:space:]]'),
    color VARCHAR(32) NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
    UNIQUE (id_etiqueta, id_tablero)
);

CREATE TABLE tarjetas_etiquetas (
    id_tarjeta UUID NOT NULL,
    id_etiqueta UUID NOT NULL,
    id_tablero UUID NOT NULL,
    PRIMARY KEY (id_tarjeta, id_etiqueta),
    CONSTRAINT fk_tarjetas_etiquetas_tarjeta FOREIGN KEY (id_tarjeta, id_tablero)
        REFERENCES tarjetas (id_tarjeta, id_tablero),
    CONSTRAINT fk_tarjetas_etiquetas_etiqueta FOREIGN KEY (id_etiqueta, id_tablero)
        REFERENCES etiquetas (id_etiqueta, id_tablero) ON DELETE CASCADE
);

CREATE TABLE asignaciones (
    id_asignacion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_miembro UUID NOT NULL,
    id_tarjeta UUID NOT NULL,
    id_tablero UUID NOT NULL,
    fecha_asignacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_asignaciones_miembro_tarjeta UNIQUE (id_miembro, id_tarjeta),
    CONSTRAINT fk_asignaciones_miembro FOREIGN KEY (id_miembro, id_tablero)
        REFERENCES miembros_tablero (id_miembro, id_tablero) ON DELETE CASCADE,
    CONSTRAINT fk_asignaciones_tarjeta FOREIGN KEY (id_tarjeta, id_tablero)
        REFERENCES tarjetas (id_tarjeta, id_tablero)
);

CREATE TABLE checklists (
    id_checklist UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tarjeta UUID NOT NULL UNIQUE
        REFERENCES tarjetas (id_tarjeta) ON DELETE NO ACTION ON UPDATE NO ACTION,
    nombre VARCHAR(120) NOT NULL CHECK (nombre ~ '[^[:space:]]')
);

CREATE TABLE items_checklist (
    id_item UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_checklist UUID NOT NULL
        REFERENCES checklists (id_checklist) ON DELETE CASCADE ON UPDATE NO ACTION,
    descripcion TEXT NOT NULL CHECK (descripcion ~ '[^[:space:]]'),
    posicion INTEGER NOT NULL CHECK (posicion >= 0),
    completado BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_items_checklist_posicion UNIQUE (id_checklist, posicion) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE TABLE comentarios (
    id_comentario UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tarjeta UUID NOT NULL
        REFERENCES tarjetas (id_tarjeta) ON DELETE NO ACTION ON UPDATE NO ACTION,
    id_usuario UUID NOT NULL
        REFERENCES usuarios (id_usuario) ON DELETE NO ACTION ON UPDATE NO ACTION,
    contenido TEXT NOT NULL CHECK (contenido ~ '[^[:space:]]'),
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE historial (
    id_historial UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID NOT NULL
        REFERENCES usuarios (id_usuario) ON DELETE NO ACTION ON UPDATE NO ACTION,
    id_tablero UUID NOT NULL
        REFERENCES tableros (id_tablero) ON DELETE NO ACTION ON UPDATE NO ACTION,
    id_tarjeta UUID,
    CONSTRAINT fk_historial_tarjeta_tablero FOREIGN KEY (id_tarjeta, id_tablero)
        REFERENCES tarjetas (id_tarjeta, id_tablero),
    accion VARCHAR(50) NOT NULL CHECK (accion ~ '[^[:space:]]'),
    detalle TEXT NOT NULL CHECK (detalle ~ '[^[:space:]]'),
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Aplica la misma comparación sin distinción de mayúsculas que la búsqueda por correo.
CREATE UNIQUE INDEX uq_usuarios_correo ON usuarios (lower(correo));

-- Actualiza la marca de modificación aun cuando la escritura provenga de otra herramienta.
CREATE FUNCTION marcar_actualizacion_tarjeta() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
    NEW.fecha_actualizacion := statement_timestamp();
    RETURN NEW;
END;
$$;

CREATE TRIGGER tarjetas_fecha_actualizacion
    BEFORE UPDATE ON tarjetas
    FOR EACH ROW EXECUTE FUNCTION marcar_actualizacion_tarjeta();

-- Consultas por tablero, lecturas activas y orden determinista de actividad.
CREATE INDEX ix_miembros_tablero ON miembros_tablero (id_tablero);
CREATE INDEX ix_etiquetas_tablero ON etiquetas (id_tablero);
CREATE INDEX ix_tarjetas_activas ON tarjetas (id_lista, posicion)
    WHERE NOT archivada AND eliminada_en IS NULL;
CREATE INDEX ix_tarjetas_vencimiento ON tarjetas (id_tablero, fecha_vencimiento)
    WHERE NOT archivada AND eliminada_en IS NULL AND fecha_vencimiento IS NOT NULL;
CREATE INDEX ix_asignaciones_tarjeta ON asignaciones (id_tarjeta);
CREATE INDEX ix_tarjetas_etiquetas_etiqueta ON tarjetas_etiquetas (id_etiqueta);
CREATE INDEX ix_comentarios_tarjeta_fecha ON comentarios (id_tarjeta, fecha_hora, id_comentario);
CREATE INDEX ix_historial_tablero_fecha ON historial (id_tablero, fecha_hora DESC, id_historial DESC);

COMMIT;
```

## Comprobaciones e insumos de los cinco scripts

| Archivo | Qué contiene | Límite de verificación |
| --- | --- | --- |
| [schema.sql](../../../database/schema.sql) | Transacción de instalación en esquema vacío, 12 tablas, FK compuestas, checks y trigger. `tarjetas_fecha_actualizacion` avanza timestamp en cada UPDATE de fila, no por cambiar solo un vínculo. | No especifica roles de despliegue, políticas RLS ni grants. |
| [seed.sql](../../../database/seed.sql) | INSERT con UUID fijos, ejemplos de perfiles, tableros, roles, listas categorizadas, tarjetas, vínculos, actividad y escenarios de archivo/retiro. En una transacción. | Marcador de password sin acceso real. No usarlo como cuenta de autenticación. |
| [examples.sql](../../../database/examples.sql) | Registro, consultas, tablero+membresía, alta, traslado, vínculos y checklist, comentarios, historial, retiro, archivo y agregados. Muestra bloquear tablero/listas y orden diferible. Acaba en ROLLBACK. | Los comentarios remiten a validar permiso/cupo y concurrencia en producción. No acredita el comportamiento bajo conexiones simultáneas. |
| [tests.sql](../../../database/tests.sql) | Pruebas de SQLSTATE/constraint, unicidad, checks de rol/prioridad/categoría/WIP, creador, FK cruzadas, reorden/retiro/restauración y conservación o cascada. Función pg_temp y ROLLBACK. | No se ejecutó en esta revisión por falta de PostgreSQL local y por aislamiento del remoto. |
| [verify.sql](../../../database/verify.sql) | Inspección read-only de tabla, RLS, claves, columnas, índices, trigger, funciones, grants, políticas y conteos de integridad V2.0. Usa esquema target parametrizado para recuentos. | Es una sola conexión, no revisa la Data API del proveedor. No ejecutado. |

## Restricciones que afectan el diseño futuro

- Tres cascadas: etiqueta a vínculo, membresía a asignaciones, checklist a ítems. La tarjeta no tiene cascada a dependencias ni SET NULL de historial. El DELETE físico de tarjeta referenciada de V1.1 requeriría cambiar datos relacionados o modelo.
- DDL no protege WIP agregado, estados de ancestros, rol/autoría de comentarios, autorización de historial ni escritura atómica del evento. Aplicar control transaccional y evaluar permisos efectivos de la cuenta de ejecución.
- Sin entidad de sesión, el DDL no ofrece revocación persistente por sesión. FOTO_PERFIL es texto nullable, suficiente para almacenar referencia y sin políticas de carga, uso o ciclo de vida. El modelo carece de fecha de edición, snapshot de nombre del actor y expiración de sesión.
