import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { InvitationStatus, JwtPayload, OrganizationMemberDto, PersonDto, UserRole } from '@threebugs/types';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { TwoFactorService } from '../auth/two-factor.service';
import { UpdateMemberDto } from './dto';
import { assertMayJoinTeam } from './studio-rules';

export const MEMBER_ACCESS_CHANGED = 'member.access_changed';

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
    private readonly twoFactor: TwoFactorService,
  ) {}

  async listMembers(organizationId: string): Promise<OrganizationMemberDto[]> {
    const users = await this.prisma.user.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
      select: {
        id: true, name: true, email: true, role: true, twoFactorEnabledAt: true,
        clientProjects: { select: { projectId: true } },
      },
    });
    return users.map(({ clientProjects, role, twoFactorEnabledAt, ...user }) => ({
      ...user,
      hasTwoFactor: Boolean(twoFactorEnabledAt),
      role: role as UserRole,
      projectIds: clientProjects.map(({ projectId }) => projectId),
    }));
  }

  /** Names only: everyone on the team may see them, to assign work. */
  async listTeam(organizationId: string): Promise<PersonDto[]> {
    return this.prisma.user.findMany({
      where: { organizationId, role: { not: UserRole.CLIENT } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
  }

  /** Sets the role and, for a client, replaces the list of projects they may see. */
  async updateMember(organizationId: string, actor: JwtPayload, memberId: string, dto: UpdateMemberDto) {
    const projectIds = dto.role === UserRole.CLIENT ? (dto.projectIds ?? []) : [];
    await assertOwnProjects(this.prisma, organizationId, projectIds);
    await this.changeMember(organizationId, actor, memberId, {
      role: dto.role,
      clientProjects: { deleteMany: {}, create: projectIds.map((projectId) => ({ projectId })) },
    });
  }

  /** The person keeps their account and can be invited again. */
  async removeMember(organizationId: string, actor: JwtPayload, memberId: string) {
    await this.changeMember(organizationId, actor, memberId, {
      organizationId: null,
      workspaceId: null,
      clientProjects: { deleteMany: {} },
    });
  }

  /** Then their password is enough again. The owner who does this does not learn it. */
  async removeTwoFactor(organizationId: string, actorId: string, memberId: string) {
    if (memberId === actorId) {
      throw new BadRequestException('Turn off your own two-factor login in your settings');
    }
    const member = await this.prisma.user.findFirst({ where: { id: memberId, organizationId } });
    if (!member?.twoFactorEnabledAt) {
      throw new NotFoundException('Nobody in your studio with two-factor login found');
    }
    await this.twoFactor.removeFrom(member);
  }

  private async changeMember(
    organizationId: string,
    actor: JwtPayload,
    memberId: string,
    data: Prisma.UserUncheckedUpdateInput,
  ) {
    // Together with the lock this keeps at least one owner: the one who makes the change.
    if (memberId === actor.sub) {
      throw new BadRequestException('You cannot change your own role or remove yourself');
    }
    await this.prisma.$transaction(async (tx) => {
      await lockMembers(tx, organizationId);
      const members = await tx.user.findMany({ where: { organizationId, id: { in: [actor.sub, memberId] } } });
      const member = members.find(({ id }) => id === memberId);
      // Read again under the lock: another owner may have just changed the actor.
      const actorRole = members.find(({ id }) => id === actor.sub)?.role;
      if (actorRole !== UserRole.OWNER && actorRole !== UserRole.ADMIN) {
        throw new ForbiddenException('Only owners and admins can manage people');
      }
      if (!member) {
        throw new NotFoundException('Member not found');
      }
      if (actorRole !== UserRole.OWNER && [member.role, data.role].includes(UserRole.OWNER)) {
        throw new ForbiddenException('Only an owner can add, change or remove an owner');
      }
      // Otherwise inviting somebody as a client would be a way around the rule.
      if (member.role === UserRole.CLIENT && typeof data.role === 'string') {
        await assertMayJoinTeam(tx, organizationId, { email: member.email, role: data.role });
      }
      await tx.user.update({ where: { id: memberId }, data });
      // Tasks can only be assigned to people on the team.
      if (data.organizationId === null || data.role === UserRole.CLIENT) {
        await handBackWork(tx, organizationId, member);
      }
      // An older invitation would let them take back what was just changed.
      await tx.organizationInvitation.updateMany({
        where: { organizationId, email: member.email, status: InvitationStatus.PENDING },
        data: { status: InvitationStatus.REVOKED },
      });
    });
    this.eventBus.emit(MEMBER_ACCESS_CHANGED, memberId);
  }
}

/** Nobody is assigned any more to what this person had. The history of each task says so. */
export async function handBackWork(
  tx: Prisma.TransactionClient,
  organizationId: string,
  { id: assigneeId, name }: { id: string; name: string },
) {
  const where = { organizationId, assigneeId };
  const tasks = await tx.task.findMany({ where, select: { id: true } });
  await tx.taskActivity.createMany({ data: tasks.map(({ id }) => ({ taskId: id, field: 'assignee', from: name })) });
  await tx.task.updateMany({ where, data: { assigneeId: null } });
  await tx.recurringTask.updateMany({ where, data: { assigneeId: null } });
  await tx.ticket.updateMany({ where, data: { assigneeId: null } });
}

/** Makes changes to the people of one organization wait for each other until the transaction ends. */
export async function lockMembers(tx: Prisma.TransactionClient, organizationId: string) {
  await tx.$queryRaw`SELECT 1 FROM "tb_organizations" WHERE "id" = ${organizationId} FOR NO KEY UPDATE`;
}

export async function assertOwnProjects(db: Prisma.TransactionClient, organizationId: string, projectIds: string[]) {
  if (projectIds.length === 0) return;
  const found = await db.project.count({ where: { id: { in: projectIds }, organizationId } });
  if (found !== projectIds.length) {
    throw new NotFoundException('Project not found');
  }
}
