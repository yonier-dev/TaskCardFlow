import { Controller, Get, Inject, Param, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, CurrentAuth } from '../auth/auth.guard.js';
import type { AuthContext } from '../auth/token.service.js';
import {
  parseUuid,
  requireNoBody,
  requireNoQuery,
} from '../common/http-input.js';
import { MetricsService } from './metrics.service.js';

@Controller('tableros')
@UseGuards(AuthGuard)
export class MetricsController {
  constructor(
    @Inject(MetricsService) private readonly metrics: MetricsService,
  ) {}

  @Get(':boardId/metricas')
  forBoard(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    requireNoQuery(request);
    return this.metrics.forBoard(actor, parseUuid(boardId, 'boardId'));
  }
}
