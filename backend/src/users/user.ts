export interface UserDto {
  id: string;
  name: string;
  email: string;
  photo: string | null;
}

export interface UserRow {
  id_usuario: string;
  nombre: string;
  correo: string;
  foto_perfil: string | null;
}

export interface AccountRow extends UserRow {
  password_hash: string;
}

export const userFields = 'id_usuario, nombre, correo, foto_perfil';

export function projectUser(row: UserRow): UserDto {
  return {
    id: row.id_usuario,
    name: row.nombre,
    email: row.correo.trim().toLowerCase(),
    photo: row.foto_perfil,
  };
}
