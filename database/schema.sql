-- TaskCardFlow · Modelo relacional V1.0
-- Ejecutar en una base de datos vacía. Las reglas entre tablas se validan en NestJS.
BEGIN;

CREATE TABLE usuarios (
    id_usuario UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre VARCHAR(120) NOT NULL,
    correo VARCHAR(254) NOT NULL,
    password_hash TEXT NOT NULL,
    fecha_registro TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    foto_perfil TEXT
);

CREATE TABLE tableros (
    id_tablero UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_creador UUID NOT NULL
        REFERENCES usuarios (id_usuario) ON DELETE NO ACTION ON UPDATE NO ACTION,
    nombre VARCHAR(120) NOT NULL,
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
    CONSTRAINT uq_miembros_tablero_usuario_tablero UNIQUE (id_usuario, id_tablero)
);

CREATE TABLE listas (
    id_lista UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tablero UUID NOT NULL
        REFERENCES tableros (id_tablero) ON DELETE NO ACTION ON UPDATE NO ACTION,
    nombre VARCHAR(120) NOT NULL,
    posicion INTEGER NOT NULL CHECK (posicion >= 0),
    limite_wip INTEGER CHECK (limite_wip > 0),
    archivada BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_listas_tablero_posicion UNIQUE (id_tablero, posicion) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE TABLE tarjetas (
    id_tarjeta UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_lista UUID NOT NULL
        REFERENCES listas (id_lista) ON DELETE NO ACTION ON UPDATE NO ACTION,
    titulo VARCHAR(200) NOT NULL,
    descripcion TEXT,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_vencimiento TIMESTAMPTZ,
    posicion INTEGER NOT NULL CHECK (posicion >= 0),
    archivada BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_tarjetas_lista_posicion UNIQUE (id_lista, posicion) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE TABLE etiquetas (
    id_etiqueta UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tablero UUID NOT NULL
        REFERENCES tableros (id_tablero) ON DELETE NO ACTION ON UPDATE NO ACTION,
    nombre VARCHAR(80) NOT NULL,
    color VARCHAR(32) NOT NULL
);

CREATE TABLE tarjetas_etiquetas (
    id_tarjeta UUID NOT NULL
        REFERENCES tarjetas (id_tarjeta) ON DELETE NO ACTION ON UPDATE NO ACTION,
    id_etiqueta UUID NOT NULL
        REFERENCES etiquetas (id_etiqueta) ON DELETE NO ACTION ON UPDATE NO ACTION,
    PRIMARY KEY (id_tarjeta, id_etiqueta)
);

CREATE TABLE asignaciones (
    id_asignacion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_miembro UUID NOT NULL
        REFERENCES miembros_tablero (id_miembro) ON DELETE NO ACTION ON UPDATE NO ACTION,
    id_tarjeta UUID NOT NULL
        REFERENCES tarjetas (id_tarjeta) ON DELETE NO ACTION ON UPDATE NO ACTION,
    fecha_asignacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_asignaciones_miembro_tarjeta UNIQUE (id_miembro, id_tarjeta)
);

CREATE TABLE checklists (
    id_checklist UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tarjeta UUID NOT NULL UNIQUE
        REFERENCES tarjetas (id_tarjeta) ON DELETE NO ACTION ON UPDATE NO ACTION,
    nombre VARCHAR(120) NOT NULL
);

CREATE TABLE items_checklist (
    id_item UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_checklist UUID NOT NULL
        REFERENCES checklists (id_checklist) ON DELETE CASCADE ON UPDATE NO ACTION,
    descripcion TEXT NOT NULL CHECK (btrim(descripcion) <> ''),
    completado BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE comentarios (
    id_comentario UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tarjeta UUID NOT NULL
        REFERENCES tarjetas (id_tarjeta) ON DELETE NO ACTION ON UPDATE NO ACTION,
    id_usuario UUID NOT NULL
        REFERENCES usuarios (id_usuario) ON DELETE NO ACTION ON UPDATE NO ACTION,
    contenido TEXT NOT NULL CHECK (btrim(contenido) <> ''),
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE historial (
    id_historial UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID NOT NULL
        REFERENCES usuarios (id_usuario) ON DELETE NO ACTION ON UPDATE NO ACTION,
    id_tablero UUID NOT NULL
        REFERENCES tableros (id_tablero) ON DELETE NO ACTION ON UPDATE NO ACTION,
    id_tarjeta UUID
        REFERENCES tarjetas (id_tarjeta) ON DELETE NO ACTION ON UPDATE NO ACTION,
    accion VARCHAR(50) NOT NULL,
    detalle TEXT NOT NULL,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Aplica la misma comparación sin distinción de mayúsculas que la búsqueda por correo.
CREATE UNIQUE INDEX uq_usuarios_correo ON usuarios (lower(correo));

COMMIT;
