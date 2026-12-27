import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, User } from '@threebugs/database';
import { UserRole } from '@threebugs/types';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { handBackWork, lockMembers, MEMBER_ACCESS_CHANGED } from '../workspace/members.service';
import { assertIsThem } from './confirm-person';
import { ConfirmPersonDto } from './dto';
import { NO_TWO_FACTOR } from './two-factor.service';

const DELETED_PERSON = 'Deleted person';
const DELETED_ACCOUNT = 'deleted account';
const TIMEOUT = 30_000;
/** The entries in the log with what somebody entered about themselves, such as their name. */
const ABOUT_THEMSELVES = {
  OR: [{ path: { contains: '/auth/' } }, { path: { endsWith: '/invitations/accept' } }],
} satisfies Prisma.AuditLogWhereInput;

/**
 * Empties an account instead of removing its row. The database deletes the comments, tickets and messages
 * of a person together with the row, and those belong to the studio.
 */
@Injectable()
export class DeleteAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  async delete(userId: string, dto: ConfirmPersonDto): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await assertIsThem(user, dto);
    await this.prisma.$transaction(
      async (tx) => {
        if (user.organizationId) await this.leaveStudio(tx, user, user.organizationId);
        await this.eraseTraces(tx, user);
        await this.empty(tx, user);
      },
      { timeout: TIMEOUT },
    );
    this.eventBus.emit(MEMBER_ACCESS_CHANGED, userId);
  }

  private async leaveStudio(tx: Prisma.TransactionClient, user: User, organizationId: string) {
    await lockMembers(tx, organizationId);
    // Read under the lock, so that two owners cannot leave at the same time.
    const owners = await tx.user.findMany({ where: { organizationId, role: UserRole.OWNER }, select: { id: true } });
    if (owners.length === 1 && owners[0].id === user.id) {
      throw new ConflictException(
        'You are the only owner of your studio. Make someone else an owner first, or delete the studio.',
      );
    }
    await handBackWork(tx, organizationId, user);
  }

  /** What the log knows about the person: the studios they were in, and the names and addresses they had. */
  private async findTraces(tx: Prisma.TransactionClient, { id, name, email, organizationId }: User) {
    const own = await tx.auditLog.findMany({
      where: { actorId: id },
      distinct: ['organizationId', 'actorEmail'],
      select: { organizationId: true, actorEmail: true },
    });
    const about = await tx.auditLog.findMany({ where: { actorId: id, ...ABOUT_THEMSELVES }, select: { changes: true } });
    const oldNames = about.flatMap(({ changes }) => {
      const change = (changes as { name?: { from?: string; to?: string } } | null)?.name;
      return [change?.from, change?.to].filter((value) => typeof value === 'string');
    });
    // Somebody else can have one of the old addresses by now.
    const taken = await tx.user.findMany({
      where: { id: { not: id }, email: { in: own.map(({ actorEmail }) => actorEmail) } },
      select: { email: true },
    });
    const oldEmails = own.map(({ actorEmail }) => actorEmail).filter((old) => !taken.some((user) => user.email === old));
    const emails = [...new Set([email, ...oldEmails])];
    // From the log and not from the invitations, because those are deleted much earlier.
    // shortcut: reads the whole log, add an index when deleting an account gets slow.
    const invitations = await tx.$queryRaw<{ organizationId: string }[]>`
      SELECT DISTINCT "organizationId" FROM "tb_audit_logs"
      WHERE "action" = 'inviteMember' AND lower("changes"->'email'->>'to') = ANY(${emails})`;
    const studios = [...own, ...invitations, { organizationId }].flatMap((row) => row.organizationId ?? []);
    return { emails, names: [...new Set([name, ...oldNames])] as string[], studios: [...new Set(studios)] };
  }

  /** The entries stay, because the studios need them. What tells who it was goes. */
  private async eraseTraces(tx: Prisma.TransactionClient, user: User) {
    const { emails, names, studios } = await this.findTraces(tx, user);
    // shortcut: the history knows only names, so a colleague with exactly the same name is renamed there too.
    for (const side of ['from', 'to'] as const) {
      await tx.taskActivity.updateMany({
        where: { task: { organizationId: { in: studios } }, field: 'assignee', [side]: { in: names } },
        data: { [side]: DELETED_PERSON },
      });
    }

    // The database refuses changes to the log, unless this transaction names the person to erase.
    await tx.$executeRaw`SELECT set_config('app.erase_person', ${user.id}, true)`;
    await tx.auditLog.updateMany({ where: { actorId: user.id }, data: { actorEmail: DELETED_ACCOUNT, ip: null } });
    await tx.auditLog.updateMany({ where: { actorId: user.id, ...ABOUT_THEMSELVES }, data: { changes: {} } });
    // What others did with them, such as inviting them. With its quotes, so that no longer address matches.
    for (const email of emails) {
      const address = JSON.stringify(email).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      await tx.$executeRaw`
        UPDATE "tb_audit_logs"
        SET "changes" = regexp_replace("changes"::text, ${address}, ${JSON.stringify(DELETED_ACCOUNT)}, 'gi')::jsonb
        WHERE "organizationId" = ANY(${studios}) AND "changes"::text ~* ${address}`;
    }
    await tx.organizationInvitation.deleteMany({ where: { email: { in: emails } } });
  }

  private async empty(tx: Prisma.TransactionClient, { id }: User) {
    await tx.user.update({
      where: { id },
      data: {
        name: DELETED_PERSON,
        // The column must be unique. Addresses that end in .invalid never exist.
        email: `deleted-${id}@deleted.invalid`,
        emailVerifiedAt: null,
        passwordHash: null,
        ...NO_TWO_FACTOR,
        // Ends every session. Logins count in whole seconds, so one from this very second needs the next one.
        passwordChangedAt: new Date(Date.now() + 1000),
        avatarUrl: null,
        provider: null,
        providerId: null,
        timezone: null,
        organizationId: null,
        workspaceId: null,
        emailNotifications: [],
        dueReminders: false,
        clientProjects: { deleteMany: {} },
        refreshTokens: { deleteMany: {} },
        accountTokens: { deleteMany: {} },
        notifications: { deleteMany: {} },
        chatReads: { deleteMany: {} },
      },
    });
  }
}
