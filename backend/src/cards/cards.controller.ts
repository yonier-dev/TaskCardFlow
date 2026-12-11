import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthGuard, CurrentAuth } from '../auth/auth.guard.js';
import type { AuthContext } from '../auth/token.service.js';
import {
  parseUuid,
  requireNoBody,
  requireNoQuery,
} from '../common/http-input.js';
import {
  parseCreateCard,
  parseEditCard,
  parseMoveCard,
} from './cards.dto.js';
import { CardsService } from './cards.service.js';
import { parseIfMatch, parseSelectors } from './selectors.dto.js';

@Controller()
@UseGuards(AuthGuard)
export class CardsController {
  constructor(@Inject(CardsService) private readonly cards: CardsService) {}

  @Get('tarjetas/:cardId')
  detail(
    @CurrentAuth() actor: AuthContext,
    @Param('cardId') cardId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    return this.cards.detail(actor, parseUuid(cardId, 'cardId'));
  }

  @Post('listas/:listId/tarjetas')
  async create(
    @CurrentAuth() actor: AuthContext,
    @Param('listId') listId: string,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const card = await this.cards.create(
      actor,
      parseUuid(listId, 'listId'),
      parseCreateCard(body),
    );
    response.setHeader('Location', '/api/v1/tarjetas/' + card.id);
    return card;
  }

  @Patch('tarjetas/:cardId')
  edit(
    @CurrentAuth() actor: AuthContext,
    @Param('cardId') cardId: string,
    @Body() body: unknown,
  ) {
    return this.cards.edit(
      actor,
      parseUuid(cardId, 'cardId'),
      parseEditCard(body),
    );
  }

  @Put('tarjetas/:cardId/selectores')
  replaceSelectors(
    @CurrentAuth() actor: AuthContext,
    @Param('cardId') cardId: string,
    @Req() request: Request,
    @Headers('if-match') ifMatch: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    requireNoQuery(request);
    return this.cards.replaceSelectors(
      actor,
      parseUuid(cardId, 'cardId'),
      parseIfMatch(ifMatch),
      parseSelectors(body),
    );
  }

  @Patch('tarjetas/:cardId/mover')
  move(
    @CurrentAuth() actor: AuthContext,
    @Param('cardId') cardId: string,
    @Body() body: unknown,
  ) {
    return this.cards.move(
      actor,
      parseUuid(cardId, 'cardId'),
      parseMoveCard(body),
    );
  }

  @Delete('tarjetas/:cardId')
  @HttpCode(204)
  remove(
    @CurrentAuth() actor: AuthContext,
    @Param('cardId') cardId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    return this.cards.remove(actor, parseUuid(cardId, 'cardId'));
  }
}
