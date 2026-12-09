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
import { AuthGuard, CurrentAuth } from '../auth/auth.guard.js';
import type { AuthContext } from '../auth/token.service.js';
import { parseUuid, requireNoBody } from '../common/http-input.js';
import {
  parseCreateList,
  parseEditList,
  parseListArchive,
} from './lists.dto.js';
import { ListsService } from './lists.service.js';

@Controller()
@UseGuards(AuthGuard)
export class ListsController {
  constructor(@Inject(ListsService) private readonly lists: ListsService) {}

  @Get('tableros/:boardId/listas/archivadas')
  archived(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    return this.lists.archived(actor, parseUuid(boardId, 'boardId'));
  }

  @Post('tableros/:boardId/listas')
  create(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Body() body: unknown,
  ) {
    return this.lists.create(
      actor,
      parseUuid(boardId, 'boardId'),
      parseCreateList(body),
    );
  }

  @Patch('listas/:listId')
  edit(
    @CurrentAuth() actor: AuthContext,
    @Param('listId') listId: string,
    @Body() body: unknown,
  ) {
    return this.lists.edit(
      actor,
      parseUuid(listId, 'listId'),
      parseEditList(body),
    );
  }

  @Patch('listas/:listId/archivo')
  archive(
    @CurrentAuth() actor: AuthContext,
    @Param('listId') listId: string,
    @Body() body: unknown,
  ) {
    return this.lists.archive(
      actor,
      parseUuid(listId, 'listId'),
      parseListArchive(body),
    );
  }
}
