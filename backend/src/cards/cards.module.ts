import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BoardCommonModule } from '../common/board-common.module.js';
import { CardsController } from './cards.controller.js';
import { CardsRepository } from './cards.repository.js';
import { CardsService } from './cards.service.js';

@Module({
  imports: [AuthModule, BoardCommonModule],
  controllers: [CardsController],
  providers: [CardsRepository, CardsService],
})
export class CardsModule {}
