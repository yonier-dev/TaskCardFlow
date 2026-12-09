import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { BoardTransactions } from './board-transactions.js';
import { BoardEvents } from './board-events.js';
import { KanbanProjection } from './kanban-projection.js';

@Module({
  imports: [AuthModule, DatabaseModule],
  providers: [BoardTransactions, BoardEvents, KanbanProjection],
  exports: [BoardTransactions, BoardEvents, KanbanProjection],
})
export class BoardCommonModule {}
