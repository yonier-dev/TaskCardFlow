import { Inject, Injectable } from '@nestjs/common';
import type { AuthContext } from '../auth/token.service.js';
import type { BoardPolicy } from '../common/board-access.js';
import { BoardTransactions } from '../common/board-transactions.js';
import { projectMetrics } from './metrics.dto.js';
import { MetricsRepository } from './metrics.repository.js';

const activeAdminPolicy: BoardPolicy = { roles: ['ADMIN'], activeOnly: true };

@Injectable()
export class MetricsService {
  constructor(
    @Inject(BoardTransactions) private readonly transactions: BoardTransactions,
    @Inject(MetricsRepository) private readonly metrics: MetricsRepository,
  ) {}

  forBoard(actor: AuthContext, boardId: string) {
    return this.transactions.read(actor, async (client) => {
      await this.transactions.scope(client, boardId, actor, activeAdminPolicy);
      return projectMetrics(await this.metrics.counts(client, boardId));
    });
  }
}
