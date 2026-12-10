import type { LoginInput, RegisterInput, SessionUser } from './auth.models';

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface RegisterRequestDto extends LoginRequestDto {
  name: string;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  photo: string | null;
}

export interface LoginDto {
  accessToken: string;
  expiresIn: number;
  user: UserDto;
}

export function loginRequest({ email, password }: LoginInput): LoginRequestDto {
  return { email: email.trim().toLowerCase(), password };
}

export function registerRequest(input: RegisterInput): RegisterRequestDto {
  return { ...loginRequest(input), name: input.name.trim() };
}

export function userFromDto(dto: UserDto): SessionUser {
  if (!dto || typeof dto.id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(dto.id)
      || typeof dto.name !== 'string' || typeof dto.email !== 'string'
      || (dto.photo !== null && (typeof dto.photo !== 'string'
        || !/^data:image\/(jpeg|png|webp);base64,[a-z\d+/]+=*$/i.test(dto.photo)))) {
    throw new Error('Respuesta de usuario inválida.');
  }
  return { id: dto.id, name: dto.name, email: dto.email, photo: dto.photo };
}

export function validateLogin(dto: LoginDto) {
  if (!dto || typeof dto.accessToken !== 'string'
      || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(dto.accessToken) || dto.expiresIn !== 3600) {
    throw new Error('Respuesta de sesión inválida.');
  }
  return { token: dto.accessToken, expiresIn: dto.expiresIn, user: userFromDto(dto.user) };
}
