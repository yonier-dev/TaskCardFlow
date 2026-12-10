import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BoardCommonModule } from '../common/board-common.module.js';
import { ChecklistsController } from './checklists.controller.js';
import { ChecklistsRepository } from './checklists.repository.js';
import { ChecklistsService } from './checklists.service.js';

@Module({
  imports: [AuthModule, BoardCommonModule],
  controllers: [ChecklistsController],
  providers: [ChecklistsRepository, ChecklistsService],
})
export class ChecklistsModule {}
