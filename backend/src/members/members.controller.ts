import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, CurrentAuth } from '../auth/auth.guard.js';
import type { AuthContext } from '../auth/token.service.js';
import { parseUuid, requireNoBody } from '../common/http-input.js';
import { parseAddMember, parseMemberRole } from './members.dto.js';
import { MembersService } from './members.service.js';

@Controller('tableros/:boardId/miembros')
@UseGuards(AuthGuard)
export class MembersController {
  constructor(
    @Inject(MembersService) private readonly members: MembersService,
  ) {}

  @Get()
  list(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    return this.members.list(actor, parseUuid(boardId, 'boardId'));
  }

  @Post()
  add(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Body() body: unknown,
  ) {
    return this.members.add(
      actor,
      parseUuid(boardId, 'boardId'),
      parseAddMember(body),
    );
  }

  @Patch(':userId')
  changeRole(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Param('userId') userId: string,
    @Body() body: unknown,
  ) {
    return this.members.changeRole(
      actor,
      parseUuid(boardId, 'boardId'),
      parseUuid(userId, 'userId'),
      parseMemberRole(body),
    );
  }

  @Delete(':userId')
  @HttpCode(204)
  remove(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Param('userId') userId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    return this.members.remove(
      actor,
      parseUuid(boardId, 'boardId'),
      parseUuid(userId, 'userId'),
    );
  }
}
