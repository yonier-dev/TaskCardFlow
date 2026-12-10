import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { unauthenticated } from './auth-http.js';
import { SessionService } from './session.service.js';
import { TokenService, type AuthContext } from './token.service.js';

interface AuthRequest extends Request {
  auth?: AuthContext;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(TokenService) private readonly tokens: TokenService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  async canActivate(host: ExecutionContext): Promise<boolean> {
    const request = host.switchToHttp().getRequest<AuthRequest>();
    const context = this.tokens.fromAuthorization(
      request.headers.authorization,
    );
    await this.sessions.assertActive(context);
    request.auth = context;
    return true;
  }
}

export const CurrentAuth = createParamDecorator(
  (_data: unknown, host: ExecutionContext) => {
    const context = host.switchToHttp().getRequest<AuthRequest>().auth;
    if (!context) throw unauthenticated();
    return context;
  },
);
