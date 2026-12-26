import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { StudioContentsDto, UserRole } from '@threebugs/types';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { assertIsThem } from '../auth/confirm-person';
import { SubscriptionService } from '../billing/subscription.service';
import { StorageService } from '../storage';
import { DeleteStudioDto } from './dto';
import { lockMembers, MEMBER_ACCESS_CHANGED } from './members.service';

/** A big studio has many rows. */
const TIMEOUT = 60_000;

/** Removes a studio with everything in it. The people keep their accounts. */
@Injectable()
export class DeleteStudioService {
  private readonly logger = new Logger(DeleteStudioService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly subscription: SubscriptionService,
    private readonly storage: StorageService,
    private readonly mail: MailService,
    private readonly eventBus: EventBusService,
  ) {}

  /** What would be gone. */
  async getContents(organizationId: string): Promise<StudioContentsDto> {
    const [projects, tasks, people] = await Promise.all([
      this.prisma.project.count({ where: { organizationId } }),
      this.prisma.task.count({ where: { organizationId } }),
      this.prisma.user.count({ where: { organizationId } }),
    ]);
    return { projects, tasks, people };
  }

  async delete(organizationId: string, actorId: string, dto: DeleteStudioDto): Promise<void> {
    const [studio, actor] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } }),
      this.prisma.user.findUniqueOrThrow({ where: { id: actorId } }),
    ]);
    if (dto.name.trim() !== studio.name.trim()) {
      throw new BadRequestException('Type the name of the studio exactly as it is written');
    }
    await assertIsThem(actor, dto);

    // First, because a studio that is gone must never be charged. When it fails, nothing is deleted.
    await this.subscription.cancelForGood(organizationId);
    const { people, fileKeys } = await this.deleteRows(organizationId, actorId);

    people.forEach(({ id }) => this.eventBus.emit(MEMBER_ACCESS_CHANGED, id));
    // Neither the files nor the emails keep the person waiting.
    void this.storage.deleteFiles(fileKeys);
    this.tellOwners(people, studio.name, actor.name);
  }

  private deleteRows(organizationId: string, actorId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        await lockMembers(tx, organizationId);
        const people = await tx.user.findMany({
          where: { organizationId },
          select: { id: true, email: true, role: true },
        });
        if (!people.some(({ id, role }) => id === actorId && role === UserRole.OWNER)) {
          throw new ForbiddenException('Only an owner can delete the studio');
        }
        const files = await tx.attachment.findMany({ where: { organizationId }, select: { fileKey: true } });

        // The database does not connect these to the studio, so they do not go with it.
        await tx.chatMessage.deleteMany({ where: { organizationId } });
        await tx.chatRead.deleteMany({ where: { userId: { in: people.map(({ id }) => id) } } });
        await tx.user.updateMany({ where: { organizationId }, data: { organizationId: null, workspaceId: null } });
        await tx.organization.delete({ where: { id: organizationId } });
        // Last, because the database protects the log of a studio that still exists.
        await tx.auditLog.deleteMany({ where: { organizationId } });
        return { people, fileKeys: files.map(({ fileKey }) => fileKey) };
      },
      { timeout: TIMEOUT },
    );
  }

  private tellOwners(people: { email: string; role: string }[], studioName: string, actorName: string) {
    const when = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const text = `${actorName} deleted the studio "${studioName}" on ${when} UTC.\n\nIts projects, tasks, tickets, chats and files are gone. A paid plan was cancelled.\nYour account still exists. You can start a new studio or delete the account in your settings.\n`;
    for (const { email } of people.filter(({ role }) => role === UserRole.OWNER)) {
      this.mail
        .send(email, `The studio "${studioName}" was deleted`, text)
        .catch((err) => this.logger.error(`Could not tell an owner about the deleted studio: ${err.message}`));
    }
  }
}
