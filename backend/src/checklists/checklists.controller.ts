import {
  Body,
  Controller,
  Delete,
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
import {
  parseChecklistName,
  parseItemCompleted,
  parseItemDescription,
} from './checklists.dto.js';
import { ChecklistsService } from './checklists.service.js';

@Controller()
@UseGuards(AuthGuard)
export class ChecklistsController {
  constructor(@Inject(ChecklistsService) private readonly checklists: ChecklistsService) {}

  @Post('tarjetas/:cardId/checklist')
  create(
    @CurrentAuth() actor: AuthContext,
    @Param('cardId') cardId: string,
    @Body() body: unknown,
  ) {
    return this.checklists.create(actor, parseUuid(cardId, 'cardId'), parseChecklistName(body));
  }

  @Patch('checklists/:checklistId')
  rename(
    @CurrentAuth() actor: AuthContext,
    @Param('checklistId') checklistId: string,
    @Body() body: unknown,
  ) {
    return this.checklists.rename(
      actor,
      parseUuid(checklistId, 'checklistId'),
      parseChecklistName(body),
    );
  }

  @Delete('checklists/:checklistId')
  @HttpCode(204)
  remove(
    @CurrentAuth() actor: AuthContext,
    @Param('checklistId') checklistId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    return this.checklists.remove(actor, parseUuid(checklistId, 'checklistId'));
  }

  @Post('checklists/:checklistId/items')
  addItem(
    @CurrentAuth() actor: AuthContext,
    @Param('checklistId') checklistId: string,
    @Body() body: unknown,
  ) {
    return this.checklists.addItem(
      actor,
      parseUuid(checklistId, 'checklistId'),
      parseItemDescription(body),
    );
  }

  @Patch('items/:itemId')
  editItem(
    @CurrentAuth() actor: AuthContext,
    @Param('itemId') itemId: string,
    @Body() body: unknown,
  ) {
    return this.checklists.editItem(
      actor,
      parseUuid(itemId, 'itemId'),
      parseItemDescription(body),
    );
  }

  @Patch('items/:itemId/estado')
  setItemState(
    @CurrentAuth() actor: AuthContext,
    @Param('itemId') itemId: string,
    @Body() body: unknown,
  ) {
    return this.checklists.setItemState(
      actor,
      parseUuid(itemId, 'itemId'),
      parseItemCompleted(body),
    );
  }

  @Delete('items/:itemId')
  @HttpCode(204)
  removeItem(
    @CurrentAuth() actor: AuthContext,
    @Param('itemId') itemId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    return this.checklists.removeItem(actor, parseUuid(itemId, 'itemId'));
  }
}
