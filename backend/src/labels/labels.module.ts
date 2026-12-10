import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BoardCommonModule } from '../common/board-common.module.js';
import { LabelsController } from './labels.controller.js';
import { LabelsRepository } from './labels.repository.js';
import { LabelsService } from './labels.service.js';

@Module({
  imports: [AuthModule, BoardCommonModule],
  controllers: [LabelsController],
  providers: [LabelsRepository, LabelsService],
})
export class LabelsModule {}
