import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BoardCommonModule } from '../common/board-common.module.js';
import { CommentsController } from './comments.controller.js';
import { CommentsRepository } from './comments.repository.js';
import { CommentsService } from './comments.service.js';

@Module({
  imports: [AuthModule, BoardCommonModule],
  controllers: [CommentsController],
  providers: [CommentsRepository, CommentsService],
})
export class CommentsModule {}
