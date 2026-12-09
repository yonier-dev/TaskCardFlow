import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BoardCommonModule } from '../common/board-common.module.js';
import { ListsController } from './lists.controller.js';
import { ListsRepository } from './lists.repository.js';
import { ListsService } from './lists.service.js';

@Module({
  imports: [AuthModule, BoardCommonModule],
  controllers: [ListsController],
  providers: [ListsRepository, ListsService],
})
export class ListsModule {}
