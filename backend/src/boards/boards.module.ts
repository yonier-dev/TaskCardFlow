import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BoardCommonModule } from '../common/board-common.module.js';
import { BoardsController } from './boards.controller.js';
import { BoardsRepository } from './boards.repository.js';
import { BoardsService } from './boards.service.js';

@Module({
  imports: [AuthModule, BoardCommonModule],
  controllers: [BoardsController],
  providers: [BoardsRepository, BoardsService],
})
export class BoardsModule {}
