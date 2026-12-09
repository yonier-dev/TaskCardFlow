import { Inject, Injectable } from '@nestjs/common';
import { ApiError } from '../auth/auth-http.js';
import type { AuthContext } from '../auth/token.service.js';
import type { BoardPolicy } from '../common/board-access.js';
import { BoardEvents } from '../common/board-events.js';
import { BoardTransactions } from '../common/board-transactions.js';
import type { AddMemberDto, Member, MemberRoleDto } from './members.dto.js';
import { MembersRepository } from './members.repository.js';

const policy: BoardPolicy = { roles: ['ADMIN'], activeOnly: true };

function notFound() {
  return new ApiError(404, 'NOT_FOUND', 'Recurso no encontrado');
}

function protectCreator(userId: string, creatorId: string) {
  if (userId === creatorId)
    throw new ApiError(
      409,
      'CREATOR_PROTECTED',
      'La membresía del creador está protegida',
    );
}

function memberDto(
  member: Omit<Member, 'isCreator'>,
  creatorId: string,
): Member {
  return { ...member, isCreator: member.userId === creatorId };
}

@Injectable()
export class MembersService {
  constructor(
    @Inject(BoardTransactions) private readonly transactions: BoardTransactions,
    @Inject(MembersRepository) private readonly members: MembersRepository,
    @Inject(BoardEvents) private readonly events: BoardEvents,
  ) {}

  list(actor: AuthContext, boardId: string) {
    return this.transactions.read(actor, async (client) => {
      const { board } = await this.transactions.scope(
        client,
        boardId,
        actor,
        policy,
      );
      const rows = await this.members.list(client, boardId);
      return rows.map((row) => memberDto(row, board.id_creador));
    });
  }

  add(actor: AuthContext, boardId: string, input: AddMemberDto) {
    return this.transactions.mutate(
      actor,
      boardId,
      policy,
      async (client, { board }) => {
        const user = await this.members.account(client, input.email);
        if (!user) throw notFound();
        const created = await this.members.add(
          client,
          boardId,
          user.userId,
          input.role,
        );
        if (!created)
          throw new ApiError(
            409,
            'MEMBER_DUPLICATE',
            'La cuenta ya pertenece al tablero',
          );
        await this.events.append(client, actor, {
          boardId,
          action: 'MEMBER_ADDED',
          detail: 'Agregó a un integrante.',
        });
        return memberDto(
          { ...created, name: user.name, email: user.email },
          board.id_creador,
        );
      },
    );
  }

  changeRole(
    actor: AuthContext,
    boardId: string,
    userId: string,
    input: MemberRoleDto,
  ) {
    return this.transactions.mutate(
      actor,
      boardId,
      policy,
      async (client, { board }) => {
        protectCreator(userId, board.id_creador);
        const current = await this.members.find(client, boardId, userId);
        if (!current) throw notFound();
        if (current.role === input.role)
          return memberDto(current, board.id_creador);

        const updated = await this.members.changeRole(
          client,
          boardId,
          userId,
          input.role,
        );
        await this.events.append(client, actor, {
          boardId,
          action: 'MEMBER_ROLE_CHANGED',
          detail: 'Cambió el rol de un integrante a ' + input.role + '.',
        });
        return memberDto(updated, board.id_creador);
      },
    );
  }

  remove(actor: AuthContext, boardId: string, userId: string) {
    return this.transactions.mutate(
      actor,
      boardId,
      policy,
      async (client, { board }) => {
        protectCreator(userId, board.id_creador);
        const current = await this.members.find(client, boardId, userId);
        if (!current) throw notFound();
        await this.members.remove(client, current);
        await this.events.append(client, actor, {
          boardId,
          action: 'MEMBER_REMOVED',
          detail: 'Retiró a un integrante.',
        });
      },
    );
  }
}
