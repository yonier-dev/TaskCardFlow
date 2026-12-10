import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, CurrentAuth } from '../auth/auth.guard.js';
import type { AuthContext } from '../auth/token.service.js';
import { requireNoBody } from '../common/http-input.js';
import { parsePasswordChange, parseProfilePatch } from './users.dto.js';
import { UsersService } from './users.service.js';

@Controller('usuarios')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(@Inject(UsersService) private readonly users: UsersService) {}

  @Get('me')
  me(@CurrentAuth() actor: AuthContext, @Req() request: Request) {
    requireNoBody(request);
    return this.users.me(actor);
  }

  @Patch('me')
  update(
    @CurrentAuth() actor: AuthContext,
    @Body() body: unknown,
    @Req() request: Request,
  ) {
    return this.users.update(
      actor,
      parseProfilePatch(body),
      request.socket.remoteAddress ?? '',
    );
  }

  @Patch('me/password')
  @HttpCode(204)
  changePassword(
    @CurrentAuth() actor: AuthContext,
    @Body() body: unknown,
    @Req() request: Request,
  ) {
    return this.users.changePassword(
      actor,
      parsePasswordChange(body),
      request.socket.remoteAddress ?? '',
    );
  }
}
