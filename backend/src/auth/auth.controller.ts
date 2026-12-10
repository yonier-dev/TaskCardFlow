import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Post,
  Req,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import { requireNoBody, requireNoQuery } from '../common/http-input.js';
import { validateQueryInHandler } from '../common/no-query.interceptor.js';
import { credentials } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { AuthRateLimiter } from './rate-limiter.js';
import { SessionService } from './session.service.js';
import { TokenService } from './token.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(AuthRateLimiter) private readonly limiter: AuthRateLimiter,
    @Inject(TokenService) private readonly tokens: TokenService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  @Post('registro')
  register(@Body() body: unknown, @Req() request: Request) {
    this.limiter.consume('register', request.socket.remoteAddress ?? '');
    return this.auth.register(credentials(body, true));
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown, @Req() request: Request) {
    const ip = request.socket.remoteAddress ?? '';
    // Count malformed credentials against the source as well.
    let input;
    try {
      input = credentials(body, false);
    } catch (error) {
      this.limiter.consume('login', ip);
      throw error;
    }
    this.limiter.consume('login', ip, input.email);
    return this.auth.login(input);
  }

  @Post('logout')
  @SetMetadata(validateQueryInHandler, true)
  @HttpCode(204)
  async logout(@Req() request: Request) {
    const context = this.tokens.fromAuthorization(
      request.headers.authorization,
    );
    await this.sessions.logout(context, () => {
      requireNoQuery(request);
      requireNoBody(request);
    });
  }
}
