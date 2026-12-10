import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { requireNoBody, requireNoQuery } from '../common/http-input.js';
import { AuthGuard, CurrentAuth } from '../auth/auth.guard.js';
import type { AuthContext } from '../auth/token.service.js';
import {
  parseBoardArchive,
  parseBoardId,
  parseBoardName,
} from './boards.dto.js';
import { BoardsService } from './boards.service.js';

@Controller('tableros')
@UseGuards(AuthGuard)
export class BoardsController {
  constructor(@Inject(BoardsService) private readonly boards: BoardsService) {}

  @Get()
  inventory(@CurrentAuth() actor: AuthContext, @Req() request: Request) {
    requireNoBody(request);
    return this.boards.inventory(actor);
  }

  @Post()
  create(@CurrentAuth() actor: AuthContext, @Body() body: unknown) {
    return this.boards.create(actor, parseBoardName(body).name);
  }

  @Patch(':boardId')
  rename(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Body() body: unknown,
  ) {
    return this.boards.rename(
      actor,
      parseBoardId(boardId),
      parseBoardName(body).name,
    );
  }

  @Patch(':boardId/archivo')
  archive(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Body() body: unknown,
  ) {
    return this.boards.archive(
      actor,
      parseBoardId(boardId),
      parseBoardArchive(body).archived,
    );
  }

  @Get(':boardId/kanban')
  kanban(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    return this.boards.kanban(actor, parseBoardId(boardId));
  }

  @Get(':boardId/historial')
  history(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    requireNoQuery(request);
    return this.boards.history(actor, parseBoardId(boardId));
  }
}
