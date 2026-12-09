import { Inject, Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import type { LoginDto, RegistrationDto, UserDto } from './auth.dto.js';
import { ApiError, invalidCredentials } from './auth-http.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';
import { sessionSeconds, TokenService } from './token.service.js';

interface UserRow {
  id_usuario: string;
  nombre: string;
  correo: string;
  foto_perfil: string | null;
  password_hash: string;
}

function userDto(row: UserRow): UserDto {
  return {
    id: row.id_usuario,
    name: row.nombre,
    email: row.correo,
    photo: row.foto_perfil,
  };
}
const userFields = 'id_usuario, nombre, correo, foto_perfil';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(TokenService) private readonly tokens: TokenService,
  ) {}

  async register(input: RegistrationDto): Promise<UserDto> {
    const hash = await this.passwords.hash(input.password);
    try {
      const {
        rows: [created],
      } = await this.database
        .getPool()
        .query<UserRow>(
          'INSERT INTO public.usuarios (nombre, correo, password_hash) VALUES ($1, $2, $3) RETURNING ' +
            userFields,
          [input.name, input.email, hash],
        );
      return userDto(created);
    } catch (error) {
      const pg = error as { code?: string; constraint?: string };
      if (pg.code === '23505' && pg.constraint === 'uq_usuarios_correo') {
        throw new ApiError(
          409,
          'EMAIL_DUPLICATE',
          'El correo ya está registrado',
          'email',
        );
      }
      throw error;
    }
  }

  async login(input: LoginDto) {
    const {
      rows: [snapshot],
    } = await this.database
      .getPool()
      .query<UserRow>(
        'SELECT id_usuario, correo, password_hash FROM public.usuarios WHERE lower(correo) = $1',
        [input.email],
      );
    if (
      !(await this.passwords.verify(input.password, snapshot?.password_hash)) ||
      !snapshot
    )
      throw invalidCredentials();

    const { context, user } = await this.sessions.transaction(
      async (client) => {
        const {
          rows: [current],
        } = await client.query<UserRow>(
          'SELECT ' +
            userFields +
            ', password_hash FROM public.usuarios WHERE id_usuario = $1 FOR NO KEY UPDATE',
          [snapshot.id_usuario],
        );
        if (
          !current ||
          snapshot.correo !== current.correo ||
          snapshot.password_hash !== current.password_hash
        )
          throw invalidCredentials();

        const iat = Math.floor(Date.now() / 1000);
        const exp = iat + sessionSeconds;
        const {
          rows: [session],
        } = await client.query<{ id_sesion: string }>(
          'INSERT INTO public.sesiones (id_usuario, creada_en, expira_en) VALUES ($1, to_timestamp($2), to_timestamp($3)) RETURNING id_sesion',
          [current.id_usuario, iat, exp],
        );
        return {
          context: {
            sub: current.id_usuario,
            sid: session.id_sesion,
            iat,
            exp,
          },
          user: userDto(current),
        };
      },
    );

    return {
      accessToken: this.tokens.sign(context),
      expiresIn: sessionSeconds,
      user,
    };
  }
}
