import { Body, Controller, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, CurrentAuth } from '../auth/auth.guard.js';
import type { AuthContext } from '../auth/token.service.js';
import { parseUuid } from '../common/http-input.js';
import { parseCreateComment } from './comments.dto.js';
import { CommentsService } from './comments.service.js';

@Controller()
@UseGuards(AuthGuard)
export class CommentsController {
  constructor(@Inject(CommentsService) private readonly comments: CommentsService) {}

  @Post('tarjetas/:cardId/comentarios')
  create(
    @CurrentAuth() actor: AuthContext,
    @Param('cardId') cardId: string,
    @Body() body: unknown,
  ) {
    return this.comments.create(actor, parseUuid(cardId, 'cardId'), parseCreateComment(body));
  }
}
