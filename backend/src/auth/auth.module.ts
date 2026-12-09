import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';
import { AuthRateLimiter } from './rate-limiter.js';
import { SessionService } from './session.service.js';
import { TokenService } from './token.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [AuthController],
  providers: [
    AuthGuard,
    AuthService,
    PasswordService,
    AuthRateLimiter,
    SessionService,
    TokenService,
  ],
  exports: [
    AuthGuard,
    PasswordService,
    AuthRateLimiter,
    SessionService,
    TokenService,
  ],
})
export class AuthModule {}
