import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BoardCommonModule } from '../common/board-common.module.js';
import { MembersController } from './members.controller.js';
import { MembersRepository } from './members.repository.js';
import { MembersService } from './members.service.js';

@Module({
  imports: [AuthModule, BoardCommonModule],
  controllers: [MembersController],
  providers: [MembersService, MembersRepository],
})
export class MembersModule {}
