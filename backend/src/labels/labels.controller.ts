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
import {
  parseUuid,
  requireNoBody,
  requireNoQuery,
} from '../common/http-input.js';
import { parseCreateLabel, parseEditLabel } from './labels.dto.js';
import { LabelsService } from './labels.service.js';

@Controller()
@UseGuards(AuthGuard)
export class LabelsController {
  constructor(@Inject(LabelsService) private readonly labels: LabelsService) {}

  @Post('tableros/:boardId/etiquetas')
  create(
    @CurrentAuth() actor: AuthContext,
    @Param('boardId') boardId: string,
    @Req() request: Request,
    @Body() body: unknown,
  ) {
    requireNoQuery(request);
    return this.labels.create(
      actor,
      parseUuid(boardId, 'boardId'),
      parseCreateLabel(body),
    );
  }

  @Patch('etiquetas/:labelId')
  edit(
    @CurrentAuth() actor: AuthContext,
    @Param('labelId') labelId: string,
    @Req() request: Request,
    @Body() body: unknown,
  ) {
    requireNoQuery(request);
    return this.labels.edit(
      actor,
      parseUuid(labelId, 'labelId'),
      parseEditLabel(body),
    );
  }

  @Delete('etiquetas/:labelId')
  @HttpCode(204)
  remove(
    @CurrentAuth() actor: AuthContext,
    @Param('labelId') labelId: string,
    @Req() request: Request,
  ) {
    requireNoBody(request);
    requireNoQuery(request);
    return this.labels.remove(actor, parseUuid(labelId, 'labelId'));
  }
}
