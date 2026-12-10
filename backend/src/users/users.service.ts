import { Inject, Injectable } from '@nestjs/common';
import { ApiError, validationError } from '../auth/auth-http.js';
import { PasswordService } from '../auth/password.service.js';
import { AuthRateLimiter } from '../auth/rate-limiter.js';
import { SessionService } from '../auth/session.service.js';
import type { AuthContext } from '../auth/token.service.js';
import { DatabaseService } from '../database/database.service.js';
import type { PasswordChangeDto, ProfilePatchDto } from './users.dto.js';
import { UsersRepository } from './users.repository.js';
import { projectUser, type UserDto } from './user.js';

function currentPasswordInvalid(): ApiError {
  return new ApiError(
    403,
    'CURRENT_PASSWORD_INVALID',
    'La contraseña actual es incorrecta',
    'currentPassword',
  );
}

function emailDuplicate(): ApiError {
  return new ApiError(
    409,
    'EMAIL_DUPLICATE',
    'El correo ya está registrado',
    'email',
  );
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(UsersRepository) private readonly users: UsersRepository,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(AuthRateLimiter) private readonly limiter: AuthRateLimiter,
  ) {}

  async me(actor: AuthContext): Promise<UserDto> {
    const user = await this.users.profile(this.database.getPool(), actor.sub);
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sesión no válida');
    return projectUser(user);
  }

  async update(
    actor: AuthContext,
    input: ProfilePatchDto,
    ip: string,
  ): Promise<UserDto> {
    const snapshot = await this.users.credentials(
      this.database.getPool(),
      actor.sub,
    );
    if (!snapshot)
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sesión no válida');

    const emailChanges =
      input.email !== undefined &&
      input.email !== snapshot.correo.trim().toLowerCase();
    if (input.currentPassword !== undefined && !emailChanges)
      throw validationError('currentPassword');
    if (emailChanges && input.currentPassword === undefined)
      throw validationError('currentPassword');

    if (emailChanges) {
      this.limiter.consume('reauth', ip, actor.sub);
      if (
        !(await this.passwords.verify(
          input.currentPassword ?? '',
          snapshot.password_hash,
        ))
      )
        throw currentPasswordInvalid();
    }

    try {
      return await this.sessions.transaction(async (client) => {
        const locked = await this.users.lockAccount(client, actor.sub);
        if (!locked)
          throw new ApiError(401, 'UNAUTHENTICATED', 'Sesión no válida');
        if (
          emailChanges &&
          (locked.correo.trim().toLowerCase() !==
            snapshot.correo.trim().toLowerCase() ||
            locked.password_hash !== snapshot.password_hash)
        )
          throw currentPasswordInvalid();

        await this.sessions.assertActive(actor, client, 'update');
        if (
          !emailChanges &&
          input.email !== undefined &&
          input.email !== locked.correo.trim().toLowerCase()
        ) {
          throw validationError('currentPassword');
        }
        if (
          !emailChanges &&
          input.name === undefined &&
          input.photo === undefined
        ) {
          return projectUser(locked);
        }
        const updated = await this.users.updateProfile(client, actor.sub, {
          name: input.name,
          email: emailChanges ? input.email : undefined,
          photo: input.photo,
        });
        if (emailChanges)
          await this.sessions.revokeForUser(client, actor.sub, actor.sid);
        return projectUser(updated);
      });
    } catch (error) {
      const pg = error as { code?: string; constraint?: string };
      if (pg.code === '23505' && pg.constraint === 'uq_usuarios_correo')
        throw emailDuplicate();
      throw error;
    }
  }

  async changePassword(
    actor: AuthContext,
    input: PasswordChangeDto,
    ip: string,
  ): Promise<void> {
    this.limiter.consume('reauth', ip, actor.sub);
    const snapshot = await this.users.credentials(
      this.database.getPool(),
      actor.sub,
    );
    if (!snapshot)
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sesión no válida');
    if (
      !(await this.passwords.verify(
        input.currentPassword,
        snapshot.password_hash,
      ))
    )
      throw currentPasswordInvalid();

    const passwordHash = await this.passwords.hash(input.newPassword);
    await this.sessions.transaction(async (client) => {
      const locked = await this.users.lockAccount(client, actor.sub);
      if (!locked)
        throw new ApiError(401, 'UNAUTHENTICATED', 'Sesión no válida');
      if (
        locked.correo.trim().toLowerCase() !==
          snapshot.correo.trim().toLowerCase() ||
        locked.password_hash !== snapshot.password_hash
      )
        throw currentPasswordInvalid();

      await this.sessions.assertActive(actor, client, 'update');
      await this.users.updatePassword(client, actor.sub, passwordHash);
      await this.sessions.revokeForUser(client, actor.sub);
    });
  }
}
